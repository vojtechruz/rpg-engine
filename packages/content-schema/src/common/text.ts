import * as z from 'zod';

/** BCP-47-ish language code: `cs`, `en`, `en-GB`. */
export const LanguageCode = z.string().regex(/^[a-z]{2}(-[A-Z]{2})?$/);
export type LanguageCode = z.infer<typeof LanguageCode>;

/**
 * A text shown to the player. Either a plain string in the universe's default
 * language, or a map of language code to text.
 *
 * A text that is also spoken may carry audio tags: lowercase English words in
 * square brackets, placed where the delivery changes (`[nervous] Nic jsem
 * neviděl. [gasps] Běžte.`). They direct the voice and are never shown:
 * `resolveText` removes them, `resolveSpokenText` keeps them.
 */
export const LocalizedText = z.union([z.string().min(1), z.record(LanguageCode, z.string().min(1))], {
  error: 'expected a text, or a map of language code (cs, en) to text',
});
export type LocalizedText = z.infer<typeof LocalizedText>;

/** An audio tag: lowercase English words separated by single spaces, e.g. `sarcastic`, `laughs softly`. */
const TAG_BODY = /^[a-z]+(?: [a-z]+)*$/;
const BRACKETS = /\[([^[\]\n]*)\]/g;

/** Words that describe what the speaker does, not how the line sounds; voice models do not perform them. */
const STAGE_DIRECTIONS = new Set(['grinning', 'smiling', 'pacing', 'standing', 'sitting', 'nodding', 'music', 'walking', 'pointing', 'frowning']);

export interface BracketGroup {
  /** The text between the brackets. */
  body: string;
  /** Whether it has the shape of an audio tag; anything else is shown and read as written. */
  tag: boolean;
  /** Whether it is a stage direction a voice model will not perform. */
  stageDirection: boolean;
}

/** Every square-bracket group in a text, for the content linter. */
export function bracketGroups(text: string): BracketGroup[] {
  return [...text.matchAll(BRACKETS)].map((m) => {
    const body = m[1] ?? '';
    return { body, tag: TAG_BODY.test(body), stageDirection: STAGE_DIRECTIONS.has(body) };
  });
}

/** Whether a text consists of audio tags only (a voice's `direction`). */
export function isTagsOnly(text: string): boolean {
  return bracketGroups(text).every((g) => g.tag) && text.replace(BRACKETS, '').trim() === '';
}

/** Removes audio tags from a text, tidying the spaces they leave behind. Other bracketed text stays. */
export function stripTags(text: string): string {
  if (!text.includes('[')) return text;
  return text
    .replace(BRACKETS, (whole, body: string) => (TAG_BODY.test(body) ? '' : whole))
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+([.,;:!?…])/g, '$1')
    .replace(/[ \t]+$/gm, '')
    .replace(/^[ \t]+/gm, '')
    .trim();
}

/** Picks the text as written, audio tags included, for `lang`, falling back to `fallback`, then to any available language. */
export function resolveSpokenText(text: LocalizedText, lang: string, fallback: string): string {
  if (typeof text === 'string') return text;
  return text[lang] ?? text[fallback] ?? Object.values(text)[0] ?? '';
}

/** Picks the text to show for `lang`, falling back to `fallback`, then to any available language. Audio tags are removed. */
export function resolveText(text: LocalizedText, lang: string, fallback: string): string {
  return stripTags(resolveSpokenText(text, lang, fallback));
}
