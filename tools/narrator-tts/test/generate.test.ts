process.env['FFMPEG'] = 'no-such-ffmpeg-binary';

import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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

/** The scenario's YAML files as the tests start: generated paths stripped, so the run starts from content that names only its own audio. */
const pristine = new Map<string, string>();

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'narrator-tts-test-'));
  cpSync(SOURCE, root, { recursive: true });
  // The repository content already ships generated audio. Undo that in the copy:
  // drop the files and the manifest, remove derived `audio/<lang>/…` lines and
  // reduce per-language maps to the path the author wrote (the default language's).
  rmSync(join(root, SCENARIO, 'audio'), { recursive: true, force: true });
  for (const rel of ['scenario.yaml', 'locations/professors-house.yaml', 'locations/town.yaml']) {
    const file = join(root, SCENARIO, rel);
    const text = readFileSync(file, 'utf8')
      .split('\n')
      .flatMap((line) => {
        const m = /^(\s+)(narration|audio): (?:\{ cs: )?(audio\/\S+?)(?:,.*\})?$/.exec(line);
        if (!m) return [line];
        const [, indent, field, path] = m;
        return path!.startsWith('audio/cs/') || path!.startsWith('audio/en/') ? [] : [`${indent}${field}: ${path}`];
      })
      .join('\n');
    writeFileSync(file, text);
    pristine.set(rel, text);
  }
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
    expect(sites.find((s) => s.key === 'location/hallway')).toMatchObject({ kind: 'location', audio: { cs: 'audio/hallway-enter.mp3', en: 'audio/en/location-hallway.mp3' }, field: 'audio' });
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
    const first = await generate({ contentRoot: root, provider: mock, scenario: 'the-missing-scholar', normalize: false, writeBack: true, log: (l) => log.push(l) });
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

    const second = await generate({ contentRoot: root, provider: mock, scenario: 'the-missing-scholar', normalize: false, writeBack: true });
    expect(second.generated).toBe(0);
    expect(second.upToDate).toBe(first.planned);
    expect(second.writtenBack).toEqual([]);
  });

  it('regenerates a line whose text or voice changed and reports stale files', () => {
    const changed = plan({ contentRoot: root, provider: mock, scenario: 'the-missing-scholar', voice: { voice: 'other' }, only: 'location/hallway' });
    expect(changed.items.map((i) => i.reason)).toEqual(['changed']);
    const forced = plan({ contentRoot: root, provider: mock, scenario: 'the-missing-scholar', force: true, only: 'act/' });
    expect(forced.items.every((i) => i.reason === 'forced')).toBe(true);
    const missing = plan({ contentRoot: root, provider: mock, scenario: 'the-missing-scholar', only: 'location/hallway' });
    rmSync(join(root, SCENARIO, 'audio/hallway-enter.wav'));
    expect(plan({ contentRoot: root, provider: mock, scenario: 'the-missing-scholar', only: 'location/hallway' }).items[0]?.reason).toBe('missing');
    expect(missing.items[0]?.reason).toBe('up-to-date');
  });

  it('adds another language as a per-language map next to the default path', async () => {
    const dir = join(root, SCENARIO);
    const untouched = await generate({ contentRoot: root, provider: mock, scenario: 'the-missing-scholar', normalize: false, lang: 'en', only: 'ending/too-late' });
    expect(untouched.generated).toBe(1);
    expect(untouched.writtenBack).toEqual([]);
    expect(readFileSync(join(dir, 'scenario.yaml'), 'utf8')).toContain('narration: audio/cs/ending-too-late.wav\n');

    const en = await generate({ contentRoot: root, provider: mock, scenario: 'the-missing-scholar', normalize: false, lang: 'en', writeBack: true, only: 'location/hallway' });
    expect(en.generated).toBe(1);
    expect(existsSync(join(dir, 'audio/en/location-hallway.wav'))).toBe(true);
    expect(en.writtenBack.length).toBe(1);
    expect(readFileSync(join(dir, 'locations/professors-house.yaml'), 'utf8')).toContain('audio: { cs: audio/hallway-enter.wav, en: audio/en/location-hallway.wav }');
    const reloaded = loadContentRoot(root);
    expect(reloaded.issues.filter((i) => i.level === 'error')).toEqual([]);
    expect(reloaded.scenarios.get('the-missing-scholar')?.locations.find((l) => l.id === 'hallway')?.narration?.audio).toEqual({ cs: 'audio/hallway-enter.wav', en: 'audio/en/location-hallway.wav' });

    const again = await generate({ contentRoot: root, provider: mock, scenario: 'the-missing-scholar', normalize: false, lang: 'en', writeBack: true, only: 'location/hallway' });
    expect(again.writtenBack).toEqual([]);
  });

  it('write-back touches only the lines it adds', () => {
    const text = readFileSync(join(root, SCENARIO, 'scenario.yaml'), 'utf8');
    const original = pristine.get('scenario.yaml') ?? '';
    // Comments, spacing and flow style stay as written; only narration/audio lines are new.
    expect(text).toContain('deadlineMinute: 960    # midnight');
    expect(text).toContain('onDeadline: [{ type: endScenario, ending: too-late }]');
    const added = text.split('\n').filter((l) => !original.includes(l));
    expect(added.length).toBeGreaterThan(0);
    expect(added.every((l) => /^\s+(narration|audio): /.test(l))).toBe(true);
  });

  it('dry run counts characters and writes nothing', async () => {
    const dry = await generate({ contentRoot: root, provider: mock, scenario: 'the-missing-scholar', dryRun: true, force: true, only: 'event/', lang: 'en' });
    expect(dry.generated).toBe(0);
    expect(dry.characters).toBeGreaterThan(0);
    expect(existsSync(join(root, SCENARIO, 'audio/en/event-ritual-begins.wav'))).toBe(false);
  });

  it('sends audio tags and the voice direction only to a model that performs them', () => {
    // Its own copy of the content: the tests above leave theirs half generated.
    const own = mkdtempSync(join(tmpdir(), 'narrator-tts-tags-'));
    cpSync(SOURCE, own, { recursive: true });
    const file = join(own, SCENARIO, 'scenario.yaml');
    const before = readFileSync(file, 'utf8');
    const scenario = loadContentRoot(own).scenarios.get('the-missing-scholar')!;
    const intro = scenario.acts[0]!.intro!.text;
    const cs = typeof intro === 'string' ? intro : intro['cs']!;
    expect(before).toContain(cs);
    const base = { contentRoot: own, scenario: 'the-missing-scholar', only: 'act/act-1/intro' };
    const untouched = plan({ ...base, provider: mock }).items[0]!;
    try {
      // The tag goes inside the line: a YAML value that starts with `[` would need quotes.
      writeFileSync(file, before.replace(cs, `${cs} [sighs]`));
      const voice = { direction: '[dramatically] [deep voice]' };
      const plain = plan({ ...base, provider: mock, voice }).items[0]!;
      expect(plain.text).toBe(cs);
      expect(plain.hash).toBe(untouched.hash);
      const performed = plan({ ...base, provider: { ...mock, tags: () => true }, voice }).items[0]!;
      expect(performed.text).toBe(`[dramatically] [deep voice] ${cs} [sighs]`);
      expect(performed.hash).not.toBe(untouched.hash);
      const wrong = plan({ ...base, provider: { ...mock, tags: () => true }, voice: { direction: 'dramaticky' } });
      expect(wrong.items[0]!.text).toBe(`${cs} [sighs]`);
      expect(wrong.warnings.some((w) => w.includes('not audio tags only'))).toBe(true);
    } finally {
      rmSync(own, { recursive: true, force: true });
    }
  });
});
