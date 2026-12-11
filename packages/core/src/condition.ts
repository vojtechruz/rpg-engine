import type { Condition } from '@rpg-engine/content-schema';
import type { EngineContext } from './context.js';
import type { CharacterState, GameState } from './state.js';

/** Who an evaluation is about. `actor` is optional: party-wide atoms do not need one. */
export interface Scope {
  actorId?: string | undefined;
  targetId?: string | undefined;
}

type Who = 'actor' | 'party-best' | 'party-any' | 'party-all';

function inRange(value: number, r: { gte?: number | undefined; lte?: number | undefined; eq?: number | undefined }): boolean {
  if (r.eq !== undefined && value !== r.eq) return false;
  if (r.gte !== undefined && value < r.gte) return false;
  if (r.lte !== undefined && value > r.lte) return false;
  return true;
}

export function activeParty(state: GameState): CharacterState[] {
  const up = state.party.filter((c) => !c.down);
  return up.length > 0 ? up : state.party;
}

export function findCharacter(state: GameState, id: string | undefined): CharacterState | undefined {
  return id === undefined ? undefined : state.party.find((c) => c.id === id);
}

/** Resolves `who` to the characters a numeric atom reads, and how to combine them. */
function numericHolds(
  state: GameState,
  scope: Scope,
  who: Who,
  read: (c: CharacterState) => number,
  range: { gte?: number | undefined; lte?: number | undefined; eq?: number | undefined },
): boolean {
  const party = activeParty(state);
  switch (who) {
    case 'actor': {
      const actor = findCharacter(state, scope.actorId) ?? party[0];
      return actor !== undefined && inRange(read(actor), range);
    }
    case 'party-best': {
      if (party.length === 0) return false;
      return inRange(Math.max(...party.map(read)), range);
    }
    case 'party-any':
      return party.some((c) => inRange(read(c), range));
    case 'party-all':
      return party.length > 0 && party.every((c) => inRange(read(c), range));
  }
}

function boolHolds(state: GameState, scope: Scope, who: Who, test: (c: CharacterState) => boolean): boolean {
  const party = activeParty(state);
  switch (who) {
    case 'actor': {
      const actor = findCharacter(state, scope.actorId) ?? party[0];
      return actor !== undefined && test(actor);
    }
    case 'party-best':
    case 'party-any':
      return party.some(test);
    case 'party-all':
      return party.length > 0 && party.every(test);
  }
}

export function hasItem(c: CharacterState, item: string): boolean {
  return c.inventory.some((e) => e.item === item && e.quantity > 0);
}

/** Evaluates a declarative condition against the state. Absent condition means true. */
export function evaluate(ctx: EngineContext, state: GameState, cond: Condition | undefined, scope: Scope = {}): boolean {
  if (cond === undefined) return true;
  if ('all' in cond) return cond.all.every((c) => evaluate(ctx, state, c, scope));
  if ('any' in cond) return cond.any.some((c) => evaluate(ctx, state, c, scope));
  if ('not' in cond) return !evaluate(ctx, state, cond.not, scope);
  if ('skill' in cond) {
    // Base skill: what the character knows. Tools and conditions count only when rolling.
    return numericHolds(state, scope, cond.who, (c) => c.skills[cond.skill] ?? 0, cond);
  }
  if ('attribute' in cond) return numericHolds(state, scope, cond.who, (c) => c.attributes[cond.attribute] ?? 0, cond);
  if ('resource' in cond) return numericHolds(state, scope, cond.who, (c) => c.resources[cond.resource]?.current ?? 0, cond);
  if ('counter' in cond) {
    const shared = state.counters[cond.counter] ?? 0;
    return numericHolds(state, scope, cond.who, (c) => (c.counters[cond.counter] ?? 0) + shared, cond);
  }
  if ('flag' in cond) return (state.flags[cond.flag] ?? false) === cond.value;
  if ('item' in cond) {
    const present =
      cond.who === 'actor'
        ? boolHolds(state, scope, 'actor', (c) => hasItem(c, cond.item))
        : state.party.some((c) => hasItem(c, cond.item));
    return present === cond.present;
  }
  if ('money' in cond) {
    if (!ctx.universe.settings.money.enabled) return false;
    if (cond.money === 'actor') return numericHolds(state, scope, 'actor', (c) => c.money ?? 0, cond);
    return inRange(state.party.reduce((sum, c) => sum + (c.money ?? 0), 0), cond);
  }
  if ('hasCondition' in cond) return boolHolds(state, scope, cond.who, (c) => c.conditions.includes(cond.hasCondition));
  if ('perk' in cond) return boolHolds(state, scope, cond.who, (c) => c.perks.includes(cond.perk));
  if ('clue' in cond) {
    const s = state.clues[cond.clue];
    if (s === undefined) return false;
    const order = { glimpsed: 0, noticed: 1, resolved: 2 } as const;
    return order[s] >= order[cond.state];
  }
  if ('time' in cond) {
    if (cond.time.before !== undefined && !(state.minutes < cond.time.before)) return false;
    if (cond.time.after !== undefined && !(state.minutes >= cond.time.after)) return false;
    return true;
  }
  if ('act' in cond) return ctx.scenario.acts[state.actIndex]?.id === cond.act;
  if ('script' in cond) {
    const fn = ctx.scripts.condition(cond.script);
    if (fn === undefined) return false;
    return fn({ state, actorId: scope.actorId, targetId: scope.targetId, args: cond.args ?? {} });
  }
  return false;
}
