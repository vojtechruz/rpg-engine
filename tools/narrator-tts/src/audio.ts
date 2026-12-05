import { spawnSync } from 'node:child_process';
import type { SynthResult } from './providers/types.js';

let ffmpegChecked: boolean | undefined;

/** Whether `ffmpeg` is on PATH (or named by `FFMPEG`). */
export function hasFfmpeg(): boolean {
  if (ffmpegChecked === undefined) {
    const r = spawnSync(ffmpegBin(), ['-version'], { encoding: 'utf8' });
    ffmpegChecked = r.status === 0;
  }
  return ffmpegChecked;
}

function ffmpegBin(): string {
  return process.env['FFMPEG'] ?? 'ffmpeg';
}

export interface FinishOptions {
  /** Loudness-normalise and re-encode; needs ffmpeg. */
  normalize: boolean;
  bitrate?: string;
}

/** The file extension the pipeline ends with for a provider's format. */
export function outputExtension(format: SynthResult['format']): 'mp3' | 'wav' {
  if (format === 'mp3') return 'mp3';
  return hasFfmpeg() ? 'mp3' : 'wav';
}

/**
 * Turns a provider's output into the file to ship: MP3 at a steady loudness
 * when ffmpeg is available (WAV from local engines is converted), otherwise the
 * bytes as they came.
 */
export function finish(result: SynthResult, opts: FinishOptions): { data: Uint8Array; ext: 'mp3' | 'wav' } {
  const needsConversion = result.format === 'wav';
  if ((!needsConversion && !opts.normalize) || !hasFfmpeg()) return { data: result.data, ext: result.format };
  const args = ['-hide_banner', '-loglevel', 'error', '-f', result.format, '-i', 'pipe:0'];
  if (opts.normalize) args.push('-af', 'loudnorm=I=-18:TP=-1.5:LRA=11');
  args.push('-ac', '1', '-codec:a', 'libmp3lame', '-b:a', opts.bitrate ?? '96k', '-f', 'mp3', 'pipe:1');
  const r = spawnSync(ffmpegBin(), args, { input: result.data, maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.stderr.toString().trim().slice(-400)}`);
  return { data: new Uint8Array(r.stdout), ext: 'mp3' };
}
