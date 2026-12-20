import type { Clue, LocalizedText, Option } from '@rpg-engine/content-schema';
import { createCharacter } from './character.js';
import { CUSTOM_ARCHETYPE, type CharacterSheet } from './creation.js';
import { itemSlot } from '@rpg-engine/content-schema';
import { slotOf } from './equipment.js';
import { unload } from './ammo.js';
import { evaluate } from './condition.js';
import type { EngineContext } from './context.js';
import {
  EngineError,
  addItem,
  advanceTime,
  applyEffects,
  enterDialogueNode,
  enterLocation,
  drawEvent,
  leader,
  log,
  removeItem,
  runCheck,
  setClueState,
  openClueRecord,
  extendClueRecord,
  startCombat,
  startDialogue,
  startTrade,
} from './effects.js';
import { isSuccess, performCheck } from './check.js';
import { bestRoller } from './character.js';
import { findCharacter } from './condition.js';
import { seedFromString } from './rng.js';
import { useAbilityNow } from './combat.js';
import { findClue } from './remains.js';
import type { GameState, LogEntry } from './state.js';

export interface ActionResult {
  state: GameState;
  /** Log entries this action added, in order. */
  events: LogEntry[];
}

export interface PartyMember {
  archetype: string;
  name?: LocalizedText | undefined;
  main?: boolean | undefined;
  controlled?: 'player' | 'story' | undefined;
  /** The player's changes to the archetype from character creation. */
  sheet?: CharacterSheet | undefined;
}

export interface StartOptions {
  party: PartyMember[];
  seed?: string | undefined;
  /** Campaign the game belongs to; `continueCampaign` moves it to the next scenario. */
  campaignId?: string | undefined;
  /** The campaign's rules for its party (`campaign.party`); `start` refuses a party that breaks them. */
  partyRule?: PartyRule | undefined;
}

/** What a campaign asks of its party: the shape of `campaign.party` in the content schema. */
export interface PartyRule {
  mode: 'open' | 'archetypes' | 'fixed';
  members: string[];
}

/** Whether the player changed anything on the sheet. */
function untouched(sheet: CharacterSheet | undefined): boolean {
  return Object.values(sheet ?? {}).every((v) => v === undefined || (typeof v === 'object' && v !== null && !Array.isArray(v) ? Object.keys(v).length === 0 : Array.isArray(v) && v.length === 0));
}

/**
 * The first thing about a party that breaks the campaign's rule, or nothing. The creation
 * screen never lets such a party through; this keeps a save editor or another client honest.
 */
export function partyRuleBreach(rule: PartyRule, party: PartyMember[]): string | undefined {
  const ids = party.map((m) => m.archetype);
  const twice = ids.find((id, i) => id !== CUSTOM_ARCHETYPE && ids.indexOf(id) !== i);
  if (twice !== undefined) return `archetype ${twice} is in the party twice`;
  for (const id of rule.members) {
    const member = party.find((m) => m.archetype === id);
    if (!member) return `the campaign's member ${id} is missing`;
    if (!untouched(member.sheet)) return `the campaign's member ${id} cannot be changed`;
  }
  if (rule.mode === 'fixed' && party.length !== rule.members.length) return "a fixed party holds the campaign's members and nobody else";
  if (rule.mode !== 'open') {
    if (ids.includes(CUSTOM_ARCHETYPE)) return 'this campaign takes no custom character';
    const changed = party.find((m) => !untouched(m.sheet));
    if (changed) return `${changed.archetype} plays as written in this campaign`;
  }
  return undefined;
}

function finish(state: GameState, from: number): ActionResult {
  return { state, events: state.log.slice(from) };
}

function requireLive(state: GameState): void {
  if (state.ending !== undefined) throw new EngineError('ended', 'the scenario has ended');
}

function requireFree(state: GameState): void {
  requireLive(state);
  if (state.pending) throw new EngineError('pending', `resolve the pending ${state.pending.type} first`);
}

/** Creates a new game. Deterministic for a given seed and party. */
export function start(ctx: EngineContext, opts: StartOptions): ActionResult {
  const { scenario } = ctx;
  if (opts.party.length < scenario.partySize.min || opts.party.length > scenario.partySize.max) {
    throw new EngineError('party-size', `party size must be ${scenario.partySize.min}..${scenario.partySize.max}`);
  }
  const breach = opts.partyRule ? partyRuleBreach(opts.partyRule, opts.party) : undefined;
  if (breach !== undefined) throw new EngineError('party-rule', breach);
  const state = blankState(ctx, opts.seed);
  if (opts.campaignId !== undefined) state.campaignId = opts.campaignId;
  const hasMain = opts.party.some((m) => m.main);
  state.party = opts.party.map((m, i) => {
    const archetype = ctx.archetypes.get(m.archetype);
    if (!archetype) throw new EngineError('unknown-archetype', `unknown archetype ${m.archetype}`);
    return createCharacter(ctx, archetype, {
      id: `c${i + 1}`,
      name: m.name,
      main: m.main ?? (!hasMain && i === 0),
      controlled: m.controlled,
      sheet: m.sheet,
    });
  });
  openScenario(ctx, state);
  return finish(state, 0);
}

/** A state at minute zero of the scenario, with nothing in it yet. */
export function blankState(ctx: EngineContext, seed = `${ctx.scenario.id}-${Date.now()}`): GameState {
  return {
    version: 1,
    universeId: ctx.universe.id,
    scenarioId: ctx.scenario.id,
    history: [],
    seed,
    rng: seedFromString(seed),
    minutes: 0,
    actIndex: 0,
    locationId: ctx.scenario.startLocation,
    party: [],
    flags: {},
    counters: {},
    clues: {},
    goals: {},
    visited: [],
    noticedIn: [],
    firedEvents: [],
    completedActs: [],
    deadlinesPassed: [],
    environment: [],
    log: [],
  };
}

/** Logs the first act's intro and enters the start location. */
export function openScenario(ctx: EngineContext, state: GameState): void {
  const act = ctx.scenario.acts[0];
  if (act) {
    const intro = act.intro;
    log(
      state,
      intro === undefined
        ? { kind: 'act', act: act.id }
        : intro.audio !== undefined
          ? { kind: 'act', act: act.id, text: intro.text, audio: intro.audio }
          : { kind: 'act', act: act.id, text: intro.text },
    );
  }
  enterLocation(ctx, state, ctx.scenario.startLocation);
}

/** Moves through an exit of the current location, paying its time and risking a random event. */
export function travel(ctx: EngineContext, input: GameState, to: string): ActionResult {
  const state = structuredClone(input);
  const from = state.log.length;
  requireFree(state);
  const here = ctx.locations.get(state.locationId);
  const exit = here?.exits.find((e) => e.to === to);
  if (!here || !exit) throw new EngineError('no-exit', `no exit to ${to}`);
  if (!evaluate(ctx, state, exit.condition)) throw new EngineError('locked', `the exit to ${to} is locked`);
  const target = ctx.locations.get(to);
  if (!target) throw new EngineError('unknown-location', `unknown location ${to}`);
  if (target.kind === 'place' && !actLocations(ctx, state).includes(to)) {
    throw new EngineError('unavailable', `${to} is not available in this act`);
  }

  advanceTime(ctx, state, exit.costMinutes);
  if (state.ending !== undefined) return finish(state, from);
  enterLocation(ctx, state, to);
  if (state.ending !== undefined) return finish(state, from);

  const betweenPlaces = here.kind === 'place' && target.kind === 'place';
  const chance = exit.eventChance ?? (betweenPlaces ? ctx.universe.settings.combat.travelEventChance : 0);
  if (chance > 0) {
    const roll = rollPercent(state);
    if (roll <= chance) {
      const eventId = drawEvent(ctx, state, 'travel');
      if (eventId !== undefined) triggerEvent(ctx, state, eventId);
    }
  }
  return finish(state, from);
}

function rollPercent(state: GameState): number {
  // Same stream as the dice so that saves replay.
  const t = (state.rng + 0x6d2b79f5) | 0;
  let r = Math.imul(t ^ (t >>> 15), 1 | t);
  r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
  state.rng = t;
  return 1 + Math.floor((((r ^ (r >>> 14)) >>> 0) / 4294967296) * 100);
}

/** Places on the act map right now: listed by the act and discovered. */
export function actLocations(ctx: EngineContext, state: GameState): string[] {
  const act = ctx.scenario.acts[state.actIndex];
  if (!act) return [];
  return act.locations.filter((id) => evaluate(ctx, state, ctx.locations.get(id)?.discoveredIf));
}

export function triggerEvent(ctx: EngineContext, state: GameState, eventId: string): void {
  const event = ctx.events.get(eventId);
  if (!event) return;
  const inter = event.interaction;
  switch (inter.type) {
    case 'describe':
      log(state, { kind: 'event', event: eventId, text: inter.text });
      applyEffects(ctx, state, inter.effects, {});
      return;
    case 'check':
      log(state, inter.text !== undefined ? { kind: 'event', event: eventId, text: inter.text } : { kind: 'event', event: eventId });
      runCheck(ctx, state, inter.check, undefined);
      return;
    case 'choice':
      log(state, inter.text !== undefined ? { kind: 'event', event: eventId, text: inter.text } : { kind: 'event', event: eventId });
      state.pending = { type: 'event', event: eventId };
      return;
    case 'dialogue':
      log(state, { kind: 'event', event: eventId });
      startDialogue(ctx, state, inter.dialogue);
      return;
    case 'trade':
      log(state, { kind: 'event', event: eventId });
      startTrade(ctx, state, inter.merchant);
      return;
    case 'combat':
      log(state, inter.text !== undefined ? { kind: 'event', event: eventId, text: inter.text } : { kind: 'event', event: eventId });
      startCombat(ctx, state, inter.combat);
      return;
  }
}

/** The clue still has its one more go: it names what allows it and has not used it. */
export function clueRetryLeft(state: GameState, clue: Clue): boolean {
  return clue.retryIf !== undefined && !(state.retried ?? []).includes(clue.id);
}

/** The party has looked at the clue and found all there is for them: it shows as done. */
export function clueSpent(state: GameState, clue: Clue): boolean {
  return (state.exhausted ?? []).includes(clue.id) && !clueRetryLeft(state, clue);
}

/**
 * Where the party stands with a clue (06 "Searching a place"): `look` until its notice roll has
 * found it (a first look, or one more go after a glimpse or a miss), then `act` on its interaction.
 */
export function cluePhase(state: GameState, clue: Clue): 'look' | 'act' {
  const s = state.clues[clue.id];
  return clue.notice && (s === undefined || s === 'glimpsed') ? 'look' : 'act';
}

/** Whether a clue of the current location can be engaged right now. */
export function clueAvailable(ctx: EngineContext, state: GameState, clueId: string): boolean {
  const found = findClue(ctx, state, clueId);
  if (!found || found.locationId !== state.locationId) return false;
  const { clue } = found;
  if (!evaluate(ctx, state, clue.visibleIf)) return false;
  const s = state.clues[clueId];
  if (s === 'resolved' && !clue.repeatable) return false;
  if ((state.exhausted ?? []).includes(clueId)) return clueRetryLeft(state, clue) && evaluate(ctx, state, clue.retryIf);
  return true;
}

const NOTHING_MORE: LocalizedText = { cs: 'Nic zvláštního.', en: 'Nothing out of the ordinary.' };

/** Marks a clue as looked at and come up short; a second go uses up its retry. */
function spend(state: GameState, clueId: string): void {
  const list = (state.exhausted ??= []);
  if (!list.includes(clueId)) list.push(clueId);
}

/** Opens one more go at a spent clue: it is no longer spent, and its retry is used. */
function retry(state: GameState, clueId: string): void {
  if (!(state.exhausted ?? []).includes(clueId)) return;
  state.exhausted = state.exhausted!.filter((id) => id !== clueId);
  (state.retried ??= []).push(clueId);
}

/**
 * The look at a clue with a notice roll: a miss tells what anyone sees, a partial roll tells more
 * and that something is still missed, a success finds the clue. A found clue that only describes
 * is told at once; any other shows its note and waits for the party to act on it.
 */
function lookAt(ctx: EngineContext, state: GameState, clue: Clue, actorId?: string): boolean {
  const notice = clue.notice!;
  const roller = (actorId !== undefined ? findCharacter(state, actorId) : undefined) ?? bestRoller(ctx, state, notice.skill) ?? leader(state);
  const record = performCheck(ctx, state, roller, {
    skill: notice.skill,
    modifiers: notice.difficulty !== 0 ? [{ label: { cs: 'Obtížnost', en: 'Difficulty' }, value: notice.difficulty }] : [],
  });
  if (record.degree === 'partial') {
    log(state, { kind: 'check', check: record, text: notice.glimpsedText ?? notice.missedText ?? NOTHING_MORE });
    setClueState(state, clue.id, 'glimpsed');
    spend(state, clue.id);
    return false;
  }
  if (!isSuccess(record.degree)) {
    log(state, { kind: 'check', check: record, text: notice.missedText ?? NOTHING_MORE });
    spend(state, clue.id);
    return false;
  }
  log(state, { kind: 'check', check: record });
  setClueState(state, clue.id, 'noticed');
  const inter = clue.interaction;
  if (inter.type === 'describe') return true;
  if ((inter.type === 'choice' || inter.type === 'check' || inter.type === 'combat') && inter.text !== undefined) log(state, { kind: 'text', text: inter.text });
  return false;
}

/**
 * Engages a clue: describe, check, dialogue or combat. A `choice` clue is a
 * menu the UI renders from `view`; its options go through `choose`.
 */
export function interact(ctx: EngineContext, input: GameState, clueId: string, actorId?: string): ActionResult {
  const state = structuredClone(input);
  const from = state.log.length;
  requireFree(state);
  if (!clueAvailable(ctx, state, clueId)) throw new EngineError('unavailable', `clue ${clueId} is not available`);
  const { clue } = findClue(ctx, state, clueId)!;
  const inter = clue.interaction;
  const look = cluePhase(state, clue) === 'look';
  if (inter.type === 'choice' && !look) return finish(state, from);

  const started = state.minutes;
  retry(state, clueId);
  if (look && !lookAt(ctx, state, clue, actorId)) {
    openClueRecord(state, clueId, from, started);
    return finish(state, from);
  }
  advanceTime(ctx, state, clue.costMinutes);
  if (state.ending !== undefined) return finish(state, from);

  switch (inter.type) {
    case 'describe':
      log(state, { kind: 'text', text: inter.text });
      applyEffects(ctx, state, inter.effects, { actorId });
      if (!clue.repeatable) setClueState(state, clueId, 'resolved');
      break;
    case 'check': {
      if (inter.text !== undefined) log(state, { kind: 'text', text: inter.text });
      const record = runCheck(ctx, state, inter.check, actorId);
      if (isSuccess(record.degree) && !clue.repeatable) setClueState(state, clueId, 'resolved');
      // A failed check closes the clue only when it names a way back; otherwise the party may try again.
      else if (!isSuccess(record.degree) && clue.retryIf !== undefined) spend(state, clueId);
      break;
    }
    case 'dialogue':
      startDialogue(ctx, state, inter.dialogue, clueId);
      break;
    case 'trade':
      startTrade(ctx, state, inter.merchant, clueId);
      break;
    case 'combat':
      if (inter.text !== undefined) log(state, { kind: 'text', text: inter.text });
      startCombat(ctx, state, inter.combat, clueId);
      break;
  }
  openClueRecord(state, clueId, from, started);
  return finish(state, from);
}

function optionsOf(ctx: EngineContext, state: GameState, source: { clue?: string | undefined; event?: string | undefined }): { options: Option[]; clue?: string } {
  if (source.clue !== undefined) {
    if (!clueAvailable(ctx, state, source.clue)) throw new EngineError('unavailable', `clue ${source.clue} is not available`);
    const looked = findClue(ctx, state, source.clue)?.clue;
    if (looked && cluePhase(state, looked) === 'look') throw new EngineError('unavailable', `clue ${source.clue} has not been looked at`);
    const inter = findClue(ctx, state, source.clue)!.clue.interaction;
    if (inter.type !== 'choice') throw new EngineError('not-a-choice', `clue ${source.clue} is not a choice`);
    return { options: inter.options, clue: source.clue };
  }
  if (source.event !== undefined) {
    if (state.pending?.type !== 'event' || state.pending.event !== source.event) {
      throw new EngineError('no-event', `event ${source.event} is not pending`);
    }
    const inter = ctx.events.get(source.event)?.interaction;
    if (!inter || inter.type !== 'choice') throw new EngineError('not-a-choice', `event ${source.event} is not a choice`);
    return { options: inter.options };
  }
  throw new EngineError('bad-input', 'choose needs a clue or an event');
}

/** Picks an option of a choice clue or of the pending event. */
export function choose(
  ctx: EngineContext,
  input: GameState,
  source: { clue?: string | undefined; event?: string | undefined },
  optionId: string,
  actorId?: string,
): ActionResult {
  const state = structuredClone(input);
  const from = state.log.length;
  requireLive(state);
  if (source.clue !== undefined && state.pending) throw new EngineError('pending', `resolve the pending ${state.pending.type} first`);
  const { options, clue: clueId } = optionsOf(ctx, state, source);
  const option = options.find((o) => o.id === optionId);
  if (!option) throw new EngineError('unknown-option', `unknown option ${optionId}`);
  if (!evaluate(ctx, state, option.condition, { actorId })) throw new EngineError('unavailable', `option ${optionId} is not available`);

  if (source.event !== undefined) delete state.pending;
  const clue = clueId !== undefined ? findClue(ctx, state, clueId)?.clue : undefined;
  const started = state.minutes;
  advanceTime(ctx, state, (clue?.costMinutes ?? 0) + option.costMinutes);
  if (state.ending !== undefined) return finish(state, from);

  if (option.text !== undefined) log(state, { kind: 'text', text: option.text });
  let resolved = true;
  if (option.check) {
    const record = runCheck(ctx, state, option.check, actorId);
    resolved = isSuccess(record.degree);
  }
  if (state.ending === undefined) applyEffects(ctx, state, option.effects, { actorId });
  if (clue && clueId !== undefined && resolved && !clue.repeatable) setClueState(state, clueId, 'resolved');
  if (clueId !== undefined) openClueRecord(state, clueId, from, started);
  return finish(state, from);
}

/** Picks an option in the pending dialogue; a check decides between `next` and `nextOnFailure`. */
export function dialogueChoose(ctx: EngineContext, input: GameState, optionIndex: number, actorId?: string): ActionResult {
  const state = structuredClone(input);
  const from = state.log.length;
  requireLive(state);
  const pending = state.pending;
  if (!pending || pending.type !== 'dialogue') throw new EngineError('no-dialogue', 'no dialogue is open');
  const dialogue = ctx.dialogues.get(pending.dialogue);
  const node = dialogue?.nodes.find((n) => n.id === pending.node);
  const option = node?.options[optionIndex];
  if (!option) throw new EngineError('unknown-option', `no dialogue option ${optionIndex}`);
  if (!evaluate(ctx, state, option.condition, { actorId })) throw new EngineError('unavailable', 'option is not available');

  let next = option.next;
  let passed = true;
  if (option.check) {
    const record = runCheck(ctx, state, option.check, actorId);
    passed = isSuccess(record.degree);
    if (!passed) next = option.nextOnFailure ?? option.next;
  }
  if (state.ending === undefined) applyEffects(ctx, state, option.effects, { actorId });
  // An effect may have opened something of its own (a fight); then the option's way on is dropped.
  if (state.ending === undefined && state.pending === pending) {
    if (option.trade !== undefined && passed) startTrade(ctx, state, option.trade, pending.clue, { dialogue: pending.dialogue, node: pending.node });
    else if (next === 'end') closeDialogue(state);
    else enterDialogueNode(ctx, state, next);
  }
  extendClueRecord(state, pending.clue);
  return finish(state, from);
}

/** Leaves the dialogue; used for nodes without options. */
export function endDialogue(_ctx: EngineContext, input: GameState): ActionResult {
  const state = structuredClone(input);
  const from = state.log.length;
  if (state.pending?.type !== 'dialogue') throw new EngineError('no-dialogue', 'no dialogue is open');
  const clue = state.pending.clue;
  closeDialogue(state);
  extendClueRecord(state, clue);
  return finish(state, from);
}

function closeDialogue(state: GameState): void {
  const pending = state.pending;
  if (!pending || pending.type !== 'dialogue') return;
  delete state.pending;
  if (pending.clue !== undefined) {
    const found = state.clues[pending.clue];
    if (found !== 'resolved') setClueState(state, pending.clue, 'resolved');
  }
}

/** Uses an ability outside combat. In combat use `combatAbility`. */
export function useAbility(ctx: EngineContext, input: GameState, actorId: string, abilityId: string, targetId?: string): ActionResult {
  const state = structuredClone(input);
  const from = state.log.length;
  requireFree(state);
  const actor = findCharacter(state, actorId);
  if (!actor) throw new EngineError('unknown-character', `unknown character ${actorId}`);
  useAbilityNow(ctx, state, actor, abilityId, targetId, 'exploration');
  return finish(state, from);
}

/** Uses a consumable from a character's inventory on themselves or another party member. */
export function useItem(ctx: EngineContext, input: GameState, ownerId: string, itemId: string, targetId?: string): ActionResult {
  const state = structuredClone(input);
  const from = state.log.length;
  requireLive(state);
  if (state.pending?.type === 'combat') throw new EngineError('pending', 'not during combat yet');
  const owner = findCharacter(state, ownerId);
  if (!owner) throw new EngineError('unknown-character', `unknown character ${ownerId}`);
  const item = ctx.items.get(itemId);
  if (!item) throw new EngineError('unknown-item', `unknown item ${itemId}`);
  if (!item.consumable) throw new EngineError('not-consumable', `${itemId} cannot be used`);
  if (removeItem(state, [owner], itemId, 1) === 0) throw new EngineError('no-item', `${ownerId} has no ${itemId}`);
  applyEffects(ctx, state, item.consumable.effects, { actorId: targetId ?? ownerId, targetId: targetId ?? ownerId });
  return finish(state, from);
}

/**
 * Wears an item or puts it away. Each slot holds one item (`itemSlot`): wearing a second
 * weapon of the same kind or a second armour puts the first one into the pack, as in drd-game.
 */
export function equip(ctx: EngineContext, input: GameState, ownerId: string, itemId: string, equipped: boolean): ActionResult {
  const state = structuredClone(input);
  const from = state.log.length;
  requireLive(state);
  const owner = findCharacter(state, ownerId);
  if (!owner) throw new EngineError('unknown-character', `unknown character ${ownerId}`);
  const entry = owner.inventory.find((e) => e.item === itemId && e.equipped === equipped) ?? owner.inventory.find((e) => e.item === itemId);
  if (!entry) throw new EngineError('no-item', `${ownerId} has no ${itemId}`);
  if (equipped) {
    const item = ctx.items.get(itemId);
    const slot = item ? itemSlot(item) : undefined;
    if (!slot) throw new EngineError('not-equippable', `${itemId} cannot be equipped`);
    for (const e of owner.inventory) if (e !== entry && e.equipped && slotOf(ctx, e.item) === slot) e.equipped = false;
  }
  entry.equipped = equipped;
  return finish(state, from);
}

/** Leaves an item behind. It is gone: nothing tracks the floor of a location. */
export function dropItem(ctx: EngineContext, input: GameState, ownerId: string, itemId: string, quantity = 1): ActionResult {
  const state = structuredClone(input);
  const from = state.log.length;
  requireLive(state);
  if (state.pending?.type === 'combat') throw new EngineError('pending', 'not during combat');
  const owner = findCharacter(state, ownerId);
  if (!owner) throw new EngineError('unknown-character', `unknown character ${ownerId}`);
  if (!ctx.items.has(itemId)) throw new EngineError('unknown-item', `unknown item ${itemId}`);
  unload(ctx, owner, itemId);
  if (removeItem(state, [owner], itemId, quantity) === 0) throw new EngineError('no-item', `${ownerId} has no ${itemId}`);
  return finish(state, from);
}

/** Hands an item from one party member to another. */
export function giveItem(ctx: EngineContext, input: GameState, fromId: string, toId: string, itemId: string, quantity = 1): ActionResult {
  const state = structuredClone(input);
  const from = state.log.length;
  requireLive(state);
  const giver = findCharacter(state, fromId);
  const receiver = findCharacter(state, toId);
  if (!giver || !receiver) throw new EngineError('unknown-character', 'unknown character');
  unload(ctx, giver, itemId);
  const moved = removeItem(state, [giver], itemId, quantity);
  if (moved === 0) throw new EngineError('no-item', `${fromId} has no ${itemId}`);
  addItem(ctx, state, receiver, itemId, moved);
  return finish(state, from);
}

