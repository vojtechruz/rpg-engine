import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { GameManifest } from '../game/game.js';
import { Campaign } from '../scenario/campaign.js';
import type { Scenario } from '../scenario/scenario.js';
import type { Universe } from '../universe/universe.js';
import { assembleScenario, assembleUniverse, parseSource, parseYamlText, type LoadResult, type Sources } from './assemble.js';
import { gameAssetIssues, scenarioAssetIssues, universeAssetIssues } from './assets.js';
import type { Issue } from './issues.js';
import type { ContentManifest } from './manifest.js';

export type { LoadResult } from './assemble.js';

const toPosix = (p: string) => p.split('\\').join('/');

/** Reads every YAML file under `dir` (one level of sub-folders) keyed by relative posix path. */
export function readSources(dir: string): Sources {
  const out: Sources = {};
  const walk = (d: string, depth: number) => {
    for (const name of readdirSync(d).sort()) {
      const full = join(d, name);
      if (statSync(full).isDirectory()) {
        if (depth < 1) walk(full, depth + 1);
      } else if (name.endsWith('.yaml') || name.endsWith('.yml')) {
        out[toPosix(relative(dir, full))] = readFileSync(full, 'utf8');
      }
    }
  };
  if (existsSync(dir)) walk(dir, 0);
  return out;
}

/** Loads `universe.yaml` plus the optional entity files in the same folder. */
export function loadUniverse(dir: string): LoadResult<Universe> {
  return assembleUniverse(readSources(dir));
}

/** Loads `scenario.yaml` plus `locations/`, `dialogues/`, `combats/` and `merchants/`. */
export function loadScenario(dir: string, universe?: Universe): LoadResult<Scenario> {
  return assembleScenario(readSources(dir), universe);
}

export interface ContentRoot {
  game?: GameManifest;
  universes: Map<string, Universe>;
  campaigns: Map<string, Campaign>;
  scenarios: Map<string, Scenario>;
  issues: Issue[];
  manifest: ContentManifest;
}

function subdirs(dir: string): string[] {
  return existsSync(dir) ? readdirSync(dir).map((d) => join(dir, d)).filter((d) => statSync(d).isDirectory()).sort() : [];
}

/**
 * Loads a whole content folder:
 * `universes/<id>/`, `campaigns/<id>/campaign.yaml`, `campaigns/<id>/scenarios/<id>/`.
 * Also builds the manifest a browser client needs to fetch the same content.
 */
export function loadContentRoot(root: string): ContentRoot {
  const out: ContentRoot = {
    universes: new Map(),
    campaigns: new Map(),
    scenarios: new Map(),
    issues: [],
    manifest: { universes: [], campaigns: [] },
  };
  const tag = (issues: Issue[], prefix: string) => issues.map((i) => ({ ...i, file: `${prefix}/${i.file}` }));

  const gameFile = join(root, 'game.yaml');
  if (existsSync(gameFile)) {
    const issues: Issue[] = [];
    const game = parseSource(readFileSync(gameFile, 'utf8'), GameManifest, 'game.yaml', issues);
    out.issues.push(...issues);
    if (game) {
      out.game = game;
      out.manifest.game = 'game.yaml';
      out.issues.push(...gameAssetIssues(game, root));
    }
  }

  for (const dir of subdirs(join(root, 'universes'))) {
    const rel = toPosix(relative(root, dir));
    const sources = readSources(dir);
    const r = assembleUniverse(sources);
    out.issues.push(...tag(r.issues, rel));
    if (r.data) {
      out.universes.set(r.data.id, r.data);
      out.manifest.universes.push({ id: r.data.id, dir: rel, files: Object.keys(sources) });
      out.issues.push(...tag(universeAssetIssues(r.data, dir), rel));
    }
  }
  for (const dir of subdirs(join(root, 'campaigns'))) {
    const rel = toPosix(relative(root, dir));
    const campaignFile = join(dir, 'campaign.yaml');
    let campaign: Campaign | undefined;
    const scenarios: ContentManifest['campaigns'][number]['scenarios'] = [];
    if (existsSync(campaignFile)) {
      const issues: Issue[] = [];
      campaign = parseSource(readFileSync(campaignFile, 'utf8'), Campaign, 'campaign.yaml', issues);
      out.issues.push(...tag(issues, rel));
      if (campaign) out.campaigns.set(campaign.id, campaign);
    }
    for (const sdir of subdirs(join(dir, 'scenarios'))) {
      const srel = toPosix(relative(root, sdir));
      const issues: Issue[] = [];
      const sources = readSources(sdir);
      const manifestRaw = sources['scenario.yaml'] !== undefined ? parseYamlText(sources['scenario.yaml'], 'scenario.yaml', issues) : undefined;
      const universeId = (manifestRaw as { universe?: string } | undefined)?.universe ?? campaign?.universe;
      const universe = universeId ? out.universes.get(universeId) : undefined;
      if (universeId && !universe) {
        issues.push({ level: 'error', file: 'scenario.yaml', path: 'universe', message: `universe "${universeId}" is not loaded` });
      }
      const r = assembleScenario(sources, universe);
      out.issues.push(...tag([...issues, ...r.issues], srel));
      if (r.data) {
        out.scenarios.set(r.data.id, r.data);
        scenarios.push({ id: r.data.id, dir: srel, files: Object.keys(sources) });
        out.issues.push(...tag(scenarioAssetIssues(r.data, sdir), srel));
      }
    }
    if (campaign) {
      const prefixFile = `${rel}/campaign.yaml`;
      out.manifest.campaigns.push({ id: campaign.id, dir: rel, file: `${rel}/campaign.yaml`, scenarios });
      if (!out.universes.has(campaign.universe)) {
        out.issues.push({ level: 'error', file: prefixFile, path: 'universe', message: `unknown universe "${campaign.universe}"` });
      }
      const archetypes = new Set(out.universes.get(campaign.universe)?.archetypes.map((x) => x.id) ?? []);
      for (const key of ['members', 'recommended'] as const) {
        campaign.party[key].forEach((id, i) => {
          if (out.universes.has(campaign!.universe) && !archetypes.has(id)) {
            out.issues.push({ level: 'error', file: prefixFile, path: `party.${key}.${i}`, message: `unknown archetype "${id}"` });
          }
        });
      }
      const startSize = out.scenarios.get(campaign.start)?.partySize;
      if (startSize && campaign.party.members.length > startSize.max) {
        out.issues.push({ level: 'error', file: prefixFile, path: 'party.members', message: `${campaign.party.members.length} members, the start scenario takes at most ${startSize.max}` });
      }
      if (startSize && campaign.party.mode === 'fixed' && campaign.party.members.length < startSize.min) {
        out.issues.push({ level: 'error', file: prefixFile, path: 'party.members', message: `a fixed party of ${campaign.party.members.length}, the start scenario needs at least ${startSize.min}` });
      }
      const ids = new Set(campaign.nodes.map((n) => n.scenario));
      if (!ids.has(campaign.start)) out.issues.push({ level: 'error', file: prefixFile, path: 'start', message: `start scenario "${campaign.start}" is not a node` });
      if (campaign.cover !== undefined && !existsSync(join(dir, campaign.cover))) out.issues.push({ level: 'warning', file: prefixFile, path: 'cover', message: `image file not found: ${campaign.cover}` });
      campaign.nodes.forEach((n, i) => {
        if (!out.scenarios.has(n.scenario)) out.issues.push({ level: 'error', file: prefixFile, path: `nodes[${i}].scenario`, message: `scenario "${n.scenario}" is not loaded` });
        n.next.forEach((b, bi) => {
          if (!ids.has(b.scenario)) out.issues.push({ level: 'error', file: prefixFile, path: `nodes[${i}].next[${bi}].scenario`, message: `scenario "${b.scenario}" is not a node` });
        });
      });
    }
  }
  // Folders come alphabetically; the campaign list follows `order` so content decides which campaign is first.
  out.manifest.campaigns.sort((a, b) => (out.campaigns.get(a.id)?.order ?? 0) - (out.campaigns.get(b.id)?.order ?? 0) || a.id.localeCompare(b.id));
  return out;
}
