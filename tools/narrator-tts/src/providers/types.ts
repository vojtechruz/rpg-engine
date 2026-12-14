/** Voice settings from the universe's `narrator.tts.<provider>` block, possibly overridden on the command line. */
export interface VoiceConfig {
  voice?: string;
  model?: string;
  /** Audio tags put before every line of this voice (`[dramatically] [deep voice]`); used only by models that perform tags. */
  direction?: string;
  [key: string]: unknown;
}

export interface SynthResult {
  data: Uint8Array;
  format: 'mp3' | 'wav';
}

export interface Provider {
  readonly id: string;
  /** What `synthesize` returns; decides the file extension before anything is generated. */
  readonly format: 'mp3' | 'wav';
  /** Throws with a helpful message when a key or a tool is missing. */
  check(config: VoiceConfig, locale: string): void;
  /** A stable description of the voice and its settings; part of each line's cache hash. */
  signature(config: VoiceConfig, locale: string): string;
  /**
   * Whether the configured model performs audio tags (`[nervous]`, `[laughs]`) written in the text.
   * When it does not (or this is absent) the generator removes the tags before the text is sent.
   */
  tags?(config: VoiceConfig): boolean;
  synthesize(text: string, locale: string, config: VoiceConfig): Promise<SynthResult>;
}

/** BCP-47 locale for a content language code. */
export function localeFor(lang: string): string {
  const table: Record<string, string> = {
    cs: 'cs-CZ', sk: 'sk-SK', en: 'en-US', de: 'de-DE', pl: 'pl-PL', fr: 'fr-FR', es: 'es-ES', it: 'it-IT', pt: 'pt-PT', nl: 'nl-NL',
  };
  return lang.includes('-') ? lang : (table[lang] ?? lang);
}

export function num(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function str(value: unknown): string | undefined {
  return typeof value === 'string' && value !== '' ? value : undefined;
}

export function env(name: string): string | undefined {
  const v = process.env[name];
  return v !== undefined && v !== '' ? v : undefined;
}

/**
 * Settings worth hashing, in key order: everything except the voice and model, which are hashed
 * separately, and `direction`, which is part of the text a line is generated from.
 */
export function settingsSignature(config: VoiceConfig): string {
  const rest = Object.entries(config)
    .filter(([k]) => k !== 'voice' && k !== 'model' && k !== 'direction')
    .sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify(rest);
}

export async function fetchBytes(url: string, init: RequestInit, label: string): Promise<Uint8Array> {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`${label}: HTTP ${res.status} ${res.statusText}: ${(await res.text()).slice(0, 300)}`);
  return new Uint8Array(await res.arrayBuffer());
}
