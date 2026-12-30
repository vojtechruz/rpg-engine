import { resolveText, type Area, type Clue, type Effect, type Enemy, type LocalizedText, type RemainsClue } from '@rpg-engine/content-schema';
import type { EngineContext } from './context.js';
import type { GameState, RemainsState } from './state.js';

/*
 * What a fallen enemy leaves in the room (06 "Remains"): an area of the location the party can
 * step up to, with clues of its own. Nothing here is written by the scenario's locations: the
 * area and its clues are built from the state (which remains lie where) and from content (what
 * the enemy kind leaves, what the fight adds to it), under ids that begin with the remains' id.
 */

/** Whose folder a clue's or an area's images are relative to. */
export type AssetSource = 'scenario' | 'universe';

export interface RemainsArea {
  area: Area;
  remains: RemainsState;
  enemy: Enemy;
}

export interface FoundClue {
  clue: Clue;
  locationId: string;
  source: AssetSource;
}

const SEARCH: LocalizedText = { cs: 'Prohledat', en: 'Search' };
const FOUND: Record<string, string> = { cs: 'Našli jste: ', en: 'You find: ' };
const EMPTY: LocalizedText = { cs: 'Nic, co by stálo za to vzít.', en: 'Nothing worth taking.' };

/** What follows the name of one who lies there alive: "Cultist · unconscious". */
const ALIVE: Record<NonNullable<RemainsState['alive']>, Record<string, string>> = {
  out: { cs: 'v bezvědomí', en: 'unconscious' },
  left: { cs: 'v bezvědomí', en: 'unconscious' },
  bound: { cs: 'v poutech', en: 'bound' },
};
const SEEN: Record<NonNullable<RemainsState['alive']>, LocalizedText> = {
  out: { cs: 'Leží bez hnutí, ale dýchá.', en: 'Lying still, but breathing.' },
  left: { cs: 'Leží bez hnutí, ale dýchá. Nechali jste ho být; až se probere, zmizí.', en: 'Lying still, but breathing. You have left him be; when he comes round, he will be gone.' },
  bound: { cs: 'Leží svázaný, zápěstí za zády. Pomalu přichází k sobě.', en: 'He lies bound, wrists behind his back. He is slowly coming round.' },
};
const FATE: LocalizedText = { cs: 'Co s ním', en: 'What to do with him' };
const ASK: LocalizedText = { cs: 'Vyslechnout', en: 'Question him' };

/** The name of one who lies there alive, with what state he is in. */
function aliveLabel(ctx: EngineContext, enemy: Enemy, alive: NonNullable<RemainsState['alive']>): LocalizedText {
  const text: Record<string, string> = {};
  for (const lang of ctx.universe.languages) text[lang] = `${resolveText(enemy.name, lang, 'en')} · ${ALIVE[alive][lang] ?? ALIVE[alive]['en']}`;
  return text;
}

/** What waking costs one knocked out with the flat: a quarter of that harm, rounded up. */
export function wakeCost(shadow: number): number {
  return Math.ceil(shadow / 4);
}

/**
 * "What to do with him": the one clue on an enemy knocked out and not yet decided on. Bound he
 * stays as a captive, finished he is a body, left he comes round and is gone once the party
 * leaves. Waking, bound or left, costs him a quarter of the harm the flat did; the text says
 * when that is more than he has.
 */
function fateClue(ctx: EngineContext, r: RemainsState): Clue {
  const cost = wakeCost(r.shadow ?? 0);
  const dies = (r.health ?? 1) - cost <= 0;
  const DONE: Record<NonNullable<RemainsState['fate']>, LocalizedText> = {
    bind: { cs: 'Svázali jste ho.', en: 'You bound him.' },
    kill: { cs: 'Dorazili jste ho.', en: 'You finished him.' },
    leave: { cs: 'Nechali jste ho ležet.', en: 'You left him lying.' },
    died: { cs: 'Neprobral se.', en: 'He did not come round.' },
  };
  const text: LocalizedText = r.fate
    ? DONE[r.fate]
    : dies
    ? { cs: 'Dýchá, ale mělce. Rány naplocho byly tvrdé: probuzení už nejspíš nepřežije.', en: 'He breathes, but shallowly. The blows with the flat were hard: he will most likely not live through waking.' }
    : { cs: 'Dýchá. Za chvíli se probere s rozbitou hlavou, ale živý.', en: 'He breathes. In a while he will come round with a sore head, but alive.' };
  const option = (id: 'bind' | 'kill' | 'leave', label: LocalizedText, hint: LocalizedText, said: LocalizedText, costMinutes: number) => ({
    id,
    label,
    hint,
    costMinutes,
    text: said,
    effects: [{ type: 'enemyFate' as const, remains: r.id, fate: id }],
  });
  void ctx;
  return {
    id: `${r.id}-fate`,
    label: FATE,
    position: { x: 0.5, y: 0.45 },
    imageWhen: 'open',
    area: r.id,
    blocksProgress: false,
    repeatable: false,
    costMinutes: 0,
    interaction: {
      type: 'choice',
      text,
      options: [
        option('bind', { cs: 'Svázat', en: 'Bind him' }, { cs: 'zůstane tu jako zajatec', en: 'he stays here as a captive' }, { cs: 'Svážete mu ruce za zády a vezmete mu, čím by si mohl pomoci.', en: 'You tie his hands behind his back and take whatever might help him.' }, 2),
        option('kill', { cs: 'Dorazit', en: 'Finish him' }, { cs: 'zůstane tu tělo', en: 'a body stays here' }, { cs: 'Jedna rána. Nebránil se.', en: 'One blow. He did not resist.' }, 0),
        option('leave', { cs: 'Nechat ležet', en: 'Leave him' }, { cs: 'vezmete mu, co má, a až odejdete, zmizí', en: 'you take what he has, and once you leave he is gone' }, { cs: 'Vezmete mu, co měl u sebe, a necháte ho ležet.', en: 'You take what he had on him and leave him lying.' }, 1),
      ],
    },
  };
}

/** The id the remains of an enemy kind get after a fight; a repeat of the fight gets a number. */
export function remainsId(state: GameState, combatId: string, enemyId: string): string {
  const base = `fallen-${combatId}-${enemyId}`;
  const taken = new Set((state.remains ?? []).map((r) => r.id));
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
}

/** Where the next remains lie on the room's painting when the fight does not say: along the floor. */
export function remainsSpot(state: GameState, locationId: string): { x: number; y: number } {
  const n = (state.remains ?? []).filter((r) => r.location === locationId).length;
  // A lying figure is about a quarter of the painting wide: three fit side by side, the next lie a row behind.
  const spots = [
    { x: 0.5, y: 0.84 },
    { x: 0.2, y: 0.84 },
    { x: 0.8, y: 0.84 },
    { x: 0.35, y: 0.72 },
    { x: 0.65, y: 0.72 },
    { x: 0.08, y: 0.72 },
    { x: 0.92, y: 0.72 },
  ];
  return spots[n % spots.length]!;
}

function fromRemains(r: RemainsState, c: RemainsClue, image?: string): Clue {
  return { ...c, ...(image !== undefined ? { image } : {}), id: `${r.id}-${c.id}`, area: r.id, blocksProgress: false, repeatable: false };
}

/** The kind's close views on the floor of the room the fight was in, when the fight names one. */
function groundOf(ctx: EngineContext, r: RemainsState, enemy: Enemy): NonNullable<Enemy['remains']>['grounds'][string] | undefined {
  const key = ctx.combats.get(r.combat)?.enemies.find((g) => g.enemy === r.enemy)?.remains?.ground;
  return key !== undefined ? enemy.remains?.grounds[key] : undefined;
}

/** The figure lying on the room's painting: a bound captive's own where the kind has one, else the body's. */
export function remainsFigure(r: RemainsState, enemy: Enemy): string | undefined {
  return (r.alive === 'bound' ? enemy.remains?.bound?.image : undefined) ?? enemy.remains?.image;
}

/** The close view: the room's floor where the fight names it, a bound captive's own where there is one. */
export function remainsCloseup(ctx: EngineContext, r: RemainsState, enemy: Enemy): string | undefined {
  const ground = groundOf(ctx, r, enemy);
  const bound = r.alive === 'bound' ? (ground?.boundCloseup ?? enemy.remains?.bound?.closeup) : undefined;
  return bound ?? ground?.closeup ?? enemy.remains?.closeup;
}

/** "Search": the clue every remains has, which hands over what the fallen carried. */
function searchClue(ctx: EngineContext, r: RemainsState, enemy: Enemy): Clue {
  const text: Record<string, string> = {};
  for (const lang of ctx.universe.languages) {
    const names = r.loot.map((l) => {
      const name = ctx.items.get(l.item)?.name;
      return (name !== undefined ? resolveText(name, lang, 'en') : l.item) + (l.quantity > 1 ? ` ×${l.quantity}` : '');
    });
    text[lang] = names.length > 0 ? `${FOUND[lang] ?? FOUND['en']}${names.join(', ')}.` : resolveText(EMPTY, lang, 'en');
  }
  const effects: Effect[] = r.loot.map((l) => ({ type: 'addItem', item: l.item, quantity: l.quantity, who: 'actor' }));
  const search = enemy.remains?.search;
  return {
    id: `${r.id}-search`,
    label: search?.label ?? SEARCH,
    position: search?.position ?? { x: 0.5, y: 0.6 },
    imageWhen: 'open',
    area: r.id,
    blocksProgress: false,
    repeatable: false,
    costMinutes: search?.costMinutes ?? 2,
    interaction: { type: 'describe', text, effects },
  };
}

/** The remains lying in a location, each as an area to step up to. */
export function remainsAreas(ctx: EngineContext, state: GameState, locationId: string): RemainsArea[] {
  const out: RemainsArea[] = [];
  for (const r of state.remains ?? []) {
    if (r.location !== locationId) continue;
    const enemy = ctx.enemies.get(r.enemy);
    const def = enemy?.remains;
    if (!enemy || !def) continue;
    const description = r.alive ? SEEN[r.alive] : def.description;
    const closeup = remainsCloseup(ctx, r, enemy);
    const area: Area = { id: r.id, label: r.alive ? aliveLabel(ctx, enemy, r.alive) : def.label, position: r.position, ...(closeup !== undefined ? { image: closeup } : {}), ...(description !== undefined ? { description } : {}) };
    out.push({ area, remains: r, enemy });
  }
  return out;
}

/** The clues on the remains lying in a location: the kind's own, the fight's, and "search" where the kind has loot. */
export function remainsClues(ctx: EngineContext, state: GameState, locationId: string): FoundClue[] {
  const out: FoundClue[] = [];
  for (const { remains: r, enemy } of remainsAreas(ctx, state, locationId)) {
    // One knocked out carries only the question what to do with him; one left to lie has been gone through already.
    // What was decided stays on him as a mark already looked at.
    if (r.alive === 'out' || r.fate) out.push({ clue: fateClue(ctx, r), locationId, source: 'universe' });
    if (r.alive === 'out' || r.alive === 'left') continue;
    const ground = groundOf(ctx, r, enemy);
    for (const c of enemy.remains?.clues ?? []) out.push({ clue: fromRemains(r, c, ground?.clues[c.id]), locationId, source: 'universe' });
    const group = ctx.combats.get(r.combat)?.enemies.find((g) => g.enemy === r.enemy);
    // A bound captive of a fight that wrote what he can be asked answers in that dialogue.
    if (r.alive === 'bound' && group?.remains?.interrogation !== undefined) {
      out.push({
        clue: { id: `${r.id}-ask`, label: ASK, position: { x: 0.5, y: 0.25 }, imageWhen: 'open', area: r.id, blocksProgress: false, repeatable: false, costMinutes: 0, interaction: { type: 'dialogue', dialogue: group.remains.interrogation } },
        locationId,
        source: 'universe',
      });
    }
    // What only this fight's fallen carry (a letter in this one's pocket) lies on the first of them.
    if (!r.another) for (const c of group?.remains?.clues ?? []) out.push({ clue: fromRemains(r, c), locationId, source: 'scenario' });
    // A kind that carries nothing (a beast) has nothing to search; one that might, always can be.
    if (enemy.loot.length > 0) out.push({ clue: searchClue(ctx, r, enemy), locationId, source: 'universe' });
  }
  return out;
}

/** A clue by id: one the scenario wrote into a location, or one on remains. */
export function findClue(ctx: EngineContext, state: GameState, clueId: string): FoundClue | undefined {
  const written = ctx.clues.get(clueId);
  if (written) return { ...written, source: 'scenario' };
  const r = (state.remains ?? []).find((x) => clueId.startsWith(`${x.id}-`));
  return r ? remainsClues(ctx, state, r.location).find((c) => c.clue.id === clueId) : undefined;
}

/** Every clue of a location as the state has it: the written ones, then those on remains. */
export function cluesAt(ctx: EngineContext, state: GameState, locationId: string): FoundClue[] {
  const written = ctx.locations.get(locationId)?.clues ?? [];
  return [...written.map((clue) => ({ clue, locationId, source: 'scenario' as const })), ...remainsClues(ctx, state, locationId)];
}

/**
 * Decides what becomes of an enemy knocked out and lying in the room. Waking, bound or left,
 * costs him a quarter of the harm the flat did, and one with less health than that dies of it
 * and is a body after all. Left, what he carried goes to whoever decides.
 */
export function decideFate(ctx: EngineContext, state: GameState, remainsId: string, fate: 'bind' | 'kill' | 'leave', take: (item: string, quantity: number) => void): 'bound' | 'left' | 'dead' | 'died' | undefined {
  const r = (state.remains ?? []).find((x) => x.id === remainsId);
  if (!r || r.alive !== 'out') return undefined;
  void ctx;
  const body = () => {
    delete r.alive;
    delete r.health;
    delete r.shadow;
  };
  if (fate === 'kill') {
    body();
    r.fate = 'kill';
    return 'dead';
  }
  if ((r.health ?? 1) - wakeCost(r.shadow ?? 0) <= 0) {
    body();
    r.fate = 'died';
    return 'died';
  }
  r.fate = fate;
  delete r.health;
  delete r.shadow;
  if (fate === 'bind') {
    r.alive = 'bound';
    return 'bound';
  }
  r.alive = 'left';
  for (const l of r.loot) take(l.item, l.quantity);
  r.loot = [];
  return 'left';
}

/** Those knocked out and left to lie, or never decided on, come round and are gone once the party leaves the room. */
export function wakeAndLeave(state: GameState, locationId: string): void {
  if (state.remains) state.remains = state.remains.filter((r) => r.location !== locationId || (r.alive !== 'out' && r.alive !== 'left'));
}
