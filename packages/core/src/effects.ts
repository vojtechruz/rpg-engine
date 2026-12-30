import type { Check, Effect, Target } from '@rpg-engine/content-schema';
import { bestRoller } from './character.js';
import { activeParty, evaluate, findCharacter, type Scope } from './condition.js';
import { isSuccess, outcomeFor, performCheck } from './check.js';
import type { EngineContext } from './context.js';
import { nextRandom } from './rng.js';
import { initCombat } from './combat.js';
import { decideFate, wakeAndLeave } from './remains.js';
import type { CharacterState, CheckRecord, ClueState, GameState, LogEntry } from './state.js';

export class EngineError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'EngineError';
  }
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type LogInput = DistributiveOmit<LogEntry, 't'>;

export function log(state: GameState, entry: LogInput): void {
  state.log.push({ t: state.minutes, ...entry } as LogEntry);
}

/** The character acting when none is named: the first party member still standing. */
export function leader(state: GameState): CharacterState {
  const c = activeParty(state)[0];
  if (!c) throw new EngineError('no-party', 'the party is empty');
  return c;
}

function targets(state: GameState, scope: Scope, who: Target): CharacterState[] {
  switch (who) {
    case 'actor':
      return [findCharacter(state, scope.actorId) ?? leader(state)];
    case 'party':
      return activeParty(state);
    case 'target':
      return [findCharacter(state, scope.targetId) ?? findCharacter(state, scope.actorId) ?? leader(state)];
  }
}

const clueOrder: Record<ClueState, number> = { glimpsed: 0, noticed: 1, resolved: 2 };

export function setClueState(state: GameState, clue: string, next: ClueState): void {
  const current = state.clues[clue];
  if (current !== undefined && clueOrder[current] >= clueOrder[next]) return;
  state.clues[clue] = next;
  log(state, { kind: 'clue', clue, state: next });
}

/** Opens the record of a clue the party starts to work on: the log from `from` on belongs to it. */
export function openClueRecord(state: GameState, clue: string, from: number, started: number): void {
  const records = (state.clueRecords ??= {});
  records[clue] = { location: state.locationId, started, ended: state.minutes, from, to: state.log.length, times: (records[clue]?.times ?? 0) + 1 };
}

/** Stretches the clue's record to the end of the log: a dialogue or a fight goes on over several actions. */
export function extendClueRecord(state: GameState, clue: string | undefined): void {
  const record = clue === undefined ? undefined : state.clueRecords?.[clue];
  if (!record) return;
  record.to = state.log.length;
  record.ended = state.minutes;
}

export function changeResource(ctx: EngineContext, state: GameState, c: CharacterState, resource: string, delta: number): void {
  const def = ctx.resources.get(resource);
  const r = c.resources[resource] ?? (c.resources[resource] = { current: def?.defaultMax ?? 0, max: def?.defaultMax ?? 0 });
  const before = r.current;
  r.current = Math.max(0, Math.min(r.max, r.current + delta));
  if (r.current === before) return;
  log(state, { kind: 'resource', who: c.id, resource, delta: r.current - before, current: r.current });
  if (r.current === 0 && !c.down && def && def.onDepleted !== 'nothing') {
    c.down = true;
    log(state, { kind: 'down', who: c.id, resource });
    if (def.traumaCondition !== undefined) addCondition(ctx, state, c, def.traumaCondition);
  }
}

export function addCondition(ctx: EngineContext, state: GameState, c: CharacterState, condition: string): void {
  if (c.conditions.includes(condition)) return;
  const def = ctx.conditions.get(condition);
  c.conditions.push(condition);
  if (def) {
    for (const d of def.resourceMaxDelta) {
      const r = c.resources[d.resource];
      if (!r) continue;
      r.max = Math.max(1, r.max + d.delta);
      r.current = Math.min(r.current, r.max);
    }
  }
  log(state, { kind: 'condition', who: c.id, condition, added: true });
}

export function removeCondition(ctx: EngineContext, state: GameState, c: CharacterState, condition: string): void {
  const i = c.conditions.indexOf(condition);
  if (i < 0) return;
  c.conditions.splice(i, 1);
  const def = ctx.conditions.get(condition);
  if (def) {
    for (const d of def.resourceMaxDelta) {
      const r = c.resources[d.resource];
      if (r) r.max = Math.max(1, r.max - d.delta);
    }
  }
  log(state, { kind: 'condition', who: c.id, condition, added: false });
}

export function addItem(ctx: EngineContext, state: GameState, c: CharacterState, item: string, quantity: number): void {
  const def = ctx.items.get(item);
  if (def?.stackable) {
    const entry = c.inventory.find((e) => e.item === item);
    if (entry) entry.quantity += quantity;
    else c.inventory.push({ item, quantity, equipped: false });
  } else {
    for (let i = 0; i < quantity; i++) c.inventory.push({ item, quantity: 1, equipped: false });
  }
  log(state, { kind: 'item', who: c.id, item, delta: quantity });
}

/** Removes from the given character, or from whoever in the party has it. Returns how many were removed. */
export function removeItem(state: GameState, holders: CharacterState[], item: string, quantity: number): number {
  let left = quantity;
  for (const c of holders) {
    for (let i = c.inventory.length - 1; i >= 0 && left > 0; i--) {
      const e = c.inventory[i];
      if (!e || e.item !== item) continue;
      const take = Math.min(left, e.quantity);
      e.quantity -= take;
      left -= take;
      if (e.quantity <= 0) c.inventory.splice(i, 1);
      log(state, { kind: 'item', who: c.id, item, delta: -take });
    }
    if (left === 0) break;
  }
  return quantity - left;
}

/**
 * Money in or out of the given purses, in order: a gain goes whole to the first, a cost is taken from each in
 * turn until it is paid or the purses are empty. Returns what actually changed hands.
 */
export function changeMoney(ctx: EngineContext, state: GameState, holders: CharacterState[], delta: number): number {
  if (!ctx.universe.settings.money.enabled) {
    log(state, { kind: 'warning', message: 'changeMoney in a universe without money' });
    return 0;
  }
  if (delta > 0) {
    const c = holders[0];
    if (!c) return 0;
    c.money = (c.money ?? 0) + delta;
    log(state, { kind: 'money', who: c.id, delta, current: c.money });
    return delta;
  }
  let left = -delta;
  for (const c of holders) {
    const take = Math.min(left, c.money ?? 0);
    if (take <= 0) continue;
    c.money = (c.money ?? 0) - take;
    left -= take;
    log(state, { kind: 'money', who: c.id, delta: -take, current: c.money });
    if (left === 0) break;
  }
  return delta + left;
}

export function applyEffects(ctx: EngineContext, state: GameState, effects: readonly Effect[], scope: Scope = {}): void {
  for (const e of effects) {
    if (state.ending !== undefined) return;
    applyEffect(ctx, state, e, scope);
  }
  settle(ctx, state);
}

function applyEffect(ctx: EngineContext, state: GameState, e: Effect, scope: Scope): void {
  switch (e.type) {
    case 'setFlag':
      if ((state.flags[e.flag] ?? false) !== e.value) {
        state.flags[e.flag] = e.value;
        log(state, { kind: 'flag', flag: e.flag, value: e.value });
      }
      return;
    case 'changeResource':
      for (const c of targets(state, scope, e.who)) changeResource(ctx, state, c, e.resource, e.delta);
      return;
    case 'addItem': {
      const c = e.who === 'party' ? leader(state) : targets(state, scope, e.who)[0];
      if (c) addItem(ctx, state, c, e.item, e.quantity);
      return;
    }
    case 'removeItem':
      removeItem(state, e.who === 'party' ? state.party : targets(state, scope, e.who), e.item, e.quantity);
      return;
    case 'changeMoney': {
      const own = targets(state, scope, e.who === 'party' ? 'actor' : e.who);
      const holders = e.who !== 'party' ? own : e.delta > 0 ? [leader(state)] : [...own, ...state.party.filter((c) => !own.includes(c))];
      changeMoney(ctx, state, holders, e.delta);
      return;
    }
    case 'addCondition':
      for (const c of targets(state, scope, e.who)) addCondition(ctx, state, c, e.condition);
      return;
    case 'removeCondition':
      for (const c of targets(state, scope, e.who)) removeCondition(ctx, state, c, e.condition);
      return;
    case 'incrementCounter':
      if (e.who === 'party') {
        state.counters[e.counter] = (state.counters[e.counter] ?? 0) + e.by;
        log(state, { kind: 'counter', counter: e.counter, value: state.counters[e.counter] ?? 0 });
      } else {
        for (const c of targets(state, scope, e.who)) {
          c.counters[e.counter] = (c.counters[e.counter] ?? 0) + e.by;
          log(state, { kind: 'counter', counter: `${c.id}.${e.counter}`, value: c.counters[e.counter] ?? 0 });
        }
      }
      return;
    case 'passTime':
      advanceTime(ctx, state, e.minutes);
      return;
    case 'revealClue':
      setClueState(state, e.clue, e.state);
      return;
    case 'resolveClue':
      setClueState(state, e.clue, 'resolved');
      return;
    case 'progressGoal': {
      state.goals[e.goal] = (state.goals[e.goal] ?? 0) + e.amount;
      const goal = ctx.scenario.acts.flatMap((a) => a.goals).find((g) => g.id === e.goal);
      const required = goal?.type === 'counter' ? goal.required : 1;
      log(state, { kind: 'goal', goal: e.goal, progress: state.goals[e.goal] ?? 0, required });
      return;
    }
    case 'moveTo':
      enterLocation(ctx, state, e.location);
      return;
    case 'startCombat':
      startCombat(ctx, state, e.combat);
      return;
    case 'startDialogue':
      startDialogue(ctx, state, e.dialogue);
      return;
    case 'startTrade':
      startTrade(ctx, state, e.merchant);
      return;
    case 'narrate':
      log(state, e.audio !== undefined ? { kind: 'narration', text: e.text, audio: e.audio } : { kind: 'narration', text: e.text });
      return;
    case 'enemyFate': {
      const who = findCharacter(state, scope.actorId) ?? leader(state);
      const outcome = decideFate(ctx, state, e.remains, e.fate, (item, quantity) => addItem(ctx, state, who, item, quantity));
      if (outcome === 'died') log(state, { kind: 'text', text: { cs: 'Neprobral se. Rány naplocho byly víc, než unesl.', en: 'He did not come round. The blows with the flat were more than he could take.' } });
      return;
    }
    case 'clearRemains': {
      const where = e.location ?? state.locationId;
      if (state.remains) state.remains = state.remains.filter((r) => r.location !== where);
      return;
    }
    case 'endScenario':
      endScenario(ctx, state, e.ending);
      return;
    case 'script': {
      const fn = ctx.scripts.effect(e.script);
      if (!fn) {
        log(state, { kind: 'warning', message: `script not registered: ${e.script}` });
        return;
      }
      const produced = fn({ state, actorId: scope.actorId, targetId: scope.targetId, args: e.args ?? {} });
      for (const p of produced) applyEffect(ctx, state, p, scope);
      return;
    }
  }
}

export function startDialogue(ctx: EngineContext, state: GameState, dialogueId: string, clue?: string): void {
  const dialogue = ctx.dialogues.get(dialogueId);
  if (!dialogue) throw new EngineError('unknown-dialogue', `unknown dialogue ${dialogueId}`);
  state.pending = clue !== undefined ? { type: 'dialogue', dialogue: dialogueId, node: dialogue.start, clue } : { type: 'dialogue', dialogue: dialogueId, node: dialogue.start };
  enterDialogueNode(ctx, state, dialogue.start);
}

/** Opens a merchant's trade: from a clue, an effect, or a dialogue node to come back to. */
export function startTrade(ctx: EngineContext, state: GameState, merchantId: string, clue?: string, dialogue?: { dialogue: string; node: string }): void {
  const merchant = ctx.merchants.get(merchantId);
  if (!merchant) throw new EngineError('unknown-merchant', `unknown merchant ${merchantId}`);
  state.pending = { type: 'trade', merchant: merchantId, ...(clue !== undefined ? { clue } : {}), ...(dialogue ? { dialogue } : {}) };
  if (merchant.greeting !== undefined) log(state, { kind: 'text', text: merchant.greeting });
}

export function enterDialogueNode(ctx: EngineContext, state: GameState, nodeId: string): void {
  const pending = state.pending;
  if (!pending || pending.type !== 'dialogue') return;
  const dialogue = ctx.dialogues.get(pending.dialogue);
  const node = dialogue?.nodes.find((n) => n.id === nodeId);
  if (!dialogue || !node) throw new EngineError('unknown-node', `unknown dialogue node ${nodeId}`);
  pending.node = nodeId;
  log(state, { kind: 'text', text: node.text });
  applyEffects(ctx, state, node.effects, {});
}

export function startCombat(ctx: EngineContext, state: GameState, combatId: string, clue?: string): void {
  const combat = ctx.combats.get(combatId);
  if (!combat) throw new EngineError('unknown-combat', `unknown combat ${combatId}`);
  state.pending = clue !== undefined ? { type: 'combat', combat: combatId, clue } : { type: 'combat', combat: combatId };
  state.environment = [...combat.environment];
  if (combat.intro !== undefined) log(state, { kind: 'text', text: combat.intro });
  state.combat = initCombat(ctx, state, combatId);
}

export function endScenario(ctx: EngineContext, state: GameState, endingId: string): void {
  if (state.ending !== undefined) return;
  const ending = ctx.scenario.endings.find((e) => e.id === endingId);
  if (!ending) throw new EngineError('unknown-ending', `unknown ending ${endingId}`);
  state.ending = endingId;
  delete state.pending;
  delete state.combat;
  state.environment = [];
  log(state, { kind: 'ending', ending: endingId });
  for (const e of ending.effects) applyEffect(ctx, state, e, {});
}

/** Advances the clock; timed events and deadlines fire in `settle`. */
export function advanceTime(ctx: EngineContext, state: GameState, minutes: number): void {
  if (minutes <= 0) return;
  state.minutes += minutes;
  settle(ctx, state);
}

/** Picks who rolls: an explicit actor, else the best in the party, else the leader. */
export function pickRoller(ctx: EngineContext, state: GameState, check: Check, actorId: string | undefined): CharacterState {
  const explicit = findCharacter(state, actorId);
  if (explicit && !explicit.down && check.roller !== 'best') return explicit;
  if (explicit && !explicit.down && actorId !== undefined) return explicit;
  return bestRoller(ctx, state, check.skill) ?? leader(state);
}

/** Rolls a content check, logs it with its outcome text and applies the outcome effects. */
export function runCheck(ctx: EngineContext, state: GameState, check: Check, actorId: string | undefined): CheckRecord {
  const roller = pickRoller(ctx, state, check, actorId);
  const record = performCheck(ctx, state, roller, { skill: check.skill, modifiers: check.modifiers, passive: check.passive });
  const outcome = outcomeFor(check, record.degree);
  log(state, outcome.text !== undefined ? { kind: 'check', check: record, text: outcome.text } : { kind: 'check', check: record });
  if (outcome.narration !== undefined && outcome.text !== undefined) {
    log(state, { kind: 'narration', text: outcome.text, audio: outcome.narration });
  }
  applyEffects(ctx, state, outcome.effects, { actorId: roller.id });
  return record;
}

export function enterLocation(ctx: EngineContext, state: GameState, locationId: string): void {
  const location = ctx.locations.get(locationId);
  if (!location) throw new EngineError('unknown-location', `unknown location ${locationId}`);
  // Scene-long conditions end when the scene changes.
  for (const c of state.party) {
    for (const id of [...c.conditions]) {
      if (ctx.conditions.get(id)?.duration === 'scene') removeCondition(ctx, state, c, id);
    }
  }
  // Whoever was left lying knocked out comes round and is gone once the party is.
  if (state.locationId !== locationId) wakeAndLeave(state, state.locationId);
  state.locationId = locationId;
  state.noticedIn = [];
  log(state, { kind: 'move', location: locationId });
  const first = !state.visited.includes(locationId);
  if (first) {
    state.visited.push(locationId);
    if (location.narration) {
      const n = location.narration;
      log(state, n.audio !== undefined ? { kind: 'narration', text: n.text, audio: n.audio } : { kind: 'narration', text: n.text });
    }
    applyEffects(ctx, state, location.onFirstEnter, {});
    if (state.ending !== undefined) return;
  }
  applyEffects(ctx, state, location.onEnter, {});
  if (state.ending !== undefined) return;
  if (location.entryCheck) runCheck(ctx, state, { ...location.entryCheck, passive: true }, undefined);
  settle(ctx, state);
}

function goalMet(state: GameState, goal: EngineContext['scenario']['acts'][number]['goals'][number]): boolean {
  switch (goal.type) {
    case 'counter':
      return (state.goals[goal.id] ?? 0) >= goal.required;
    case 'flag':
      return state.flags[goal.flag] === true;
    case 'reach':
      return state.visited.includes(goal.location);
  }
}

/**
 * Brings derived state up to date after any change: due timed events, act
 * completion and branching, deadlines, notice checks, earned perks, party
 * defeat. Idempotent; loops until nothing more fires.
 */
export function settle(ctx: EngineContext, state: GameState): void {
  for (let guard = 0; guard < 10; guard++) {
    if (state.ending !== undefined) return;
    const before = state.log.length;

    for (const ev of ctx.scenario.timedEvents) {
      if (state.ending !== undefined) return;
      if (ev.atMinute > state.minutes || state.firedEvents.includes(ev.id)) continue;
      state.firedEvents.push(ev.id);
      if (!evaluate(ctx, state, ev.condition)) continue;
      log(state, ev.text !== undefined ? { kind: 'event', event: ev.id, text: ev.text } : { kind: 'event', event: ev.id });
      for (const e of ev.effects) applyEffect(ctx, state, e, {});
    }

    const act = ctx.scenario.acts[state.actIndex];
    if (act && !state.completedActs.includes(act.id)) {
      if (act.goals.every((g) => goalMet(state, g))) {
        state.completedActs.push(act.id);
        for (const e of act.onComplete) applyEffect(ctx, state, e, {});
        if (state.ending !== undefined) return;
        const branch = act.next.find((b) => evaluate(ctx, state, b.condition));
        if (branch) {
          const index = ctx.scenario.acts.findIndex((a) => a.id === branch.act);
          if (index < 0) throw new EngineError('unknown-act', `unknown act ${branch.act}`);
          state.actIndex = index;
          const next = ctx.scenario.acts[index];
          if (next) {
            const intro = next.intro;
            log(
              state,
              intro === undefined
                ? { kind: 'act', act: next.id }
                : intro.audio !== undefined
                  ? { kind: 'act', act: next.id, text: intro.text, audio: intro.audio }
                  : { kind: 'act', act: next.id, text: intro.text },
            );
          }
        }
      } else if (act.deadlineMinute !== undefined && state.minutes >= act.deadlineMinute && !state.deadlinesPassed.includes(act.id)) {
        state.deadlinesPassed.push(act.id);
        for (const e of act.onDeadline) applyEffect(ctx, state, e, {});
      }
    }
    if (state.ending !== undefined) return;

    earnPerks(ctx, state);
    checkPartyDefeat(ctx, state);

    if (state.log.length === before) return;
  }
}

function earnPerks(ctx: EngineContext, state: GameState): void {
  for (const c of state.party) {
    for (const perk of ctx.universe.perks) {
      if (c.perks.includes(perk.id)) continue;
      if (!perk.requirement || !evaluate(ctx, state, perk.requirement, { actorId: c.id })) continue;
      c.perks.push(perk.id);
      for (const a of perk.grantsAbilities) if (!c.abilities.includes(a)) c.abilities.push(a);
      for (const d of perk.resourceMaxDelta) {
        const r = c.resources[d.resource];
        if (!r) continue;
        r.max = Math.max(1, r.max + d.delta);
        r.current = Math.min(r.current, r.max);
      }
      log(state, { kind: 'perk', who: c.id, perk: perk.id });
      for (const e of perk.effects) applyEffect(ctx, state, e, { actorId: c.id });
    }
  }
}

/** Everyone down outside combat ends the scenario with its first failure ending. */
function checkPartyDefeat(ctx: EngineContext, state: GameState): void {
  if (state.pending?.type === 'combat') return;
  if (state.party.length === 0 || state.party.some((c) => !c.down)) return;
  const ending = ctx.scenario.endings.find((e) => e.outcome === 'failure');
  if (!ending) {
    log(state, { kind: 'warning', message: 'party defeated but the scenario has no failure ending' });
    return;
  }
  endScenario(ctx, state, ending.id);
}

/** Weighted draw from the random-event deck for a trigger. Advances the RNG. */
export function drawEvent(ctx: EngineContext, state: GameState, trigger: 'travel' | 'time' | 'rest'): string | undefined {
  const excluded = new Set(ctx.scenario.events.exclude);
  const deck = ctx.universe.events.filter(
    (e) => !excluded.has(e.id) && e.triggers.includes(trigger) && evaluate(ctx, state, e.condition),
  );
  const total = deck.reduce((s, e) => s + e.weight, 0);
  if (total === 0) return undefined;
  const r = nextRandom(state.rng);
  state.rng = r.state;
  let pick = Math.floor(r.value * total);
  for (const e of deck) {
    pick -= e.weight;
    if (pick < 0) return e.id;
  }
  return deck[deck.length - 1]?.id;
}

export function isEngineErrorCode(err: unknown, code: string): boolean {
  return err instanceof EngineError && err.code === code;
}
