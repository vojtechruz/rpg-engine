import type { Enemy, Item, LocalizedText, Modifier, SoundGroup } from '@rpg-engine/content-schema';
import { effectiveSkill } from './character.js';
import { degreeOf, isSuccess, performCheck, previewCheck, rollD100, type CheckPreview } from './check.js';
import { evaluate, findCharacter } from './condition.js';
import type { EngineContext } from './context.js';
import {
  EngineError,
  addCondition,
  addItem,
  advanceTime,
  applyEffects,
  changeResource,
  leader,
  log,
  removeCondition,
  removeItem,
  setClueState,
  extendClueRecord,
} from './effects.js';
import { rollDie } from './rng.js';
import { reload, reloadAll, takeRound, weaponAmmo, type WeaponAmmo } from './ammo.js';
import type { ActionResult } from './actions.js';
import { remainsId, remainsSpot } from './remains.js';
import type { CharacterState, CheckBreakdownLine, CombatState, EnemyState, GameState, RemainsState } from './state.js';

/*
 * Turn-based combat without positions. Everybody rolls initiative once when the fight starts and
 * the order holds to its end. The player controls every party member; an enemy's turn is an action
 * of its own (`combatEnemyTurn`), so whoever shows the fight can stop on it. Every action here ends
 * the turn of whoever acted.
 */

function requireCombat(state: GameState): CombatState {
  if (state.ending !== undefined) throw new EngineError('ended', 'the scenario has ended');
  const combat = state.combat;
  if (!combat || state.pending?.type !== 'combat') throw new EngineError('no-combat', 'no combat is running');
  return combat;
}

/** The party member whose turn it is. */
export function actingCharacter(state: GameState): CharacterState | undefined {
  const combat = state.combat;
  if (!combat) return undefined;
  const id = combat.order[combat.turn];
  return id === undefined ? undefined : state.party.find((c) => c.id === id && !c.down);
}

function requireActor(state: GameState, combat: CombatState): CharacterState {
  const actor = actingCharacter(state);
  if (!actor) throw new EngineError('not-your-turn', `it is ${combat.order[combat.turn]}'s turn`);
  return actor;
}

function enemyOf(ctx: EngineContext, e: EnemyState): Enemy {
  const def = ctx.enemies.get(e.enemy);
  if (!def) throw new EngineError('unknown-enemy', `unknown enemy ${e.enemy}`);
  return def;
}

function standingEnemies(combat: CombatState): EnemyState[] {
  return combat.enemies.filter((e) => !e.down);
}

/** What names the attack without a weapon where a weapon's item id is asked for. */
export const UNARMED = 'unarmed';

/** A tenth of the attribute or speed, added to the d10 of initiative. */
function initiativeBonus(value: number): number {
  return Math.floor(value / 10);
}

/**
 * Rolls initiative: d10 plus a tenth of the universe's initiative attribute for a party member, of
 * `speed` for an enemy. Higher goes first; the party wins a tie, then whoever was listed earlier.
 */
function rollInitiative(ctx: EngineContext, state: GameState, enemies: EnemyState[]): Pick<CombatState, 'order' | 'initiative'> {
  const attribute = ctx.universe.settings.combat.initiativeAttribute;
  const entries: { id: string; party: boolean; total: number }[] = [];
  const initiative: NonNullable<CombatState['initiative']> = {};
  const roll = (id: string, party: boolean, bonus: number) => {
    const r = rollDie(state.rng, 10);
    state.rng = r.state;
    initiative[id] = { roll: r.value, bonus };
    entries.push({ id, party, total: r.value + bonus });
  };
  for (const c of state.party) roll(c.id, true, initiativeBonus(attribute !== undefined ? (c.attributes[attribute] ?? 50) : 50));
  for (const e of enemies) roll(e.id, false, initiativeBonus(enemyOf(ctx, e).speed));
  // Array.prototype.sort is stable: equal totals on one side keep the listed order.
  entries.sort((a, b) => b.total - a.total || Number(b.party) - Number(a.party));
  return { order: entries.map((e) => e.id), initiative };
}

/** Creates the combat state: enemy instances and the turn order by initiative. */
export function initCombat(ctx: EngineContext, state: GameState, combatId: string): CombatState {
  const def = ctx.combats.get(combatId);
  if (!def) throw new EngineError('unknown-combat', `unknown combat ${combatId}`);
  const enemies: EnemyState[] = [];
  const perKind = new Map<string, number>();
  for (const group of def.enemies) {
    const enemy = ctx.enemies.get(group.enemy);
    if (!enemy) throw new EngineError('unknown-enemy', `unknown enemy ${group.enemy}`);
    for (let i = 0; i < group.count; i++) {
      const n = (perKind.get(group.enemy) ?? 0) + 1;
      perKind.set(group.enemy, n);
      const health = group.health ?? enemy.health;
      enemies.push({ id: `${group.enemy}-${n}`, enemy: group.enemy, index: n, health, maxHealth: health, down: false });
    }
  }
  // Between fights there is always time to reload.
  for (const c of state.party) reloadAll(ctx, c);
  const combat: CombatState = { combat: combatId, round: 1, turn: 0, enemies, guarding: [], ...rollInitiative(ctx, state, enemies) };
  // A party member who walked in already down is passed over.
  while (combat.turn < combat.order.length - 1 && state.party.some((c) => c.id === combat.order[combat.turn] && c.down)) combat.turn++;
  log(state, { kind: 'combat', phase: 'start', round: 1 });
  return combat;
}

/** Total armor of a character from equipped items. */
export function armorOf(ctx: EngineContext, c: CharacterState): number {
  return c.inventory.reduce((sum, e) => sum + (e.equipped ? (ctx.items.get(e.item)?.armor?.value ?? 0) : 0), 0);
}

export interface WeaponOption {
  /** Inventory item, or undefined for an unarmed attack. */
  item?: Item | undefined;
  name: LocalizedText;
  skill: string;
  damage: number;
  ranged: boolean;
  /** Index of the weapon's inventory entry; undefined for the unarmed attack. */
  index?: number | undefined;
  /** Rounds, for a weapon that fires ammunition. */
  ammo?: WeaponAmmo | undefined;
}

/** The family of sounds a character's attack plays: the weapon's own, else by what kind of weapon it is. */
export function weaponSound(weapon: Pick<WeaponOption, 'item' | 'ranged'>): SoundGroup {
  if (!weapon.item) return 'unarmed';
  return weapon.item.weapon?.sound ?? (weapon.ranged ? 'firearm' : 'blade');
}

/** The family of sounds an enemy's attack plays. */
export function attackSound(attack: Enemy['attacks'][number]): SoundGroup {
  return attack.sound ?? (attack.ammo ? 'firearm' : 'blade');
}

/** Equipped weapons of a character plus the unarmed option when the universe has one. */
export function weaponOptions(ctx: EngineContext, c: CharacterState): WeaponOption[] {
  const options: WeaponOption[] = [];
  c.inventory.forEach((e, index) => {
    const item = ctx.items.get(e.item);
    if (item?.weapon && e.equipped) {
      const ammo = weaponAmmo(ctx, c, e);
      options.push({ item, name: item.name, skill: item.weapon.skill, damage: item.weapon.damage, ranged: item.weapon.ranged, index, ...(ammo ? { ammo } : {}) });
    }
  });
  const unarmed = ctx.universe.settings.combat.unarmedSkill;
  if (unarmed !== undefined) {
    options.push({
      name: { cs: 'Beze zbraně', en: 'Unarmed' },
      skill: unarmed,
      damage: ctx.universe.settings.combat.unarmedDamage,
      ranged: false,
    });
  }
  return options;
}

function damageFor(base: number, degree: ReturnType<typeof degreeOf>, armor: number): number {
  const raw = degree === 'critical' ? base * 2 : degree === 'success' ? base : degree === 'partial' ? Math.floor(base / 2) : 0;
  return raw === 0 ? 0 : Math.max(0, raw - armor);
}

/**
 * A wound takes health; a blow with the flat adds to `shadow` instead and changes nothing else.
 * An enemy out of health is dead; one whose shadow is more than the health it has left is
 * knocked out: down like the dead, but alive when the fight ends.
 */
function damageEnemy(ctx: EngineContext, state: GameState, combat: CombatState, target: EnemyState, amount: number, flat = false): void {
  if (amount <= 0 || target.down) return;
  if (flat) target.shadow = (target.shadow ?? 0) + amount;
  else target.health = Math.max(0, target.health - amount);
  const out = target.health > 0 && (target.shadow ?? 0) > target.health;
  if (target.health === 0 || out) {
    target.down = true;
    if (out) target.out = true;
    const def = enemyOf(ctx, target);
    log(state, { kind: 'combat', phase: out ? 'enemy-out' : 'enemy-down', who: target.id, ...(def.fall && def.fall !== 'body' ? { fall: def.fall } : {}) });
    for (const counter of def.countsAs) {
      state.counters[counter] = (state.counters[counter] ?? 0) + 1;
      log(state, { kind: 'counter', counter, value: state.counters[counter] ?? 0 });
    }
  }
}

/**
 * The acting character attacks an enemy with one of their weapons. `flat` strikes with the flat
 * (the butt, the fist held back): the same roll and the same number, but as harm that knocks
 * out and does not wound. Only up close, and only against what can be knocked out.
 */
export function combatAttack(ctx: EngineContext, input: GameState, targetId: string, weaponItemId?: string, flat = false): ActionResult {
  const state = structuredClone(input);
  const from = state.log.length;
  const combat = requireCombat(state);
  const actor = requireActor(state, combat);
  const target = combat.enemies.find((e) => e.id === targetId);
  if (!target || target.down) throw new EngineError('bad-target', `no standing enemy ${targetId}`);
  const weapons = weaponOptions(ctx, actor);
  // With no weapon named, the first one ready; for a blow with the flat, the first held in the hand (or the fist).
  const usable = flat && weaponItemId === undefined ? weapons.filter((w) => !w.ranged) : weapons;
  const weapon =
    weaponItemId === undefined
      ? (usable.find((w) => w.ammo?.ready !== false) ?? usable[0])
      : weapons.find((w) => (weaponItemId === UNARMED ? w.item === undefined : w.item?.id === weaponItemId));
  if (!weapon) throw new EngineError('no-weapon', 'nothing to attack with');
  if (weapon.ammo && !weapon.ammo.ready) {
    throw new EngineError('no-ammo', weapon.ammo.capacity !== undefined ? `${weapon.item?.id} is empty` : `no rounds for ${weapon.item?.id}`);
  }
  const enemy = enemyOf(ctx, target);
  if (flat && weapon.ranged) throw new EngineError('flat-ranged', 'a blow with the flat is struck up close');
  if (flat && !enemy.stunnable) throw new EngineError('not-stunnable', `${enemy.id} cannot be knocked out`);

  // The shot leaves the weapon whatever the roll.
  let rounds: number | undefined;
  let fired: Item | undefined;
  if (weapon.ammo) {
    const entry = actor.inventory[weapon.index ?? -1];
    if (weapon.ammo.capacity !== undefined && entry) {
      entry.loaded = (entry.loaded ?? 0) - 1;
      rounds = entry.loaded;
      fired = ctx.universe.items.find((i) => i.ammo?.type === weapon.ammo?.type);
    } else {
      fired = takeRound(ctx, actor, weapon.ammo.type);
      rounds = weapon.ammo.spare - 1;
    }
  }
  const record = performCheck(ctx, state, actor, { skill: weapon.skill });
  const damage = damageFor(weapon.damage, record.degree, enemy.armor);
  if (fired?.ammo?.recoverable && !isSuccess(record.degree)) (combat.missed ??= []).push({ who: actor.id, item: fired.id });
  log(state, {
    kind: 'attack',
    attacker: actor.id,
    target: target.id,
    weapon: weapon.name,
    breakdown: record.breakdown,
    chance: record.target,
    roll: record.roll,
    degree: record.degree,
    damage,
    resource: ctx.universe.settings.primaryResource,
    sound: weaponSound(weapon),
    ...(flat ? { flat: true as const } : {}),
    ...(rounds !== undefined ? { rounds } : {}),
  });
  damageEnemy(ctx, state, combat, target, damage, flat);
  endTurn(ctx, state);
  return { state, events: state.log.slice(from) };
}

/** The acting character reloads a worn weapon that holds rounds; costs the turn. */
export function combatReload(ctx: EngineContext, input: GameState, weaponItemId?: string): ActionResult {
  const state = structuredClone(input);
  const from = state.log.length;
  const combat = requireCombat(state);
  const actor = requireActor(state, combat);
  const entry = actor.inventory.find(
    (e) => e.equipped && (weaponItemId === undefined || e.item === weaponItemId) && weaponAmmo(ctx, actor, e)?.canReload,
  );
  if (!entry) throw new EngineError('cannot-reload', weaponItemId === undefined ? 'nothing to reload' : `${weaponItemId} cannot be reloaded`);
  reload(ctx, actor, entry);
  log(state, { kind: 'combat', phase: 'reload', who: actor.id });
  endTurn(ctx, state);
  return { state, events: state.log.slice(from) };
}

/** The acting character braces: attacks against them get the guard modifier until their next turn. */
export function combatGuard(ctx: EngineContext, input: GameState): ActionResult {
  const state = structuredClone(input);
  const from = state.log.length;
  const combat = requireCombat(state);
  const actor = requireActor(state, combat);
  if (!combat.guarding.includes(actor.id)) combat.guarding.push(actor.id);
  log(state, { kind: 'combat', phase: 'guard', who: actor.id });
  endTurn(ctx, state);
  return { state, events: state.log.slice(from) };
}

/** The acting character uses a consumable on a party member; costs the turn. */
export function combatUseItem(ctx: EngineContext, input: GameState, itemId: string, targetId?: string): ActionResult {
  const state = structuredClone(input);
  const from = state.log.length;
  const combat = requireCombat(state);
  const actor = requireActor(state, combat);
  const item = ctx.items.get(itemId);
  if (!item?.consumable) throw new EngineError('not-consumable', `${itemId} cannot be used`);
  if (removeItem(state, [actor], itemId, 1) === 0) throw new EngineError('no-item', `${actor.id} has no ${itemId}`);
  const target = findCharacter(state, targetId) ?? actor;
  applyEffects(ctx, state, item.consumable.effects, { actorId: target.id, targetId: target.id });
  if (state.ending === undefined) endTurn(ctx, state);
  return { state, events: state.log.slice(from) };
}

/** The acting character uses an ability; costs the turn. */
export function combatAbility(ctx: EngineContext, input: GameState, abilityId: string, targetId?: string): ActionResult {
  const state = structuredClone(input);
  const from = state.log.length;
  const combat = requireCombat(state);
  const actor = requireActor(state, combat);
  useAbilityNow(ctx, state, actor, abilityId, targetId, 'combat');
  if (state.ending === undefined) endTurn(ctx, state);
  return { state, events: state.log.slice(from) };
}

/** Pays an ability's costs and applies its effects. Shared by combat and exploration. */
export function useAbilityNow(
  ctx: EngineContext,
  state: GameState,
  actor: CharacterState,
  abilityId: string,
  targetId: string | undefined,
  where: 'combat' | 'exploration',
): void {
  const ability = ctx.abilities.get(abilityId);
  if (!ability) throw new EngineError('unknown-ability', `unknown ability ${abilityId}`);
  if (!actor.abilities.includes(abilityId)) throw new EngineError('no-ability', `${actor.id} lacks ${abilityId}`);
  if (ability.usableIn !== 'both' && ability.usableIn !== where) throw new EngineError('unusable-here', `${abilityId} is not usable in ${where}`);
  for (const cost of ability.cost) {
    if ((actor.resources[cost.resource]?.current ?? 0) < cost.amount) throw new EngineError('cannot-afford', `not enough ${cost.resource}`);
  }
  for (const cost of ability.cost) changeResource(ctx, state, actor, cost.resource, -cost.amount);
  log(state, { kind: 'ability', who: actor.id, ability: abilityId });
  applyEffects(ctx, state, ability.effects, { actorId: actor.id, targetId: targetId ?? actor.id });
  if (ability.script !== undefined) {
    const fn = ctx.scripts.effect(ability.script);
    if (fn) applyEffects(ctx, state, fn({ state, actorId: actor.id, targetId, args: {} }), { actorId: actor.id, targetId });
  }
}

/** Worst flee modifier among standing enemies (agile monsters make it harder). */
export function fleePenalty(ctx: EngineContext, combat: CombatState): number {
  return Math.min(0, ...standingEnemies(combat).map((e) => enemyOf(ctx, e).fleeModifier));
}

/** The acting character tries to get the party out. Failure costs a free enemy attack. */
export function combatFlee(ctx: EngineContext, input: GameState): ActionResult {
  const state = structuredClone(input);
  const from = state.log.length;
  const combat = requireCombat(state);
  const actor = requireActor(state, combat);
  const def = ctx.combats.get(combat.combat)!;
  if (def.mandatory) throw new EngineError('mandatory', 'this fight cannot be fled');
  const skill = ctx.universe.settings.combat.fleeSkill;
  let fled = true;
  if (skill !== undefined) {
    const penalty = fleePenalty(ctx, combat);
    const modifiers: Modifier[] = penalty !== 0 ? [{ label: { cs: 'Rychlý nepřítel', en: 'Fast enemy' }, value: penalty }] : [];
    const record = performCheck(ctx, state, actor, { skill, modifiers });
    log(state, { kind: 'check', check: record });
    fled = isSuccess(record.degree);
  }
  if (fled) {
    log(state, { kind: 'combat', phase: 'fled', who: actor.id });
    finishCombat(ctx, state, 'flee');
  } else {
    log(state, { kind: 'combat', phase: 'flee-failed', who: actor.id });
    const chaser = standingEnemies(combat).sort((a, b) => enemyOf(ctx, a).fleeModifier - enemyOf(ctx, b).fleeModifier)[0];
    if (chaser) enemyAttack(ctx, state, combat, chaser, actor);
    if (state.ending === undefined && state.combat) endTurn(ctx, state);
  }
  return { state, events: state.log.slice(from) };
}

function pick<T>(state: GameState, xs: T[]): T | undefined {
  if (xs.length === 0) return undefined;
  const r = rollDie(state.rng, xs.length);
  state.rng = r.state;
  return xs[r.value - 1];
}

/** Rounds loaded in an enemy's weapon for one of its attacks; undefined for an attack that fires none. */
function roundsLeft(e: EnemyState, attack: Enemy['attacks'][number], index: number): number | undefined {
  return attack.ammo ? Math.max(0, attack.ammo.rounds - (e.spent?.[index] ?? 0)) : undefined;
}

/** Rounds an enemy still carries for one of its attacks beside those loaded. */
function reserveLeft(e: EnemyState, attack: Enemy['attacks'][number], index: number): number {
  return attack.ammo ? Math.max(0, attack.ammo.reserve - (e.drawn?.[index] ?? 0)) : 0;
}

/** An empty weapon the enemy has rounds for is filled from its reserve; that is its turn. */
function enemyReload(state: GameState, enemyState: EnemyState, enemy: Enemy): boolean {
  const index = enemy.attacks.findIndex((a, i) => roundsLeft(enemyState, a, i) === 0 && reserveLeft(enemyState, a, i) > 0);
  const attack = enemy.attacks[index];
  if (!attack?.ammo) return false;
  const taken = Math.min(attack.ammo.rounds, reserveLeft(enemyState, attack, index));
  (enemyState.drawn ??= {})[index] = (enemyState.drawn[index] ?? 0) + taken;
  (enemyState.spent ??= {})[index] = attack.ammo.rounds - taken;
  log(state, { kind: 'combat', phase: 'reload', who: enemyState.id });
  return true;
}

function enemyAttack(ctx: EngineContext, state: GameState, combat: CombatState, enemyState: EnemyState, target: CharacterState): void {
  const enemy = enemyOf(ctx, enemyState);
  if (enemyReload(state, enemyState, enemy)) return;
  // Attacks that fire rounds are out once the rounds are; a fallback is used only when nothing else can be.
  const ready = enemy.attacks.map((attack, index) => ({ attack, index })).filter((a) => roundsLeft(enemyState, a.attack, a.index) !== 0);
  const main = ready.filter((a) => !a.attack.fallback);
  const picked = pick(state, main.length > 0 ? main : ready);
  if (!picked) return;
  const attack = picked.attack;
  // The shot leaves the weapon whatever the roll.
  let empty = false;
  if (attack.ammo) {
    (enemyState.spent ??= {})[picked.index] = (enemyState.spent[picked.index] ?? 0) + 1;
    empty = roundsLeft(enemyState, attack, picked.index) === 0 && reserveLeft(enemyState, attack, picked.index) === 0;
  }
  const breakdown: CheckBreakdownLine[] = [{ label: attack.name, value: attack.chance }];
  for (const m of state.environment) if (m.value !== 0) breakdown.push({ label: m.label, value: m.value });
  if (combat.guarding.includes(target.id)) {
    breakdown.push({ label: { cs: 'Krytí', en: 'Guarding' }, value: ctx.universe.settings.combat.guardModifier });
  }
  const chance = Math.max(0, breakdown.reduce((s, l) => s + l.value, 0));
  const roll = rollD100(state);
  const degree = degreeOf(roll, chance, ctx.universe.settings.degrees);
  const resource = attack.resource ?? ctx.universe.settings.primaryResource;
  const armor = resource === ctx.universe.settings.primaryResource ? armorOf(ctx, target) : 0;
  const damage = damageFor(attack.damage, degree, armor);
  log(state, {
    kind: 'attack',
    attacker: enemyState.id,
    target: target.id,
    weapon: attack.name,
    breakdown,
    chance,
    roll,
    degree,
    damage,
    resource,
    sound: attackSound(attack),
    ...(empty ? { empty: true as const } : {}),
  });
  if (isSuccess(degree)) {
    if (damage > 0) changeResource(ctx, state, target, resource, -damage);
    if (attack.inflicts !== undefined && !target.down) addCondition(ctx, state, target, attack.inflicts);
  }
}

/** The enemy whose turn it is; undefined on a party member's turn and outside a fight. */
export function actingEnemy(state: GameState): EnemyState | undefined {
  const combat = state.combat;
  if (!combat) return undefined;
  const id = combat.order[combat.turn];
  return combat.enemies.find((e) => e.id === id && !e.down);
}

/** The enemy on turn attacks a standing party member picked at random; then the turn passes on. */
export function combatEnemyTurn(ctx: EngineContext, input: GameState): ActionResult {
  const state = structuredClone(input);
  const from = state.log.length;
  const combat = requireCombat(state);
  const enemy = actingEnemy(state);
  if (!enemy) throw new EngineError('not-enemy-turn', `it is ${combat.order[combat.turn]}'s turn`);
  const target = pick(state, state.party.filter((c) => !c.down));
  if (target) enemyAttack(ctx, state, combat, enemy, target);
  endTurn(ctx, state);
  return { state, events: state.log.slice(from) };
}

/** Plays enemy turns until a party member is up or the fight is over: for tests and headless play. */
export function combatEnemyTurns(ctx: EngineContext, input: GameState): ActionResult {
  let state = input;
  const events: ActionResult['events'] = [];
  for (let guard = 0; guard < 100 && state.ending === undefined && actingEnemy(state); guard++) {
    const step = combatEnemyTurn(ctx, state);
    state = step.state;
    events.push(...step.events);
  }
  return { state, events };
}

/** Passes the turn to the next participant still standing; ends the fight when one side is down. */
function endTurn(ctx: EngineContext, state: GameState): void {
  const combat = state.combat;
  if (!combat) return;
  for (let guard = 0; guard < 100; guard++) {
    if (checkOutcome(ctx, state)) return;
    combat.turn++;
    if (combat.turn >= combat.order.length) {
      combat.turn = 0;
      combat.round++;
      log(state, { kind: 'combat', phase: 'round', round: combat.round });
      const def = ctx.combats.get(combat.combat)!;
      advanceTime(ctx, state, def.minutesPerRound);
      if (state.ending !== undefined || !state.combat) return;
    }
    const id = combat.order[combat.turn];
    const member = state.party.find((c) => c.id === id);
    if (member) {
      if (member.down) continue;
      // A guard lasts until the character's next turn.
      combat.guarding = combat.guarding.filter((g) => g !== member.id);
      return;
    }
    const enemy = combat.enemies.find((e) => e.id === id);
    if (enemy && !enemy.down) return;
  }
}

/** Ends the fight when one side is down. Returns true when the combat is over. */
function checkOutcome(ctx: EngineContext, state: GameState): boolean {
  const combat = state.combat;
  if (!combat || state.ending !== undefined) return true;
  if (standingEnemies(combat).length === 0) {
    finishCombat(ctx, state, 'victory');
    return true;
  }
  if (!state.party.some((c) => !c.down)) {
    finishCombat(ctx, state, 'defeat');
    return true;
  }
  return false;
}

const tally = <T extends { quantity: number }>(list: T[], same: (x: T) => boolean, one: T): void => {
  const have = list.find(same);
  if (have) have.quantity += one.quantity;
  else list.push(one);
};

/**
 * What the fight leaves: every one of the fallen stays in the room as remains of its own, where
 * it stood, with what it carried (a kind
 * without `remains` leaves nothing, and its loot is picked up at once, after a won fight); won,
 * the arrows that missed go back to whoever shot them. After a flight only those already down
 * lie there. Ends with the `aftermath` entry the screen after the fight is told from.
 */
function leaveBehind(ctx: EngineContext, state: GameState, combat: CombatState, def: NonNullable<ReturnType<EngineContext['combats']['get']>>, result: 'victory' | 'flee'): void {
  const receiver = state.party.find((c) => !c.down) ?? leader(state);
  const fallen: { enemy: string; count: number }[] = [];
  const loot: { who: string; item: string; quantity: number }[] = [];
  const recovered: { who: string; item: string; quantity: number }[] = [];
  const remains: string[] = [];
  const out: string[] = [];
  const lying = new Map<string, number>();
  const group = (kind: string) => def.enemies.find((g) => g.enemy === kind);
  const stays = (kind: string) => ctx.enemies.get(kind)?.remains !== undefined && group(kind)?.remains?.none !== true;
  /** Where the body of the n-th enemy of a kind lies: the place the fight gives it, else along the floor. */
  const spot = (e: EnemyState): Pick<RemainsState, 'position' | 'size'> => {
    const at = group(e.enemy)?.remains;
    const given = at?.positions?.[e.index - 1] ?? (e.index === 1 ? at?.position : undefined);
    if (!given) return { position: remainsSpot(state, state.locationId) };
    const size: number = 'size' in given && typeof given.size === 'number' ? given.size : 1;
    return { position: { x: given.x, y: given.y }, ...(size !== 1 ? { size } : {}) };
  };
  for (const e of combat.enemies) {
    // After a flight only the dead lie there: one knocked out comes round with nobody over him.
    if (result !== 'victory' && (!e.down || e.out)) continue;
    // How many of its kind lie there before it, dead or not: only the first carries the fight's clues.
    const before = lying.get(e.enemy) ?? 0;
    lying.set(e.enemy, before + 1);
    // One knocked out who stays in the room is not among the fallen: the screen names him apart.
    if (!(e.out && stays(e.enemy))) {
      const kind = fallen.find((f) => f.enemy === e.enemy);
      if (kind) kind.count++;
      else fallen.push({ enemy: e.enemy, count: 1 });
    }
    const left: { item: string; quantity: number }[] = [];
    const drop = (item: string, quantity: number) => {
      if (stays(e.enemy)) {
        tally(left, (x) => x.item === item, { item, quantity });
      } else if (result === 'victory') {
        addItem(ctx, state, receiver, item, quantity);
        tally(loot, (x) => x.item === item, { who: receiver.id, item, quantity });
      }
    };
    const kindOf = enemyOf(ctx, e);
    for (const l of kindOf.loot) {
      const r = rollDie(state.rng, 100);
      state.rng = r.state;
      if (r.value <= l.chance) drop(l.item, l.quantity);
    }
    // The rounds it did not fire lie with it: those in the weapon and those it carried.
    kindOf.attacks.forEach((a, i) => {
      const rounds = (roundsLeft(e, a, i) ?? 0) + reserveLeft(e, a, i);
      if (a.ammo && rounds) drop(a.ammo.item, rounds);
    });
    // Every one that falls lies as a body of its own, where it stood, with what it carried.
    if (stays(e.enemy)) {
      const id = remainsId(state, combat.combat, e.enemy);
      const another = before > 0;
      // One knocked out lies there alive: what becomes of him is decided in the room.
      const alive = e.out ? { alive: 'out' as const, health: e.health, shadow: e.shadow ?? 0 } : {};
      (state.remains ??= []).push({ id, location: state.locationId, enemy: e.enemy, combat: combat.combat, count: 1, ...(another ? { another: true as const } : {}), ...spot(e), ...alive, loot: left });
      remains.push(id);
      if (e.out) out.push(id);
    }
  }
  if (result === 'victory') {
    // Arrows that missed lie about the room; whoever shot them picks them up.
    for (const m of combat.missed ?? []) {
      const shooter = state.party.find((c) => c.id === m.who) ?? receiver;
      addItem(ctx, state, shooter, m.item, 1);
      tally(recovered, (x) => x.who === shooter.id && x.item === m.item, { who: shooter.id, item: m.item, quantity: 1 });
    }
  }
  log(state, { kind: 'aftermath', combat: combat.combat, result, rounds: combat.round, fallen, remains, ...(out.length > 0 ? { out } : {}), loot, recovered });
}

/** Applies the outcome: remains, loot and counters, the scenario's effects, scene cleanup. */
export function finishCombat(ctx: EngineContext, state: GameState, result: 'victory' | 'defeat' | 'flee'): void {
  const combat = state.combat;
  if (!combat) return;
  const def = ctx.combats.get(combat.combat)!;
  const clue = state.pending?.type === 'combat' ? state.pending.clue : undefined;
  log(state, { kind: 'combat', phase: result });
  delete state.combat;
  delete state.pending;
  state.environment = [];
  for (const c of state.party) {
    for (const id of [...c.conditions]) if (ctx.conditions.get(id)?.duration === 'scene') removeCondition(ctx, state, c, id);
  }
  if (result !== 'defeat') leaveBehind(ctx, state, combat, def, result);
  if (result === 'victory' && clue !== undefined) setClueState(state, clue, 'resolved');
  const effects = result === 'victory' ? def.onVictory : result === 'defeat' ? def.onDefeat : def.onFlee;
  applyEffects(ctx, state, effects, {});
  extendClueRecord(state, clue);
}

export interface EnemyView {
  state: EnemyState;
  enemy: Enemy;
  name: LocalizedText;
  /** Harm from blows with the flat it has taken, and how much more than that knocks it out; absent for one that cannot be. */
  stun?: { shadow: number; need: number } | undefined;
  /** Attack previews of the acting character against this enemy, one per weapon. */
  attacks: AttackPreview[];
}

export interface AttackPreview {
  weapon: WeaponOption;
  preview: CheckPreview;
  /** Damage on a plain success after the target's armor. */
  damage: number;
}

export interface CombatView {
  combat: NonNullable<EngineContext['combats'] extends Map<string, infer C> ? C : never>;
  state: CombatState;
  actor: CharacterState | undefined;
  /** The enemy on turn, when it is not a party member's: `combatEnemyTurn` plays it. */
  enemyTurn: EnemyState | undefined;
  order: {
    id: string;
    name: LocalizedText;
    party: boolean;
    down: boolean;
    acting: boolean;
    guarding: boolean;
    /** What they rolled for the order; absent in a fight saved before initiative existed. */
    initiative?: { roll: number; bonus: number } | undefined;
  }[];
  enemies: EnemyView[];
  items: { item: Item; quantity: number }[];
  /** `missing` names the first resource the actor is short of for an ability they cannot afford. */
  abilities: { id: string; name: LocalizedText; affordable: boolean; missing?: { resource: string; need: number; have: number } | undefined }[];
  flee: { allowed: boolean; preview?: CheckPreview | undefined };
  canAttack: boolean;
  /** Worn weapons of the actor that a turn of reloading would fill. */
  reloads: { item: Item; ammo: WeaponAmmo }[];
}

/** Everything the combat screen needs for the current turn. */
export function combatView(ctx: EngineContext, state: GameState): CombatView | undefined {
  const cs = state.combat;
  if (!cs) return undefined;
  const def = ctx.combats.get(cs.combat);
  if (!def) return undefined;
  const actor = actingCharacter(state);
  const weapons = actor ? weaponOptions(ctx, actor) : [];
  const enemies: EnemyView[] = cs.enemies.map((e) => {
    const enemy = enemyOf(ctx, e);
    const attacks: AttackPreview[] = actor
      ? weapons.map((weapon) => {
          const preview = previewCheck(ctx, state, actor, weapon.skill);
          return { weapon, preview, damage: Math.max(0, weapon.damage - enemy.armor) };
        })
      : [];
    return { state: e, enemy, name: enemy.name, attacks, ...(enemy.stunnable ? { stun: { shadow: e.shadow ?? 0, need: e.health + 1 } } : {}) };
  });
  const names = new Map<string, LocalizedText>();
  for (const c of state.party) names.set(c.id, c.name);
  for (const e of enemies) names.set(e.state.id, e.name);
  const order = cs.order.map((id, i) => {
    const member = state.party.find((c) => c.id === id);
    const enemy = cs.enemies.find((e) => e.id === id);
    return {
      id,
      name: names.get(id) ?? id,
      party: member !== undefined,
      down: member?.down ?? enemy?.down ?? false,
      acting: i === cs.turn,
      guarding: cs.guarding.includes(id),
      initiative: cs.initiative?.[id],
    };
  });
  const items = actor
    ? actor.inventory.flatMap((e) => {
        const item = ctx.items.get(e.item);
        return item?.consumable ? [{ item, quantity: e.quantity }] : [];
      })
    : [];
  const abilities = actor
    ? actor.abilities.flatMap((id) => {
        const a = ctx.abilities.get(id);
        if (!a || (a.usableIn !== 'both' && a.usableIn !== 'combat')) return [];
        const short = a.cost.find((c) => (actor.resources[c.resource]?.current ?? 0) < c.amount);
        const missing = short ? { resource: short.resource, need: short.amount, have: actor.resources[short.resource]?.current ?? 0 } : undefined;
        return [{ id, name: a.name, affordable: short === undefined, missing }];
      })
    : [];
  const fleeSkill = ctx.universe.settings.combat.fleeSkill;
  const penalty = fleePenalty(ctx, cs);
  const flee = {
    allowed: !def.mandatory && actor !== undefined,
    preview:
      actor && fleeSkill !== undefined
        ? previewCheck(ctx, state, actor, fleeSkill, penalty !== 0 ? [{ label: { cs: 'Rychlý nepřítel', en: 'Fast enemy' }, value: penalty }] : [])
        : undefined,
  };
  const reloads = weapons.flatMap((w) => (w.item && w.ammo?.canReload ? [{ item: w.item, ammo: w.ammo }] : []));
  return { combat: def, state: cs, actor, enemyTurn: actingEnemy(state), order, enemies, items, abilities, flee, canAttack: weapons.length > 0, reloads };
}

/** Effective skill helper re-exported for UI convenience. */
export { effectiveSkill, evaluate };
