process.env['FFMPEG'] = 'no-such-ffmpeg-binary';

import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadContentRoot } from '@rpg-engine/content-schema/node';
import { generate, plan } from '../src/generate.js';
import { collectNarration, derivedPath } from '../src/lines.js';
import { readManifest } from '../src/manifest.js';
import { mock } from '../src/providers/mock.js';

const SOURCE = resolve(import.meta.dirname, '../../../content');
const SCENARIO = 'campaigns/missing-scholar/scenarios/the-missing-scholar';
let root: string;

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'narrator-tts-test-'));
  cpSync(SOURCE, root, { recursive: true });
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('collectNarration', () => {
  it('finds the narrator lines of the example scenario with stable keys', () => {
    const content = loadContentRoot(SOURCE);
    const scenario = content.scenarios.get('the-missing-scholar');
    expect(scenario).toBeDefined();
    const sites = collectNarration(scenario!);
    const keys = sites.map((s) => s.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(sites.find((s) => s.key === 'location/hallway')).toMatchObject({ kind: 'location', audio: 'audio/hallway-enter.mp3', field: 'audio' });
    expect(keys).toContain('act/act-1/intro');
    expect(keys).toContain('ending/ritual-interrupted');
    expect(sites.find((s) => s.key === 'ending/ritual-interrupted')).toMatchObject({ field: 'narration', owner: { collection: 'endings', id: 'ritual-interrupted' } });
  });

  it('derives language folders from keys', () => {
    expect(derivedPath('clue/desk-drawer/success', 'cs', 'mp3')).toBe('audio/cs/clue-desk-drawer-success.mp3');
  });
});

describe('generate', () => {
  it('writes every line once, then finds everything up to date', async () => {
    const log: string[] = [];
    const first = await generate({ contentRoot: root, provider: mock, normalize: false, writeBack: true, log: (l) => log.push(l) });
    expect(first.failed).toEqual([]);
    expect(first.generated).toBeGreaterThan(5);
    expect(first.generated).toBe(first.planned);
    const dir = join(root, SCENARIO);
    // The content named an .mp3 but the keyless provider makes WAV without ffmpeg: the extension follows the file.
    expect(existsSync(join(dir, 'audio/hallway-enter.wav'))).toBe(true);
    expect(existsSync(join(dir, 'audio/cs/act-act-1-intro.wav'))).toBe(true);
    const manifest = readManifest(dir);
    expect(Object.keys(manifest.lines).length).toBe(first.generated);
    expect(manifest.lines['audio/hallway-enter.wav']).toMatchObject({ key: 'location/hallway', lang: 'cs', provider: 'mock' });
    expect(first.writtenBack.length).toBeGreaterThan(0);

    // Write-back filled the paths in and the content still validates.
    const reloaded = loadContentRoot(root);
    expect(reloaded.issues.filter((i) => i.level === 'error')).toEqual([]);
    const scenario = reloaded.scenarios.get('the-missing-scholar')!;
    expect(scenario.locations.find((l) => l.id === 'hallway')?.narration?.audio).toBe('audio/hallway-enter.wav');
    expect(scenario.acts.find((a) => a.id === 'act-1')?.intro?.audio).toBe('audio/cs/act-act-1-intro.wav');
    expect(scenario.endings.find((e) => e.id === 'ritual-interrupted')?.narration).toBe('audio/cs/ending-ritual-interrupted.wav');
    expect(readFileSync(join(dir, 'scenario.yaml'), 'utf8')).toContain('narration: audio/cs/ending-ritual-interrupted.wav');

    const second = await generate({ contentRoot: root, provider: mock, normalize: false, writeBack: true });
    expect(second.generated).toBe(0);
    expect(second.upToDate).toBe(first.planned);
    expect(second.writtenBack).toEqual([]);
  });

  it('regenerates a line whose text or voice changed and reports stale files', () => {
    const changed = plan({ contentRoot: root, provider: mock, voice: { voice: 'other' }, only: 'location/hallway' });
    expect(changed.items.map((i) => i.reason)).toEqual(['changed']);
    const forced = plan({ contentRoot: root, provider: mock, force: true, only: 'act/' });
    expect(forced.items.every((i) => i.reason === 'forced')).toBe(true);
    const missing = plan({ contentRoot: root, provider: mock, only: 'location/hallway' });
    rmSync(join(root, SCENARIO, 'audio/hallway-enter.wav'));
    expect(plan({ contentRoot: root, provider: mock, only: 'location/hallway' }).items[0]?.reason).toBe('missing');
    expect(missing.items[0]?.reason).toBe('up-to-date');
  });

  it('puts another language next to the default one without touching the content', async () => {
    const en = await generate({ contentRoot: root, provider: mock, normalize: false, lang: 'en', writeBack: true, only: 'location/hallway', dryRun: false });
    expect(en.generated).toBe(1);
    expect(existsSync(join(root, SCENARIO, 'audio/en/location-hallway.wav'))).toBe(true);
    expect(en.writtenBack).toEqual([]);
  });

  it('dry run counts characters and writes nothing', async () => {
    const dry = await generate({ contentRoot: root, provider: mock, dryRun: true, force: true, only: 'ending/', lang: 'en' });
    expect(dry.generated).toBe(0);
    expect(dry.characters).toBeGreaterThan(0);
    expect(existsSync(join(root, SCENARIO, 'audio/en/ending-too-late.wav'))).toBe(false);
  });
});
