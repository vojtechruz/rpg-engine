import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';
import { Campaign } from '../scenario/campaign.js';
import { Location } from '../scenario/location.js';
import { Combat, Dialogue, Scenario, ScenarioManifest } from '../scenario/scenario.js';
import { Universe, UniverseManifest, universeEntityFiles, universeFileToKey } from '../universe/universe.js';
import { hasErrors, zodIssues, type Issue } from './issues.js';
import { lintScenario } from './lint.js';
import { validateScenarioRefs, validateUniverseRefs } from './refs.js';

export interface LoadResult<T> {
  data: T | undefined;
  issues: Issue[];
}

function readYaml(file: string, issues: Issue[], label = file): unknown {
  try {
    return parse(readFileSync(file, 'utf8'));
  } catch (err) {
    issues.push({ level: 'error', file: label, path: '', message: `cannot parse YAML: ${(err as Error).message}` });
    return undefined;
  }
}

function parseFile<T>(file: string, schema: z.ZodType<T, unknown>, issues: Issue[], label = file): T | undefined {
  const raw = readYaml(file, issues, label);
  if (raw === undefined) return undefined;
  const result = schema.safeParse(raw);
  if (!result.success) {
    issues.push(...zodIssues(label, result.error));
    return undefined;
  }
  return result.data;
}

function yamlFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.yaml') || f.endsWith('.yml'))
    .map((f) => join(dir, f))
    .sort();
}

/** Loads `universe.yaml` plus the optional entity files in the same folder. */
export function loadUniverse(dir: string): LoadResult<Universe> {
  const issues: Issue[] = [];
  const rel = (f: string) => relative(dir, f) || basename(f);
  const manifestFile = join(dir, 'universe.yaml');
  if (!existsSync(manifestFile)) {
    return { data: undefined, issues: [{ level: 'error', file: manifestFile, path: '', message: 'universe.yaml not found' }] };
  }
  const manifest = parseFile(manifestFile, UniverseManifest, issues, rel(manifestFile));
  const parts: Record<string, unknown> = {};
  for (const [fileName, schema] of Object.entries(universeEntityFiles)) {
    const file = join(dir, fileName);
    if (!existsSync(file)) continue;
    const parsed = parseFile(file, schema as z.ZodType<unknown, unknown>, issues, rel(file));
    if (parsed !== undefined) parts[universeFileToKey[fileName as keyof typeof universeEntityFiles]] = parsed;
  }
  if (!manifest || hasErrors(issues)) return { data: undefined, issues };
  const whole = Universe.safeParse({ ...manifest, ...parts });
  if (!whole.success) {
    issues.push(...zodIssues(rel(manifestFile), whole.error));
    return { data: undefined, issues };
  }
  issues.push(...validateUniverseRefs(whole.data, rel(manifestFile)));
  return { data: hasErrors(issues) ? undefined : whole.data, issues };
}

/**
 * Loads `scenario.yaml` plus `locations/*.yaml` (one location per file, or a
 * list per file), `dialogues/*.yaml` and `combats/*.yaml`.
 */
export function loadScenario(dir: string, universe?: Universe): LoadResult<Scenario> {
  const issues: Issue[] = [];
  const rel = (f: string) => relative(dir, f) || basename(f);
  const manifestFile = join(dir, 'scenario.yaml');
  if (!existsSync(manifestFile)) {
    return { data: undefined, issues: [{ level: 'error', file: manifestFile, path: '', message: 'scenario.yaml not found' }] };
  }
  const manifest = parseFile(manifestFile, ScenarioManifest, issues, rel(manifestFile));
  const listOrOne = <T>(schema: z.ZodType<T, unknown>) => z.union([z.array(schema), schema.transform((x) => [x])]);
  const collect = <T>(sub: string, schema: z.ZodType<T, unknown>): T[] =>
    yamlFiles(join(dir, sub)).flatMap((f) => parseFile(f, listOrOne(schema), issues, rel(f)) ?? []);
  const locations = collect('locations', Location);
  const dialogues = collect('dialogues', Dialogue);
  const combats = collect('combats', Combat);
  if (!manifest || hasErrors(issues)) return { data: undefined, issues };
  const whole = Scenario.safeParse({ ...manifest, locations, dialogues, combats });
  if (!whole.success) {
    issues.push(...zodIssues(rel(manifestFile), whole.error));
    return { data: undefined, issues };
  }
  if (universe) {
    issues.push(...validateScenarioRefs(universe, whole.data, rel(manifestFile)));
    if (!hasErrors(issues)) issues.push(...lintScenario(universe, whole.data, rel(manifestFile)));
  }
  return { data: hasErrors(issues) ? undefined : whole.data, issues };
}

export interface ContentRoot {
  universes: Map<string, Universe>;
  campaigns: Map<string, Campaign>;
  scenarios: Map<string, Scenario>;
  issues: Issue[];
}

/**
 * Loads a whole content folder:
 * `universes/<id>/`, `campaigns/<id>/campaign.yaml`, `campaigns/<id>/scenarios/<id>/`.
 */
export function loadContentRoot(root: string): ContentRoot {
  const out: ContentRoot = { universes: new Map(), campaigns: new Map(), scenarios: new Map(), issues: [] };
  const subdirs = (dir: string) =>
    existsSync(dir) ? readdirSync(dir).map((d) => join(dir, d)).filter((d) => statSync(d).isDirectory()).sort() : [];
  const tag = (issues: Issue[], prefix: string) => issues.map((i) => ({ ...i, file: `${prefix}/${i.file}` }));

  for (const dir of subdirs(join(root, 'universes'))) {
    const r = loadUniverse(dir);
    out.issues.push(...tag(r.issues, relative(root, dir)));
    if (r.data) out.universes.set(r.data.id, r.data);
  }
  for (const dir of subdirs(join(root, 'campaigns'))) {
    const campaignFile = join(dir, 'campaign.yaml');
    const prefix = relative(root, dir);
    let campaign: Campaign | undefined;
    if (existsSync(campaignFile)) {
      const issues: Issue[] = [];
      campaign = parseFile(campaignFile, Campaign, issues, 'campaign.yaml');
      out.issues.push(...tag(issues, prefix));
      if (campaign) out.campaigns.set(campaign.id, campaign);
    }
    for (const sdir of subdirs(join(dir, 'scenarios'))) {
      const issues: Issue[] = [];
      const manifestRaw = existsSync(join(sdir, 'scenario.yaml')) ? readYaml(join(sdir, 'scenario.yaml'), issues) : undefined;
      const universeId = (manifestRaw as { universe?: string } | undefined)?.universe ?? campaign?.universe;
      const universe = universeId ? out.universes.get(universeId) : undefined;
      if (universeId && !universe) {
        issues.push({ level: 'error', file: 'scenario.yaml', path: 'universe', message: `universe "${universeId}" is not loaded` });
      }
      const r = loadScenario(sdir, universe);
      out.issues.push(...tag([...issues, ...r.issues], relative(root, sdir)));
      if (r.data) out.scenarios.set(r.data.id, r.data);
    }
    if (campaign) {
      const prefixFile = `${prefix}/campaign.yaml`;
      if (!out.universes.has(campaign.universe)) {
        out.issues.push({ level: 'error', file: prefixFile, path: 'universe', message: `unknown universe "${campaign.universe}"` });
      }
      const ids = new Set(campaign.nodes.map((n) => n.scenario));
      if (!ids.has(campaign.start)) out.issues.push({ level: 'error', file: prefixFile, path: 'start', message: `start scenario "${campaign.start}" is not a node` });
      campaign.nodes.forEach((n, i) => {
        if (!out.scenarios.has(n.scenario)) out.issues.push({ level: 'error', file: prefixFile, path: `nodes[${i}].scenario`, message: `scenario "${n.scenario}" is not loaded` });
        n.next.forEach((b, bi) => {
          if (!ids.has(b.scenario)) out.issues.push({ level: 'error', file: prefixFile, path: `nodes[${i}].next[${bi}].scenario`, message: `scenario "${b.scenario}" is not a node` });
        });
      });
    }
  }
  return out;
}
