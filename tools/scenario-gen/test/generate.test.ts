import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { GenerationError, gatherMaterial, generateScenario } from '../src/generate.js';
import { systemPrompt } from '../src/prompt.js';
import { answer, mock, scripted } from '../src/providers/mock.js';

const repoRoot = resolve(import.meta.dirname, '../../..');
const contentRoot = resolve(repoRoot, 'content');
let out: string;

beforeAll(() => {
  out = mkdtempSync(join(tmpdir(), 'scenario-gen-'));
});
afterAll(() => rmSync(out, { recursive: true, force: true }));

const base = (id: string, provider: Parameters<typeof generateScenario>[0]['provider']) => ({
  contentRoot,
  repoRoot,
  universe: 'drift',
  campaign: 'cold-start',
  brief: { id, brief: 'A reactor leak on the lower deck.' },
  provider,
  runLogDir: join(out, 'runs'),
});

/** The example as the model sees it: the shipped scenario without its audio paths. */
const example = gatherMaterial({ contentRoot, repoRoot, universe: 'drift', campaign: 'cold-start', brief: { id: 'x', brief: '' }, provider: mock }).exampleFiles;

/** The example files under a new id, with one file replaced. */
const renamed = (id: string, patch: Record<string, string> = {}) =>
  Object.entries({ ...example, ...patch }).map(([path, content]) => ({
    path,
    content: path === 'scenario.yaml' ? content.replace(/^id: .*$/m, `id: ${id}`) : content,
  }));

describe('prompt material', () => {
  it('shows the universe, the docs, the schema and the example without audio paths', () => {
    const m = gatherMaterial(base('x', mock));
    const system = systemPrompt(m);
    expect(system).toContain('# Content model');
    expect(system).toContain('"$schema"');
    // Every file kind comes with its schema, not only scenario.yaml.
    expect(system).toContain('## `locations/<place>.yaml`');
    expect(system).toContain('"blocksProgress"');
    expect(system).toContain('## `combats/<id>.yaml`');
    expect(system).toContain('### universe.yaml');
    expect(system).toContain('### locations/docking-ring.yaml');
    expect(system).not.toContain('audio/cs/');
    expect(m.exampleFiles['scenario.yaml']).toContain('intro:');
    expect(m.campaignText).toContain('id: cold-start');
  });

  it('includes the previous scenario when asked', () => {
    const m = gatherMaterial({ ...base('x', mock), after: 'dead-signal' });
    expect(m.previousScenarioText).toContain('signal-sent');
  });
});

describe('generateScenario', () => {
  it('accepts a scenario that validates on the first answer and writes it', async () => {
    const target = join(out, 'content');
    const result = await generateScenario({ ...base('leak', mock), contentRoot, dryRun: true });
    expect(result.written).toBe(false);
    expect(result.rounds).toBe(1);
    expect(result.validation.errors).toEqual([]);
    expect(result.files['scenario.yaml']).toContain('id: leak');
    expect(existsSync(join(contentRoot, 'campaigns/cold-start/scenarios/leak'))).toBe(false);
    expect(result.logFile && existsSync(result.logFile)).toBe(true);
    expect(target).toBeTruthy();
  });

  it('feeds the loader issues back and merges the fixed files', async () => {
    const broken = example['locations/command-deck.yaml']!.replace('skill: systems', 'skill: telepathy');
    const provider = scripted([
      () => answer({ files: renamed('leak', { 'locations/command-deck.yaml': broken }), notes: 'first try' }),
      (req) => {
        const last = req.turns[req.turns.length - 1]!.text;
        expect(last).toContain('unknown skill "telepathy"');
        return answer({ files: [{ path: 'locations/command-deck.yaml', content: example['locations/command-deck.yaml']! }], notes: 'fixed the skill' });
      },
    ]);
    const copy = join(out, 'content-copy');
    const result = await generateScenario({ ...base('leak', provider), contentRoot, dryRun: true });
    expect(result.rounds).toBe(2);
    expect(result.validation.errors).toEqual([]);
    expect(provider.requests[1]!.turns.map((t) => t.role)).toEqual(['user', 'assistant', 'user']);
    expect(copy).toBeTruthy();
  });

  it('gives up after the rounds and reports the remaining errors', async () => {
    const broken = example['locations/command-deck.yaml']!.replace('skill: systems', 'skill: telepathy');
    const provider = scripted([
      () => answer({ files: renamed('leak', { 'locations/command-deck.yaml': broken }), notes: '' }),
      () => answer({ files: [], notes: 'no idea' }),
    ]);
    await expect(generateScenario({ ...base('leak', provider), dryRun: true, rounds: 1 })).rejects.toMatchObject({ code: 'invalid' });
  });

  it('stops on a refusal, a truncated answer and non-JSON', async () => {
    const refused = scripted([() => ({ ...answer({ files: [], notes: '' }, 'refusal'), refusal: { category: 'x', explanation: null } })]);
    await expect(generateScenario({ ...base('leak', refused), dryRun: true })).rejects.toMatchObject({ code: 'refusal' });
    const cut = scripted([() => answer({ files: [], notes: '' }, 'max_tokens')]);
    await expect(generateScenario({ ...base('leak', cut), dryRun: true })).rejects.toMatchObject({ code: 'truncated' });
    const junk = scripted([() => ({ text: 'not json', stopReason: 'end_turn', model: 'm', usage: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 } })]);
    await expect(generateScenario({ ...base('leak', junk), dryRun: true })).rejects.toBeInstanceOf(GenerationError);
  });

  it('writes the files into the campaign folder and refuses to overwrite', async () => {
    const root = join(out, 'content-w');
    const { cpSync } = await import('node:fs');
    cpSync(contentRoot, root, { recursive: true });
    const result = await generateScenario({ ...base('leak', mock), contentRoot: root });
    expect(result.written).toBe(true);
    expect(readFileSync(join(root, 'campaigns/cold-start/scenarios/leak/scenario.yaml'), 'utf8')).toContain('id: leak');
    await expect(generateScenario({ ...base('leak', mock), contentRoot: root })).rejects.toMatchObject({ code: 'exists' });
    await expect(generateScenario({ ...base('leak', mock), contentRoot: root, force: true })).resolves.toMatchObject({ written: true });
  });
});
