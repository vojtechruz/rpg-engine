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
  it('warns about a blocking clue with a single option', () => {
    const u = loadUniverse(universeDir).data!;
    const s = structuredClone(loadScenario(scenarioDir, u).data!);
    const clue = s.locations.flatMap((l) => l.clues).find((c) => c.blocksProgress && c.interaction.type === 'choice')!;
    if (clue.interaction.type === 'choice') clue.interaction.options.splice(1);
    const messages = lintScenario(u, s).map((i) => i.message);
    expect(messages.some((m) => m.includes('at least two options'))).toBe(true);
  });

  it('warns about an unreachable location', () => {
    const u = loadUniverse(universeDir).data!;
    const s = structuredClone(loadScenario(scenarioDir, u).data!);
    s.locations.push({ id: 'island', kind: 'place', name: 'Island', description: 'Far away', onFirstEnter: [], onEnter: [], exits: [], clues: [] });
    const messages = lintScenario(u, s).map((i) => i.message);
    expect(messages).toContain('location "island" is not reachable from the start');
  });
});
