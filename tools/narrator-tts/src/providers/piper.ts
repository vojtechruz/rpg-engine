import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { env, num, settingsSignature, str, type Provider, type VoiceConfig } from './types.js';

const DEFAULT_VOICES: Record<string, string> = { 'cs-CZ': 'cs_CZ-jirka-medium', 'en-US': 'en_US-lessac-medium', 'sk-SK': 'sk_SK-lili-medium' };

/** `tools/narrator-tts/.piper`, where `npm run piper:voices` downloads models. */
const DEFAULT_DATA_DIR = fileURLToPath(new URL('../../.piper', import.meta.url));

function python(): string {
  return env('PIPER_PYTHON') ?? fileURLToPath(new URL(process.platform === 'win32' ? '../../.venv/Scripts/python.exe' : '../../.venv/bin/python', import.meta.url));
}

function dataDir(): string {
  return env('PIPER_DATA_DIR') ?? DEFAULT_DATA_DIR;
}

/**
 * Piper voices are named `<lang>_<REGION>-<name>-<quality>`, so a configured
 * voice only applies to its own locale; other languages fall back to the
 * built-in default for that locale.
 */
function voiceFor(config: VoiceConfig, locale: string): string | undefined {
  const configured = str(config.voice);
  if (configured && configured.startsWith(`${locale.replace('-', '_')}-`)) return configured;
  return DEFAULT_VOICES[locale];
}

/**
 * Piper, run locally through its Python module. Setup:
 * `npm run piper:install` creates `.venv` with `piper-tts`, and
 * `npm run piper:voices -- cs_CZ-jirka-medium` downloads a voice into
 * `.piper`. `PIPER_PYTHON` and `PIPER_DATA_DIR` override both locations.
 * Keyless and deterministic; the baseline that can regenerate everything
 * offline.
 */
export const piper: Provider = {
  id: 'piper',
  format: 'wav',
  check(config, locale) {
    const voice = voiceFor(config, locale);
    if (!voice) throw new Error(`piper has no default voice for ${locale}: set narrator.tts.piper.voice or pass --voice`);
    const probe = spawnSync(python(), ['-c', 'import piper'], { encoding: 'utf8' });
    if (probe.status !== 0) throw new Error(`piper: "${python()} -m piper" is not available (npm run piper:install, or set PIPER_PYTHON to an interpreter with piper-tts)`);
    if (!existsSync(join(dataDir(), `${voice}.onnx`))) throw new Error(`piper: voice ${voice} is not in ${dataDir()} (npm run piper:voices -- ${voice}, or set PIPER_DATA_DIR)`);
  },
  signature(config, locale) {
    return `${voiceFor(config, locale)}|${settingsSignature(config)}`;
  },
  synthesize(text, locale, config) {
    const dir = mkdtempSync(join(tmpdir(), 'narrator-tts-'));
    try {
      const out = join(dir, 'line.wav');
      const args = [
        '-m', 'piper',
        '-m', voiceFor(config, locale) ?? '',
        '--data-dir', dataDir(),
        '--length-scale', String(num(config['lengthScale'], 1.15)),
        '--sentence-silence', String(num(config['sentenceSilence'], 0.35)),
        '-f', out,
        '--', text,
      ];
      const r = spawnSync(python(), args, { encoding: 'utf8' });
      if (r.status !== 0) throw new Error(`piper failed: ${(r.stderr || r.stdout).trim().slice(-400)}`);
      return Promise.resolve({ data: new Uint8Array(readFileSync(out)), format: 'wav' as const });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },
};
