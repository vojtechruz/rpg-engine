import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { env, num, settingsSignature, str, type Provider, type VoiceConfig } from './types.js';

const DEFAULT_VOICES: Record<string, string> = { 'cs-CZ': 'cs_CZ-jirka-medium', 'en-US': 'en_US-lessac-medium', 'sk-SK': 'sk_SK-lili-medium' };

function python(): string {
  return env('PIPER_PYTHON') ?? 'python';
}

function voiceFor(config: VoiceConfig, locale: string): string | undefined {
  return str(config.voice) ?? DEFAULT_VOICES[locale];
}

/**
 * Piper, run locally through its Python module (`pip install piper-tts`, then
 * `python -m piper_tts.download_voices cs_CZ-jirka-medium`). Keyless and
 * deterministic; the baseline that can regenerate everything offline.
 */
export const piper: Provider = {
  id: 'piper',
  format: 'wav',
  check(config, locale) {
    if (!voiceFor(config, locale)) throw new Error(`piper has no default voice for ${locale}: set narrator.tts.piper.voice or pass --voice`);
    const probe = spawnSync(python(), ['-c', 'import piper_tts'], { encoding: 'utf8' });
    if (probe.status !== 0) throw new Error(`piper: "${python()} -m piper_tts" is not available (pip install piper-tts; set PIPER_PYTHON to pick the interpreter)`);
  },
  signature(config, locale) {
    return `${voiceFor(config, locale)}|${settingsSignature(config)}`;
  },
  synthesize(text, locale, config) {
    const dir = mkdtempSync(join(tmpdir(), 'narrator-tts-'));
    try {
      const out = join(dir, 'line.wav');
      const args = ['-m', 'piper_tts', '-m', voiceFor(config, locale) ?? '', '--length-scale', String(num(config['lengthScale'], 1.15)), '-f', out, '--', text];
      const r = spawnSync(python(), args, { encoding: 'utf8' });
      if (r.status !== 0) throw new Error(`piper failed: ${(r.stderr || r.stdout).trim().slice(-400)}`);
      return Promise.resolve({ data: new Uint8Array(readFileSync(out)), format: 'wav' as const });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },
};
