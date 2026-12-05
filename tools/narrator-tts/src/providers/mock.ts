import { settingsSignature, type Provider } from './types.js';

/** Writes silent WAV files sized by text length. For tests and for trying the pipeline without a key. */
export const mock: Provider = {
  id: 'mock',
  format: 'wav',
  check() {
    // Nothing to check.
  },
  signature(config) {
    return `${config.model ?? 'mock'}|${config.voice ?? 'silence'}|${settingsSignature(config)}`;
  },
  synthesize(text) {
    return Promise.resolve({ data: silentWav(Math.max(0.2, text.length * 0.06)), format: 'wav' as const });
  },
};

/** A valid 16 kHz mono 16-bit PCM WAV of silence. */
export function silentWav(seconds: number): Uint8Array {
  const rate = 16000;
  const samples = Math.round(seconds * rate);
  const dataSize = samples * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);
  return new Uint8Array(buf);
}
