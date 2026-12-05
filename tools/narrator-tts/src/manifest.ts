import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export interface ManifestEntry {
  key: string;
  lang: string;
  provider: string;
  /** Hash of provider, voice settings, language and text; the line is regenerated when it changes. */
  hash: string;
  text: string;
  generatedAt: string;
}

export interface AudioManifest {
  version: 1;
  /** Keyed by the audio path relative to the scenario folder. */
  lines: Record<string, ManifestEntry>;
}

export const MANIFEST_FILE = 'audio/manifest.json';

export function readManifest(scenarioDir: string): AudioManifest {
  const file = join(scenarioDir, MANIFEST_FILE);
  if (!existsSync(file)) return { version: 1, lines: {} };
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8')) as Partial<AudioManifest>;
    if (parsed.version !== 1 || typeof parsed.lines !== 'object' || parsed.lines === null) return { version: 1, lines: {} };
    return { version: 1, lines: parsed.lines };
  } catch {
    return { version: 1, lines: {} };
  }
}

export function writeManifest(scenarioDir: string, manifest: AudioManifest): void {
  const file = join(scenarioDir, MANIFEST_FILE);
  mkdirSync(dirname(file), { recursive: true });
  const sorted: AudioManifest = { version: 1, lines: Object.fromEntries(Object.entries(manifest.lines).sort(([a], [b]) => a.localeCompare(b))) };
  writeFileSync(file, JSON.stringify(sorted, null, 2) + '\n');
}
