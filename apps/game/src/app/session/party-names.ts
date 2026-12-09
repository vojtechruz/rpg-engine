import type { Universe } from '@rpg-engine/content-schema';

/** The universe's name lists (`settings.creation.names`). */
export type NameLists = NonNullable<Universe['settings']['creation']['names']>;

/** The first names a portrait may draw from: its own group, or every group when it has none. */
export function givenNames(names: NameLists, portrait: string | undefined): readonly string[] {
  const group = portrait !== undefined ? names.portraits[portrait] : undefined;
  return group !== undefined ? (names.given[group] ?? []) : Object.values(names.given).flat();
}

/**
 * A name from the lists that fits the portrait: a first name and, where the universe has
 * surnames, one of those. Names already in the party are avoided while another is left.
 * Nothing when the lists are empty.
 */
export function randomName(names: NameLists, portrait: string | undefined, taken: readonly string[] = [], random: () => number = Math.random): string | undefined {
  const given = givenNames(names, portrait);
  if (given.length === 0) return undefined;
  const all = given.flatMap((g) => (names.family.length ? names.family.map((f) => `${g} ${f}`) : [g]));
  const free = all.filter((n) => !taken.includes(n));
  const pool = free.length ? free : all;
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
}

/**
 * Whether a name came from the lists but belongs to another group than the portrait's: such a
 * name follows a change of portrait, a typed one never does.
 */
export function misfits(names: NameLists, name: string, portrait: string | undefined): boolean {
  const [first = '', ...rest] = name.split(' ');
  const listed = Object.values(names.given).some((g) => g.includes(first)) && (rest.length === 0 || names.family.includes(rest.join(' ')));
  return listed && !givenNames(names, portrait).includes(first);
}
