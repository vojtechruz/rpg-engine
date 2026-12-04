import { z } from 'zod';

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
