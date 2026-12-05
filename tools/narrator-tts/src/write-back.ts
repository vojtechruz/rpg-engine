import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMap, isSeq, parseDocument, type Document, type Node, type Pair, type YAMLMap } from 'yaml';
import type { NarrationSite, PathStep } from './lines.js';

export interface WriteBackEdit {
  owner: NarrationSite['owner'];
  path: PathStep[];
  field: NarrationSite['field'];
  /** Language the file was generated in. */
  lang: string;
  /** The universe's default language: a plain path in the content belongs to it. */
  defaultLanguage: string;
  /** Audio path relative to the scenario folder. */
  value: string;
}

export interface WriteBackResult {
  /** Files rewritten, relative to the scenario folder. */
  files: string[];
  /** Files that had to be re-serialised as a whole because a targeted edit could not be verified. */
  reformatted: string[];
  /** Edits whose node could not be found in any source file. */
  missed: WriteBackEdit[];
}

/** The value an audio field holds in the content: one path, or one per language. */
type AudioValue = string | Record<string, string>;

const SUBFOLDERS: Record<string, string | undefined> = { locations: 'locations', dialogues: 'dialogues', combats: 'combats' };

interface Located {
  edit: WriteBackEdit;
  file: string;
  node: YAMLMap;
}

/**
 * Fills audio paths into the scenario's YAML files. Edits are applied to the
 * source text at the positions the parsed nodes report, so only the touched
 * lines change and comments, spacing and flow style stay as written. When a
 * targeted edit cannot be verified by re-parsing, the file falls back to the
 * `yaml` document model, which rewrites the whole file in its own style.
 */
export function applyWriteBacks(scenarioDir: string, edits: WriteBackEdit[]): WriteBackResult {
  const texts = new Map<string, string>();
  const docs = new Map<string, Document>();
  const missed: WriteBackEdit[] = [];
  const located: Located[] = [];
  const load = (rel: string): Document => {
    let doc = docs.get(rel);
    if (!doc) {
      const text = readFileSync(join(scenarioDir, rel), 'utf8');
      texts.set(rel, text);
      doc = parseDocument(text);
      docs.set(rel, doc);
    }
    return doc;
  };

  for (const edit of edits) {
    const found = locate(scenarioDir, edit, load);
    if (found) located.push({ edit, ...found });
    else missed.push(edit);
  }

  const files: string[] = [];
  const reformatted: string[] = [];
  const byFile = new Map<string, Located[]>();
  for (const l of located) byFile.set(l.file, [...(byFile.get(l.file) ?? []), l]);

  for (const [rel, list] of byFile) {
    const original = texts.get(rel) ?? '';
    const wanted = list.map((l) => ({ ...l, value: merge(currentValue(l.node, l.edit.field), l.edit) }));
    let next = patchText(original, wanted);
    if (next === undefined || !verify(next, wanted)) {
      for (const w of wanted) w.node.set(w.edit.field, w.value);
      const doc = docs.get(rel);
      next = doc ? doc.toString({ lineWidth: 0 }) : original;
      reformatted.push(rel);
    }
    if (next !== original) {
      writeFileSync(join(scenarioDir, rel), next);
      files.push(rel);
    }
  }
  return { files: files.sort(), reformatted: reformatted.sort(), missed };
}

function locate(scenarioDir: string, edit: WriteBackEdit, load: (rel: string) => Document): { file: string; node: YAMLMap } | undefined {
  const sub = SUBFOLDERS[edit.owner.collection];
  let target: YAMLMap | undefined;
  let file: string | undefined;
  if (sub !== undefined) {
    const dir = join(scenarioDir, sub);
    const names = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.yaml') || f.endsWith('.yml')).sort() : [];
    for (const f of names) {
      const rel = `${sub}/${f}`;
      const root = load(rel).contents;
      const owner = isSeq(root) ? findById(root.items, edit.owner.id) : isMap(root) && root.get('id') === edit.owner.id ? root : undefined;
      if (owner) {
        target = owner;
        file = rel;
        break;
      }
    }
  } else {
    const list = load('scenario.yaml').get(edit.owner.collection);
    if (isSeq(list)) {
      target = findById(list.items, edit.owner.id);
      file = 'scenario.yaml';
    }
  }
  const node = target ? descend(target, edit.path) : undefined;
  return node && file !== undefined ? { file, node } : undefined;
}

function currentValue(node: YAMLMap, field: string): AudioValue | undefined {
  const pair = node.items.find((p) => keyOf(p) === field);
  const value: unknown = pair && pair.value && typeof pair.value === 'object' && 'toJSON' in pair.value ? (pair.value as Node).toJSON() : undefined;
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) if (typeof v === 'string') out[k] = v;
    return out;
  }
  return undefined;
}

/** A plain path is the default language's; the first other language turns it into a map. */
function merge(current: AudioValue | undefined, edit: WriteBackEdit): AudioValue {
  if (current === undefined) return edit.lang === edit.defaultLanguage ? edit.value : { [edit.lang]: edit.value };
  if (typeof current === 'string') return edit.lang === edit.defaultLanguage ? edit.value : { [edit.defaultLanguage]: current, [edit.lang]: edit.value };
  return { ...current, [edit.lang]: edit.value };
}

interface Wanted extends Located {
  value: AudioValue;
}

/** Applies the edits to the source text from the end backwards, so earlier offsets stay valid. */
function patchText(text: string, wanted: Wanted[]): string | undefined {
  const ops: { at: number; end: number; insert: string; depth: number }[] = [];
  for (const w of wanted) {
    const op = textEdit(text, w.node, w.edit.field, w.value);
    if (!op) return undefined;
    ops.push({ ...op, depth: w.edit.path.length });
  }
  // Same position: the shallower node's line goes in first so the deeper one ends up above it.
  ops.sort((a, b) => b.at - a.at || a.depth - b.depth);
  let out = text;
  for (const op of ops) out = out.slice(0, op.at) + op.insert + out.slice(op.end);
  return out;
}

function textEdit(text: string, node: YAMLMap, field: string, value: AudioValue): { at: number; end: number; insert: string } | undefined {
  const existing = node.items.find((p) => keyOf(p) === field);
  if (existing) {
    const range = (existing.value as Node | null)?.range;
    if (!range) return undefined;
    return { at: range[0], end: range[1], insert: format(value) };
  }
  const last = node.items[node.items.length - 1];
  const first = node.items[0];
  if (!last || !first || !node.range) return undefined;
  if (node.flow) {
    const close = text.lastIndexOf('}', node.range[1]);
    if (close < node.range[0]) return undefined;
    let at = close;
    while (at > node.range[0] && /\s/.test(text[at - 1] ?? '')) at--;
    return { at, end: at, insert: `, ${field}: ${format(value)}` };
  }
  const tail = (last.value as Node | null)?.range ?? (last.key as Node).range;
  const keyStart = (first.key as Node).range?.[0];
  if (!tail || keyStart === undefined) return undefined;
  const lineStart = text.lastIndexOf('\n', keyStart - 1) + 1;
  const indent = ' '.repeat(keyStart - lineStart);
  // A block collection's value-end already includes the line break after its last item; step back onto the item.
  let end = tail[1];
  while (end > tail[0] && /\s/.test(text[end - 1] ?? '')) end--;
  const nl = text.indexOf('\n', end);
  const at = nl === -1 ? text.length : nl;
  return { at, end: at, insert: `\n${indent}${field}: ${format(value)}` };
}

function format(value: AudioValue): string {
  if (typeof value === 'string') return scalar(value);
  return `{ ${Object.entries(value).map(([k, v]) => `${k}: ${scalar(v)}`).join(', ')} }`;
}

function scalar(path: string): string {
  return /^[A-Za-z0-9_][A-Za-z0-9_./-]*$/.test(path) ? path : JSON.stringify(path);
}

/** Re-parses the patched text and checks every edited field reads back as intended. */
function verify(text: string, wanted: Wanted[]): boolean {
  const doc: Document = parseDocument(text);
  if (doc.errors.length > 0) return false;
  for (const w of wanted) {
    const root = doc.contents;
    const sub = SUBFOLDERS[w.edit.owner.collection];
    let owner: YAMLMap | undefined;
    if (sub !== undefined) owner = isSeq(root) ? findById(root.items, w.edit.owner.id) : isMap(root) && root.get('id') === w.edit.owner.id ? root : undefined;
    else {
      const list = doc.get(w.edit.owner.collection);
      owner = isSeq(list) ? findById(list.items, w.edit.owner.id) : undefined;
    }
    const node = owner ? descend(owner, w.edit.path) : undefined;
    if (!node) return false;
    const got = currentValue(node, w.edit.field);
    if (JSON.stringify(got) !== JSON.stringify(w.value)) return false;
  }
  return true;
}

function keyOf(pair: Pair): unknown {
  const k: unknown = pair.key;
  return k !== null && typeof k === 'object' && 'toJSON' in k ? (k as Node).toJSON() : k;
}

function findById(items: unknown[], id: string): YAMLMap | undefined {
  return items.find((it): it is YAMLMap => isMap(it) && it.get('id') === id);
}

function descend(start: YAMLMap, path: PathStep[]): YAMLMap | undefined {
  let node: unknown = start;
  for (const step of path) {
    if (typeof step === 'string') {
      if (!isMap(node)) return undefined;
      node = node.get(step);
    } else if (typeof step === 'number') {
      if (!isSeq(node)) return undefined;
      node = node.items[step];
    } else {
      if (!isSeq(node)) return undefined;
      node = findById(node.items, step.id);
    }
    if (node === undefined) return undefined;
  }
  return isMap(node) ? node : undefined;
}
