import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { isTagsOnly, resolveAsset, resolveSpokenText, stripTags } from '@rpg-engine/content-schema';
import { loadContentRoot } from '@rpg-engine/content-schema/node';
import { finish, hasFfmpeg, outputExtension } from './audio.js';
import { shortHash } from './hash.js';
import { collectNarration, derivedPath, type NarrationSite } from './lines.js';
import { readManifest, writeManifest, type AudioManifest } from './manifest.js';
import { localeFor, type Provider, type VoiceConfig } from './providers/types.js';
import { applyWriteBacks, type WriteBackEdit } from './write-back.js';

export interface GenerateOptions {
  contentRoot: string;
  provider: Provider;
  campaign?: string;
  scenario?: string;
  /** Content language; defaults to each universe's default language. */
  lang?: string;
  /** Overrides for the universe's `narrator.tts.<provider>` settings. */
  voice?: VoiceConfig;
  force?: boolean;
  dryRun?: boolean;
  /** Fill generated paths into the content files: a plain path for the default language, a per-language map once more languages exist. */
  writeBack?: boolean;
  /** Only lines whose key contains this text. */
  only?: string;
  limit?: number;
  normalize?: boolean;
  /** Delete files the manifest lists that no line uses any more. */
  prune?: boolean;
  log?: (line: string) => void;
}

export type Reason = 'new' | 'changed' | 'missing' | 'forced' | 'up-to-date';

export interface PlanItem {
  scenarioId: string;
  scenarioDir: string;
  lang: string;
  locale: string;
  site: NarrationSite;
  /** The text sent to the provider: with audio tags and the voice's direction when the model performs them, without otherwise. */
  text: string;
  /** Audio path relative to the scenario folder, forward slashes. */
  file: string;
  hash: string;
  reason: Reason;
  /** Whether the content should name this file and does not yet. */
  needsWriteBack: boolean;
  defaultLanguage: string;
  config: VoiceConfig;
}

export interface Plan {
  items: PlanItem[];
  stale: { scenarioDir: string; file: string }[];
  warnings: string[];
}

export interface Summary {
  planned: number;
  generated: number;
  upToDate: number;
  characters: number;
  failed: { file: string; error: string }[];
  writtenBack: string[];
  pruned: number;
  warnings: string[];
}

/** Decides, without touching any provider, which lines need audio and where it goes. */
export function plan(opts: GenerateOptions): Plan {
  const root = loadContentRoot(opts.contentRoot);
  const errors = root.issues.filter((i) => i.level === 'error');
  if (errors.length > 0) throw new Error(`content has ${errors.length} error(s); run npm run content:validate first`);
  const items: PlanItem[] = [];
  const stale: Plan['stale'] = [];
  const warnings: string[] = [];
  const ext = outputExtension(opts.provider.format);
  if (opts.provider.format === 'wav' && !hasFfmpeg()) warnings.push('ffmpeg not found: files stay WAV and are not loudness-normalised');

  for (const campaign of root.manifest.campaigns) {
    if (opts.campaign !== undefined && campaign.id !== opts.campaign) continue;
    for (const entry of campaign.scenarios) {
      if (opts.scenario !== undefined && entry.id !== opts.scenario) continue;
      const scenario = root.scenarios.get(entry.id);
      const universe = scenario ? root.universes.get(scenario.universe) : undefined;
      if (!scenario || !universe) continue;
      const lang = opts.lang ?? universe.defaultLanguage;
      const isDefault = lang === universe.defaultLanguage;
      const locale = localeFor(lang);
      const config = stripUndefined({ ...(universe.narrator?.tts[opts.provider.id] ?? {}), ...(opts.voice ?? {}) });
      const performsTags = opts.provider.tags?.(config) ?? false;
      let direction = typeof config.direction === 'string' ? config.direction.trim() : '';
      if (direction !== '' && !isTagsOnly(direction)) {
        warnings.push(`${entry.id}: direction "${direction}" of ${opts.provider.id} is not audio tags only (e.g. "[dramatically] [deep voice]"); ignored`);
        direction = '';
      }
      const scenarioDir = join(opts.contentRoot, entry.dir);
      const manifest = readManifest(scenarioDir);
      const planned = new Set<string>();
      for (const site of collectNarration(scenario)) {
        if (opts.only !== undefined && !site.key.includes(opts.only)) continue;
        const written = resolveSpokenText(site.text, lang, universe.defaultLanguage).trim();
        if (stripTags(written) === '') continue;
        const text = performsTags ? (direction !== '' ? `${direction} ${written}` : written) : stripTags(written);
        // A plain path in the content is the default language's recording; other languages need a map entry.
        const named = typeof site.audio === 'string' ? (isDefault ? site.audio : undefined) : resolveAsset(site.audio, lang);
        let file: string;
        if (named !== undefined) {
          file = withExtension(named, ext);
          if (file !== named) warnings.push(`${entry.id}: ${site.key} names ${named} but ${opts.provider.id} produces .${ext}; using ${file}`);
        } else {
          file = derivedPath(site.key, lang, ext);
        }
        if (planned.has(file)) {
          warnings.push(`${entry.id}: ${site.key} would overwrite ${file}; skipped`);
          continue;
        }
        planned.add(file);
        const hash = shortHash(opts.provider.id, opts.provider.signature(config, locale), lang, text);
        const previous = manifest.lines[file];
        const exists = existsSync(join(scenarioDir, file));
        const reason: Reason = opts.force ? 'forced' : !previous ? 'new' : previous.hash !== hash ? 'changed' : !exists ? 'missing' : 'up-to-date';
        items.push({ scenarioId: entry.id, scenarioDir, lang, locale, site, text, file, hash, reason, needsWriteBack: named !== file, defaultLanguage: universe.defaultLanguage, config });
      }
      for (const [file, line] of Object.entries(manifest.lines)) {
        if (line.lang === lang && !planned.has(file) && opts.only === undefined) stale.push({ scenarioDir, file });
      }
    }
  }
  const limited = opts.limit !== undefined ? limitWork(items, opts.limit) : items;
  return { items: limited, stale, warnings };
}

/** Generates what the plan says, writing each file and the manifest as it goes. */
export async function generate(opts: GenerateOptions): Promise<Summary> {
  const log = opts.log ?? (() => undefined);
  const p = plan(opts);
  const summary: Summary = { planned: p.items.length, generated: 0, upToDate: 0, characters: 0, failed: [], writtenBack: [], pruned: 0, warnings: p.warnings };
  for (const w of p.warnings) log(`warning: ${w}`);
  const work = p.items.filter((i) => i.reason !== 'up-to-date');
  summary.upToDate = p.items.length - work.length;
  if (work.length > 0) {
    const first = work[0];
    if (first) opts.provider.check(first.config, first.locale);
  }

  const manifests = new Map<string, AudioManifest>();
  const manifestFor = (dir: string) => {
    let m = manifests.get(dir);
    if (!m) {
      m = readManifest(dir);
      manifests.set(dir, m);
    }
    return m;
  };

  for (const item of work) {
    const label = `${item.scenarioId}/${item.file}`;
    if (opts.dryRun) {
      log(`would generate ${label} (${item.reason}, ${item.text.length} chars) ← ${item.site.key}`);
      summary.characters += item.text.length;
      continue;
    }
    try {
      const result = await opts.provider.synthesize(item.text, item.locale, item.config);
      const done = finish(result, { normalize: opts.normalize ?? true });
      const target = join(item.scenarioDir, item.file);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, done.data);
      const manifest = manifestFor(item.scenarioDir);
      manifest.lines[item.file] = {
        key: item.site.key,
        lang: item.lang,
        provider: opts.provider.id,
        hash: item.hash,
        text: item.text,
        generatedAt: new Date().toISOString(),
      };
      writeManifest(item.scenarioDir, manifest);
      summary.generated++;
      summary.characters += item.text.length;
      log(`generated ${label} (${item.reason}, ${item.text.length} chars, ${done.data.byteLength} bytes)`);
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      summary.failed.push({ file: label, error });
      log(`failed ${label}: ${error}`);
    }
  }

  if (opts.writeBack && !opts.dryRun) {
    const byDir = new Map<string, WriteBackEdit[]>();
    const failedFiles = new Set(summary.failed.map((f) => f.file));
    for (const item of p.items) {
      if (!item.needsWriteBack || failedFiles.has(`${item.scenarioId}/${item.file}`)) continue;
      const list = byDir.get(item.scenarioDir) ?? [];
      list.push({ owner: item.site.owner, path: item.site.path, field: item.site.field, lang: item.lang, defaultLanguage: item.defaultLanguage, value: item.file });
      byDir.set(item.scenarioDir, list);
    }
    for (const [dir, edits] of byDir) {
      const r = applyWriteBacks(dir, edits);
      summary.writtenBack.push(...r.files.map((f) => join(dir, f)));
      for (const m of r.missed) summary.warnings.push(`could not write ${m.value} back into ${m.owner.collection}/${m.owner.id}`);
      for (const f of r.reformatted) summary.warnings.push(`${join(dir, f)}: rewritten as a whole, formatting may have changed`);
      for (const f of r.files) log(`updated ${join(dir, f)}`);
    }
  }

  for (const s of p.stale) {
    if (opts.prune && !opts.dryRun) {
      rmSync(join(s.scenarioDir, s.file), { force: true });
      const manifest = manifestFor(s.scenarioDir);
      delete manifest.lines[s.file];
      writeManifest(s.scenarioDir, manifest);
      summary.pruned++;
      log(`pruned ${s.file}`);
    } else {
      log(`stale: ${s.file} is in the manifest but no line uses it (pass --prune to delete)`);
    }
  }
  return summary;
}

function withExtension(file: string, ext: string): string {
  return file.replace(/\.[a-z0-9]+$/i, '') + `.${ext}`;
}

function stripUndefined(config: Record<string, unknown>): VoiceConfig {
  const out: VoiceConfig = {};
  for (const [k, v] of Object.entries(config)) {
    if (v === undefined) continue;
    if ((k === 'voice' || k === 'model') && typeof v === 'string') out[k] = v;
    else if (k !== 'voice' && k !== 'model') out[k] = v;
  }
  return out;
}

/** Keeps every up-to-date item (they cost nothing) and at most `limit` items that need work. */
function limitWork(items: PlanItem[], limit: number): PlanItem[] {
  let left = limit;
  return items.filter((i) => {
    if (i.reason === 'up-to-date') return true;
    if (left <= 0) return false;
    left--;
    return true;
  });
}
