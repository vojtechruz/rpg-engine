import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMap, isSeq, parseDocument, type Document, type YAMLMap } from 'yaml';
import type { NarrationSite, PathStep } from './lines.js';

export interface WriteBackEdit {
  owner: NarrationSite['owner'];
  path: PathStep[];
  field: NarrationSite['field'];
  value: string;
}

export interface WriteBackResult {
  /** Files rewritten, relative to the scenario folder. */
  files: string[];
  /** Edits whose node could not be found in any source file. */
  missed: WriteBackEdit[];
}

const SUBFOLDERS: Record<string, string | undefined> = { locations: 'locations', dialogues: 'dialogues', combats: 'combats' };

/**
 * Fills audio paths into the scenario's YAML files, keeping comments and
 * layout (the `yaml` document model rewrites only the nodes it touches).
 */
export function applyWriteBacks(scenarioDir: string, edits: WriteBackEdit[]): WriteBackResult {
  const docs = new Map<string, Document>();
  const changed = new Set<string>();
  const missed: WriteBackEdit[] = [];
  const load = (rel: string): Document => {
    let doc = docs.get(rel);
    if (!doc) {
      doc = parseDocument(readFileSync(join(scenarioDir, rel), 'utf8'));
      docs.set(rel, doc);
    }
    return doc;
  };

  for (const edit of edits) {
    const sub = SUBFOLDERS[edit.owner.collection];
    let target: YAMLMap | undefined;
    let file: string | undefined;
    if (sub !== undefined) {
      const dir = join(scenarioDir, sub);
      const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.yaml') || f.endsWith('.yml')).sort() : [];
      for (const f of files) {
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
      const doc = load('scenario.yaml');
      const list = doc.get(edit.owner.collection);
      if (isSeq(list)) {
        target = findById(list.items, edit.owner.id);
        file = 'scenario.yaml';
      }
    }
    const node = target ? descend(target, edit.path) : undefined;
    if (!node || file === undefined) {
      missed.push(edit);
      continue;
    }
    node.set(edit.field, edit.value);
    changed.add(file);
  }

  for (const rel of changed) {
    const doc = docs.get(rel);
    if (doc) writeFileSync(join(scenarioDir, rel), doc.toString({ lineWidth: 0 }));
  }
  return { files: [...changed].sort(), missed };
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
