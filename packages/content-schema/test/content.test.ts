import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { formatIssue, lintScenario, loadContentRoot, loadScenario, loadUniverse, validateScenarioRefs } from '../src/node.js';

const root = resolve(__dirname, '../../../content');
const universeDir = resolve(root, 'universes/lovecraft');
const scenarioDir = resolve(root, 'campaigns/missing-scholar/scenarios/the-missing-scholar');

describe('example content', () => {
  it('loads without errors or warnings', () => {
    const result = loadContentRoot(root);
    expect(result.issues.map(formatIssue)).toEqual([]);
    expect([...result.universes.keys()].sort()).toEqual(['drift', 'gaslight', 'lovecraft']);
    expect([...result.campaigns.keys()].sort()).toEqual(['cold-start', 'missing-scholar', 'river-stair']);
    expect([...result.scenarios.keys()].sort()).toEqual(['dead-signal', 'new-file', 'the-missing-scholar', 'the-old-harbor', 'the-orders-archive']);
    expect(result.manifest.campaigns.map((c) => c.id).sort()).toEqual(['cold-start', 'missing-scholar', 'river-stair']);
  });

  it('merges universe entity files into the universe', () => {
    const u = loadUniverse(universeDir).data!;
    expect(u.skills.length).toBeGreaterThan(5);
    expect(u.archetypes.map((a) => a.id)).toContain('investigator');
    expect(u.settings.degrees.criticalDivisor).toBe(5);
  });

  it('the scene paintings a universe declares are in its folder', () => {
    const result = loadContentRoot(root);
    expect([...result.universes.values()].filter((u) => u.scenes).length).toBeGreaterThan(0);
    for (const [id, u] of result.universes) {
      for (const scene of [...(u.scenes?.title ?? []), ...(u.scenes?.settings ?? [])]) {
        expect(existsSync(resolve(root, 'universes', id, scene.image)), `${id}: ${scene.image}`).toBe(true);
      }
    }
  });

  it('every image the content declares is in its folder (the loader warns about each missing one)', () => {
    const result = loadContentRoot(root);
    const missing: string[] = [];
    const check = (dir: string, path: string | undefined, what: string) => {
      if (path !== undefined && !existsSync(resolve(root, dir, path))) missing.push(`${what}: ${dir}/${path}`);
    };
    for (const s of result.game?.scenes.picker ?? []) check('.', s.image, `picker scene ${s.id}`);
    for (const entry of result.manifest.universes) {
      const u = result.universes.get(entry.id)!;
      for (const a of u.archetypes) check(entry.dir, a.portrait, `archetype ${a.id}`);
      for (const e of u.enemies) check(entry.dir, e.image, `enemy ${e.id}`);
      for (const i of u.items) check(entry.dir, i.image, `item ${i.id}`);
      for (const a of u.attributes) check(entry.dir, a.icon, `attribute ${a.id}`);
      for (const s of u.skills) check(entry.dir, s.icon, `skill ${s.id}`);
      for (const c of u.conditions) check(entry.dir, c.icon, `condition ${c.id}`);
    }
    for (const campaign of result.manifest.campaigns) {
      for (const entry of campaign.scenarios) {
        const s = result.scenarios.get(entry.id)!;
        check(entry.dir, s.cover, `scenario ${s.id} cover`);
        for (const l of s.locations) check(entry.dir, l.image, `location ${l.id}`);
        for (const a of s.acts) check(entry.dir, a.map, `act ${a.id} map`);
        for (const d of s.dialogues) check(entry.dir, d.npc.portrait, `dialogue ${d.id} portrait`);
        for (const e of s.endings) check(entry.dir, e.image, `ending ${e.id}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('reads game.yaml with the world picker scenes and lists it in the manifest', () => {
    const result = loadContentRoot(root);
    expect(result.manifest.game).toBe('game.yaml');
    expect(result.game?.scenes.picker.length).toBeGreaterThan(0);
  });

  it('collects locations from one file per place', () => {
    const u = loadUniverse(universeDir).data!;
    const s = loadScenario(scenarioDir, u).data!;
    expect(s.locations.find((l) => l.id === 'professors-study')?.parent).toBe('professors-house');
    expect(s.acts.length).toBe(2);
  });
});

describe('reference validation', () => {
  it('reports an unknown skill and an unknown location', () => {
    const u = loadUniverse(universeDir).data!;
    const s = structuredClone(loadScenario(scenarioDir, u).data!);
    const loc = s.locations[0]!;
    loc.clues.push({
      id: 'broken',
      imageWhen: 'open',
      label: 'Broken',
      blocksProgress: false,
      repeatable: false,
      costMinutes: 0,
      interaction: { type: 'check', check: { skill: 'telepathy', roller: 'best', modifiers: [], passive: false, outcomes: { success: { effects: [] }, failure: { effects: [] } } } },
    });
    loc.exits.push({ to: 'nowhere', costMinutes: 1 });
    const messages = validateScenarioRefs(u, s).map((i) => i.message);
    expect(messages).toContain('unknown skill "telepathy"');
    expect(messages).toContain('unknown location "nowhere"');
  });
});

describe('lint', () => {
  it('warns when merchants pay out more than the scenario lets the party spend', () => {
    const u = loadUniverse(universeDir).data!;
    const s = structuredClone(loadScenario(scenarioDir, u).data!);
    expect(lintScenario(u, s).some((i) => i.path.startsWith('merchants'))).toBe(false);
    const grocer = s.merchants.find((m) => m.id === 'grocer')!;
    grocer.buys!.purse = 500;
    grocer.sells.push({ item: 'study-key' });
    const messages = lintScenario(u, s).filter((i) => i.path.startsWith('merchants')).map((i) => i.message);
    expect(messages.some((m) => m.includes('can earn 500'))).toBe(true);
    expect(messages.some((m) => m.includes('"study-key" has no price'))).toBe(true);
  });

  it('warns about a blocking clue with a single option', () => {
    const u = loadUniverse(universeDir).data!;
    const s = structuredClone(loadScenario(scenarioDir, u).data!);
    const clue = s.locations.flatMap((l) => l.clues).find((c) => c.blocksProgress && c.interaction.type === 'choice')!;
    if (clue.interaction.type === 'choice') clue.interaction.options.splice(1);
    const messages = lintScenario(u, s).map((i) => i.message);
    expect(messages.some((m) => m.includes('at least two options'))).toBe(true);
  });

  it('rejects a clue in an area its location does not have', () => {
    const u = loadUniverse(universeDir).data!;
    const s = structuredClone(loadScenario(scenarioDir, u).data!);
    const study = s.locations.find((l) => l.areas.length > 0)!;
    study.clues.find((c) => c.area !== undefined)!.area = 'attic';
    expect(validateScenarioRefs(u, s).map((i) => i.message)).toContain(`unknown area "attic" in location "${study.id}"`);
  });

  it('warns about an unreachable location', () => {
    const u = loadUniverse(universeDir).data!;
    const s = structuredClone(loadScenario(scenarioDir, u).data!);
    s.locations.push({ id: 'island', kind: 'place', name: 'Island', description: 'Far away', onFirstEnter: [], onEnter: [], imageVariants: [], exits: [], areas: [], clues: [] });
    const messages = lintScenario(u, s).map((i) => i.message);
    expect(messages).toContain('location "island" is not reachable from the start');
  });

  it('accepts audio tags and warns about brackets that are not', () => {
    const u = loadUniverse(universeDir).data!;
    const s = structuredClone(loadScenario(scenarioDir, u).data!);
    expect(lintScenario(u, s).some((i) => i.message.includes('audio tag'))).toBe(false);
    s.endings[0]!.text = { cs: '[tired] Je po všem. [high-pitched] Skoro. [pacing] Jdeme.' };
    const tagIssues = lintScenario(u, s).filter((i) => i.path.startsWith('endings[0].text'));
    expect(tagIssues.map((i) => i.path)).toEqual(['endings[0].text.cs', 'endings[0].text.cs']);
    expect(tagIssues[0]!.message).toContain('"[high-pitched]" is not an audio tag');
    expect(tagIssues[1]!.message).toContain('"[pacing]" says what the speaker does');
  });
});
