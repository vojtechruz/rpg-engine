import * as z from 'zod';
import { LanguageCode } from './text.js';

/** Stable identifier for any content entity: lower-case, digits and dashes. */
export const Id = z
  .string()
  .regex(/^[a-z][a-z0-9-]*$/, 'id must be lower-case letters, digits and dashes, starting with a letter');
export type Id = z.infer<typeof Id>;

/** Identifier of a script registered by the universe package, e.g. `lantern.on-use`. */
export const ScriptId = z
  .string()
  .regex(/^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)+$/, 'script id must be dot-separated segments, e.g. lantern.on-use');
export type ScriptId = z.infer<typeof ScriptId>;

/** Relative path to an asset file inside the content package (image, audio). */
export const AssetPath = z.string().regex(/^[^/\\][^\\]*$/, 'asset path must be relative, with forward slashes');
export type AssetPath = z.infer<typeof AssetPath>;

/**
 * An asset that exists per language, such as a narrator recording: one path
 * (the universe's default language), or a map of language code to path.
 */
export const LocalizedAsset = z.union([AssetPath, z.record(LanguageCode, AssetPath)], {
  error: 'expected an asset path, or a map of language code (cs, en) to path',
});
export type LocalizedAsset = z.infer<typeof LocalizedAsset>;

/**
 * The asset for `lang`, or undefined when there is none in that language. A
 * plain path counts for every language, since content may ship one recording.
 */
export function resolveAsset(asset: LocalizedAsset | undefined, lang: string): string | undefined {
  if (asset === undefined || typeof asset === 'string') return asset;
  return asset[lang];
}

/** Whole minutes of in-game time. */
export const Minutes = z.number().int().min(0);
export type Minutes = z.infer<typeof Minutes>;

/** Signed integer used by modifiers and deltas. */
export const Delta = z.number().int();
export type Delta = z.infer<typeof Delta>;

/** Percent-like value 0..100 used by attributes and skills. */
export const Percent = z.number().int().min(0).max(100);
export type Percent = z.infer<typeof Percent>;

/** Free-form JSON arguments passed to a script. */
export const ScriptArgs = z.record(z.string(), z.union([z.string(), z.number(), z.boolean()]));
export type ScriptArgs = z.infer<typeof ScriptArgs>;
