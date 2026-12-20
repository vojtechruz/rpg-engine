import { parse } from 'yaml';
import * as z from 'zod';
import { validateUniverseLinks } from '../common/links.js';
import { Location } from '../scenario/location.js';
import { Combat, Dialogue, Merchant, Scenario, ScenarioManifest } from '../scenario/scenario.js';
import { Universe, UniverseManifest, universeEntityFiles, universeFileToKey } from '../universe/universe.js';
import { hasErrors, zodIssues, type Issue } from './issues.js';
import { lintScenario } from './lint.js';
import { validateScenarioRefs, validateUniverseRefs } from './refs.js';

/**
 * Browser-safe assembly of content from already-read YAML texts, keyed by the
 * file's path relative to the universe or scenario folder (forward slashes).
 * The Node loader reads the folder and delegates here.
 */
export type Sources = Record<string, string>;

export interface LoadResult<T> {
  data: T | undefined;
  issues: Issue[];
}

export function parseYamlText(text: string, label: string, issues: Issue[]): unknown {
  try {
    return parse(text);
  } catch (err) {
    issues.push({ level: 'error', file: label, path: '', message: `cannot parse YAML: ${(err as Error).message}` });
    return undefined;
  }
}

export function parseSource<T>(text: string, schema: z.ZodType<T, unknown>, label: string, issues: Issue[]): T | undefined {
  const raw = parseYamlText(text, label, issues);
  if (raw === undefined) return undefined;
  const result = schema.safeParse(raw);
  if (!result.success) {
    issues.push(...zodIssues(label, result.error));
    return undefined;
  }
  return result.data;
}

const listOrOne = <T>(schema: z.ZodType<T, unknown>) => z.union([z.array(schema), schema.transform((x) => [x])]);

function inFolder(sources: Sources, folder: string): string[] {
  return Object.keys(sources)
    .filter((k) => k.startsWith(`${folder}/`) && (k.endsWith('.yaml') || k.endsWith('.yml')))
    .sort();
}

export function assembleUniverse(sources: Sources): LoadResult<Universe> {
  const issues: Issue[] = [];
  const manifestText = sources['universe.yaml'];
  if (manifestText === undefined) {
    return { data: undefined, issues: [{ level: 'error', file: 'universe.yaml', path: '', message: 'universe.yaml not found' }] };
  }
  const manifest = parseSource(manifestText, UniverseManifest, 'universe.yaml', issues);
  const parts: Record<string, unknown> = {};
  for (const [fileName, schema] of Object.entries(universeEntityFiles)) {
    const text = sources[fileName];
    if (text === undefined) continue;
    const parsed = parseSource(text, schema as z.ZodType<unknown, unknown>, fileName, issues);
    if (parsed !== undefined) parts[universeFileToKey[fileName as keyof typeof universeEntityFiles]] = parsed;
  }
  if (!manifest || hasErrors(issues)) return { data: undefined, issues };
  const whole = Universe.safeParse({ ...manifest, ...parts });
  if (!whole.success) {
    issues.push(...zodIssues('universe.yaml', whole.error));
    return { data: undefined, issues };
  }
  issues.push(...validateUniverseRefs(whole.data, 'universe.yaml'));
  issues.push(...validateUniverseLinks(whole.data, 'universe.yaml'));
  return { data: hasErrors(issues) ? undefined : whole.data, issues };
}

export function assembleScenario(sources: Sources, universe?: Universe): LoadResult<Scenario> {
  const issues: Issue[] = [];
  const manifestText = sources['scenario.yaml'];
  if (manifestText === undefined) {
    return { data: undefined, issues: [{ level: 'error', file: 'scenario.yaml', path: '', message: 'scenario.yaml not found' }] };
  }
  const manifest = parseSource(manifestText, ScenarioManifest, 'scenario.yaml', issues);
  const collect = <T>(folder: string, schema: z.ZodType<T, unknown>): T[] =>
    inFolder(sources, folder).flatMap((k) => parseSource(sources[k]!, listOrOne(schema), k, issues) ?? []);
  const locations = collect('locations', Location);
  const dialogues = collect('dialogues', Dialogue);
  const combats = collect('combats', Combat);
  const merchants = collect('merchants', Merchant);
  if (!manifest || hasErrors(issues)) return { data: undefined, issues };
  const whole = Scenario.safeParse({ ...manifest, locations, dialogues, combats, merchants });
  if (!whole.success) {
    issues.push(...zodIssues('scenario.yaml', whole.error));
    return { data: undefined, issues };
  }
  if (universe) {
    issues.push(...validateScenarioRefs(universe, whole.data, 'scenario.yaml'));
    if (!hasErrors(issues)) issues.push(...lintScenario(universe, whole.data, 'scenario.yaml'));
  }
  return { data: hasErrors(issues) ? undefined : whole.data, issues };
}
