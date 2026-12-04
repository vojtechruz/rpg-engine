import { z } from 'zod';

/** BCP-47-ish language code: `cs`, `en`, `en-GB`. */
export const LanguageCode = z.string().regex(/^[a-z]{2}(-[A-Z]{2})?$/);
export type LanguageCode = z.infer<typeof LanguageCode>;

/**
 * A text shown to the player. Either a plain string in the universe's default
 * language, or a map of language code to text.
 */
export const LocalizedText = z.union([z.string().min(1), z.record(LanguageCode, z.string().min(1))], {
  error: 'expected a text, or a map of language code (cs, en) to text',
});
export type LocalizedText = z.infer<typeof LocalizedText>;

/** Picks the text for `lang`, falling back to `fallback`, then to any available language. */
export function resolveText(text: LocalizedText, lang: string, fallback: string): string {
  if (typeof text === 'string') return text;
  return text[lang] ?? text[fallback] ?? Object.values(text)[0] ?? '';
}
