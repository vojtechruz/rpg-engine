import type { Scenario, Universe } from '@rpg-engine/content-schema';

const MEDIA = /\.(webp|png|jpe?g|svg|mp3|ogg|m4a)$/i;
/** A recording's language is the folder it lies in: `audio/cs/...`. */
const SPOKEN = /(?:^|\/)audio\/([a-z]{2})\//;
/** Keys under which a place names another entity of the scenario. */
const REFS = { dialogue: 'dialogues', trade: 'merchants', merchant: 'merchants', combat: 'combats' } as const;

/**
 * Every picture and sound some piece of content names, as the paths it wrote. It reads the
 * content as plain data, not by its schema, so a new field with an image is found without a
 * change here. Of recordings only those in the given language: the others never play.
 */
export function mediaIn(value: unknown, lang: string, out = new Set<string>()): Set<string> {
  if (typeof value === 'string') {
    if (MEDIA.test(value) && (SPOKEN.exec(value)?.[1] ?? lang) === lang) out.add(value);
  } else if (Array.isArray(value)) {
    for (const v of value) mediaIn(v, lang, out);
  } else if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value);
    // One file per language (`{ cs: a.mp3, en: b.mp3 }`): only the language played.
    const perLanguage = entries.length > 0 && entries.every(([k, v]) => /^[a-z]{2}$/.test(k) && typeof v === 'string' && MEDIA.test(v));
    if (perLanguage) mediaIn((value as Record<string, unknown>)[lang], lang, out);
    else for (const [, v] of entries) mediaIn(v, lang, out);
  }
  return out;
}

/** The ids found under a key anywhere in a piece of content. */
function idsUnder(value: unknown, key: string, out = new Set<string>()): Set<string> {
  if (Array.isArray(value)) for (const v of value) idsUnder(v, key, out);
  else if (value !== null && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (k === key && typeof v === 'string') out.add(v);
      else idsUnder(v, key, out);
    }
  }
  return out;
}

export interface Needs {
  /** Without these the first screen of a game is not itself: the place's painting and the acts' opening lines. */
  first: string[];
  /** What the place the party stands in can show or play: its clues, the people and fights met there. */
  here: string[];
  /** The same for the places one step away, without the people and fights. */
  near: string[];
}

/**
 * What a place needs, as plain addresses under `content/`, nearest first (design bible 10
 * "Loading and cache"). A scenario's paths are relative to its folder, an enemy's to the universe's.
 */
export function needsOf(scenario: Scenario, universe: Universe, scenarioDir: string, universeDir: string, locationId: string, lang: string): Needs {
  const inScenario = (paths: Iterable<string>) => [...paths].map((p) => `content/${scenarioDir}/${p}`);
  const inUniverse = (paths: Iterable<string>) => [...paths].map((p) => `content/${universeDir}/${p}`);
  const place = scenario.locations.find((l) => l.id === locationId);
  if (!place) return { first: [], here: [], near: [] };

  const first = inScenario([...(place.image ? [place.image] : []), ...mediaIn(scenario.acts, lang)]);

  const here = mediaIn(place, lang);
  const met: unknown[] = [place];
  // A conversation may lead to a merchant and a clue to a fight: follow the names two steps.
  for (let step = 0; step < 2; step++) {
    for (const [key, list] of Object.entries(REFS) as [keyof typeof REFS, (typeof REFS)[keyof typeof REFS]][]) {
      for (const id of idsUnder(met, key)) {
        const entity = (scenario[list] as { id: string }[]).find((e) => e.id === id);
        if (entity && !met.includes(entity)) {
          met.push(entity);
          mediaIn(entity, lang, here);
        }
      }
    }
  }
  const enemies = [...idsUnder(met, 'enemy')].map((id) => universe.enemies.find((e) => e.id === id)).filter((e) => e !== undefined);

  const near = new Set<string>();
  for (const exit of place.exits ?? []) mediaIn(scenario.locations.find((l) => l.id === exit.to), lang, near);

  const seen = new Set(first);
  const fresh = (urls: string[]) => urls.filter((u) => !seen.has(u) && (seen.add(u), true));
  return { first, here: fresh([...inScenario(here), ...inUniverse(mediaIn(enemies, lang))]), near: fresh(inScenario(near)) };
}
