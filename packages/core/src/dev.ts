import { Effect } from '@rpg-engine/content-schema';
import { triggerEvent, type ActionResult } from './actions.js';
import { finishCombat } from './combat.js';
import { findCharacter } from './condition.js';
import type { EngineContext } from './context.js';
import { EngineError, applyEffects, changeResource, log, settle } from './effects.js';
import type { GameState } from './state.js';

/**
 * The developer console's commands (docs/engine.md, "Developer console"). A line of text becomes a
 * request; running it gives a new state like any action does. Most commands are content effects, so
 * whatever content can do the console can do, and a state it touched carries `state.dev`.
 */
export type DevCommand =
  | { type: 'effects'; effects: Effect[] }
  /** Makes an act the current one without completing the acts before it. */
  | { type: 'act'; act: string }
  /** Fires a random event of the universe as travel or rest would. */
  | { type: 'event'; event: string }
  /** Everyone back on their feet with full resources. */
  | { type: 'heal' }
  /** Drops the pending dialogue, event or fight without its outcome. */
  | { type: 'free' }
  /** Ends the running fight as won: loot, the clue, `onVictory`. */
  | { type: 'win' }
  /** Queues d100 results for the next checks and attacks. */
  | { type: 'rolls'; rolls: number[] }
  /** Sets a skill or an attribute of the acting character. */
  | { type: 'stat'; kind: 'skill' | 'attribute'; id: string; value: number };

export interface DevRequest {
  command: DevCommand;
  /** The party member the command is about (`@2 money 5`); the leader when absent. */
  actorId?: string;
}

export type DevParse = { ok: true; request: DevRequest } | { ok: false; error: string };

export type DevIdKind =
  | 'location'
  | 'item'
  | 'resource'
  | 'condition'
  | 'clue'
  | 'goal'
  | 'combat'
  | 'dialogue'
  | 'merchant'
  | 'ending'
  | 'act'
  | 'event'
  | 'skill'
  | 'attribute';

/** Every id the loaded content knows, by kind: what the console checks its arguments against and completes from. */
export function devIds(ctx: EngineContext): Record<DevIdKind, string[]> {
  return {
    location: [...ctx.locations.keys()],
    item: [...ctx.items.keys()],
    resource: [...ctx.resources.keys()],
    condition: [...ctx.conditions.keys()],
    clue: [...ctx.clues.keys()],
    goal: ctx.scenario.acts.flatMap((a) => a.goals.map((g) => g.id)),
    combat: [...ctx.combats.keys()],
    dialogue: [...ctx.dialogues.keys()],
    merchant: [...ctx.merchants.keys()],
    ending: ctx.scenario.endings.map((e) => e.id),
    act: ctx.scenario.acts.map((a) => a.id),
    event: [...ctx.events.keys()],
    skill: [...ctx.skills.keys()],
    attribute: ctx.universe.attributes.map((a) => a.id),
  };
}

export interface DevCommandHelp {
  name: string;
  usage: string;
  about: string;
  /** The kind of id the first argument is, for completion and checking. */
  id?: DevIdKind;
}

/** The command list: the console's help and the source of its completion. */
export const DEV_COMMANDS: readonly DevCommandHelp[] = [
  { name: 'goto', usage: 'goto <location>', about: 'enter a location (its entry effects run)', id: 'location' },
  { name: 'act', usage: 'act <act>', about: 'make an act the current one', id: 'act' },
  { name: 'time', usage: 'time <minutes>', about: 'let time pass' },
  { name: 'flag', usage: 'flag <id> [on|off]', about: 'set a flag' },
  { name: 'counter', usage: 'counter <id> [by]', about: 'raise a party counter' },
  { name: 'clue', usage: 'clue <clue> [glimpsed|noticed|resolved]', about: 'reveal or resolve a clue', id: 'clue' },
  { name: 'goal', usage: 'goal <goal> [amount]', about: 'progress a goal', id: 'goal' },
  { name: 'give', usage: 'give <item> [n]', about: 'put an item in the inventory', id: 'item' },
  { name: 'take', usage: 'take <item> [n]', about: 'remove an item from the party', id: 'item' },
  { name: 'money', usage: 'money <±n> [party]', about: 'fill or empty the purse' },
  { name: 'res', usage: 'res <resource> <±n> [party]', about: 'change a resource', id: 'resource' },
  { name: 'cond', usage: 'cond <condition> [party]', about: 'add a condition', id: 'condition' },
  { name: 'uncond', usage: 'uncond <condition> [party]', about: 'remove a condition', id: 'condition' },
  { name: 'skill', usage: 'skill <skill> <value>', about: 'set a skill', id: 'skill' },
  { name: 'attr', usage: 'attr <attribute> <value>', about: 'set an attribute', id: 'attribute' },
  { name: 'heal', usage: 'heal', about: 'everyone up, resources full' },
  { name: 'roll', usage: 'roll <n> [n…]', about: 'the next d100 results (1 = best), "roll clear" empties the queue' },
  { name: 'talk', usage: 'talk <dialogue>', about: 'start a dialogue', id: 'dialogue' },
  { name: 'trade', usage: 'trade <merchant>', about: 'open a merchant\'s trade', id: 'merchant' },
  { name: 'fight', usage: 'fight <combat>', about: 'start a fight', id: 'combat' },
  { name: 'win', usage: 'win', about: 'win the running fight' },
  { name: 'event', usage: 'event <event>', about: 'fire a random event', id: 'event' },
  { name: 'free', usage: 'free', about: 'drop the pending dialogue, trade, event or fight' },
  { name: 'end', usage: 'end <ending>', about: 'end the scenario', id: 'ending' },
  { name: 'effect', usage: 'effect <json>', about: 'any content effect, e.g. effect {"type":"setFlag","flag":"x"}' },
];

const fail = (error: string): DevParse => ({ ok: false, error });

function int(text: string | undefined, name: string): number | string {
  if (text === undefined) return `${name} is missing`;
  if (!/^[+-]?\d+$/.test(text)) return `${name} must be a whole number, got "${text}"`;
  return Number(text);
}

/**
 * Reads one console line. `@<n>` or `@<member id>` in front names the acting party member.
 * Ids are checked against the content, so a typo fails here and not as a silent no-op.
 */
export function parseDevCommand(ctx: EngineContext, state: GameState, line: string): DevParse {
  let words = line.trim().split(/\s+/).filter((w) => w !== '');
  let actorId: string | undefined;
  if (words[0]?.startsWith('@')) {
    const ref = words[0].slice(1);
    const member = /^\d+$/.test(ref) ? state.party[Number(ref) - 1] : findCharacter(state, ref);
    if (!member) return fail(`no party member ${words[0]}; the party is ${state.party.map((c, i) => `@${i + 1} ${c.id}`).join(', ')}`);
    actorId = member.id;
    words = words.slice(1);
  }
  const [name, a, b, c] = words;
  if (name === undefined) return fail('empty command');
  const help = DEV_COMMANDS.find((h) => h.name === name);
  if (!help) return fail(`unknown command "${name}"; try help`);
  const request = (command: DevCommand): DevParse => ({ ok: true, request: actorId !== undefined ? { command, actorId } : { command } });
  if (help.id !== undefined) {
    if (a === undefined) return fail(`usage: ${help.usage}`);
    const known = devIds(ctx)[help.id];
    if (!known.includes(a)) {
      const near = known.filter((id) => id.includes(a));
      return fail(`unknown ${help.id} "${a}"; ${near.length > 0 ? `did you mean ${near.join(', ')}` : `known: ${known.join(', ') || 'none'}`}`);
    }
  }
  const who = (word: string | undefined): 'actor' | 'party' | string => (word === undefined ? 'actor' : word === 'party' ? 'party' : `expected "party", got "${word}"`);
  const effect = (raw: Record<string, unknown>): DevParse => {
    const parsed = Effect.safeParse(raw);
    return parsed.success ? request({ type: 'effects', effects: [parsed.data] }) : fail(parsed.error.issues.map((i) => `${i.path.join('.') || 'effect'}: ${i.message}`).join('; '));
  };
  const amount = (word: string | undefined, label: string, otherwise?: number): number | string => (word === undefined && otherwise !== undefined ? otherwise : int(word, label));
  const whoOf = (word: string | undefined): DevParse | 'actor' | 'party' => {
    const w = who(word);
    return w === 'actor' || w === 'party' ? w : fail(w);
  };

  switch (name) {
    case 'goto':
      return effect({ type: 'moveTo', location: a });
    case 'act':
      return request({ type: 'act', act: a! });
    case 'time': {
      const n = int(a, 'minutes');
      return typeof n === 'string' ? fail(n) : effect({ type: 'passTime', minutes: n });
    }
    case 'flag':
      if (a === undefined) return fail(`usage: ${help.usage}`);
      if (b !== undefined && b !== 'on' && b !== 'off') return fail(`expected on or off, got "${b}"`);
      return effect({ type: 'setFlag', flag: a, value: b !== 'off' });
    case 'counter': {
      if (a === undefined) return fail(`usage: ${help.usage}`);
      const n = amount(b, 'by', 1);
      return typeof n === 'string' ? fail(n) : effect({ type: 'incrementCounter', counter: a, by: n, who: 'party' });
    }
    case 'clue':
      if (b !== undefined && b !== 'glimpsed' && b !== 'noticed' && b !== 'resolved') return fail(`expected glimpsed, noticed or resolved, got "${b}"`);
      return effect(b === 'resolved' ? { type: 'resolveClue', clue: a } : { type: 'revealClue', clue: a, state: b ?? 'noticed' });
    case 'goal': {
      const n = amount(b, 'amount', 1);
      return typeof n === 'string' ? fail(n) : effect({ type: 'progressGoal', goal: a, amount: n });
    }
    case 'give':
    case 'take': {
      const n = amount(b, 'n', 1);
      if (typeof n === 'string') return fail(n);
      return effect(name === 'give' ? { type: 'addItem', item: a, quantity: n, who: 'actor' } : { type: 'removeItem', item: a, quantity: n, who: actorId !== undefined ? 'actor' : 'party' });
    }
    case 'money': {
      const n = int(a, 'the amount');
      const w = whoOf(b);
      if (typeof n === 'string') return fail(n);
      if (typeof w !== 'string') return w;
      if (!ctx.universe.settings.money.enabled) return fail('this universe has no money');
      return effect({ type: 'changeMoney', delta: n, who: w });
    }
    case 'res': {
      const n = int(b, 'the amount');
      const w = whoOf(c);
      if (typeof n === 'string') return fail(n);
      return typeof w !== 'string' ? w : effect({ type: 'changeResource', resource: a, delta: n, who: w });
    }
    case 'cond':
    case 'uncond': {
      const w = whoOf(b);
      return typeof w !== 'string' ? w : effect({ type: name === 'cond' ? 'addCondition' : 'removeCondition', condition: a, who: w });
    }
    case 'skill':
    case 'attr': {
      const n = int(b, 'the value');
      if (typeof n === 'string') return fail(n);
      if (n < 0) return fail('the value cannot be negative');
      return request({ type: 'stat', kind: name === 'skill' ? 'skill' : 'attribute', id: a!, value: n });
    }
    case 'heal':
      return request({ type: 'heal' });
    case 'roll': {
      if (a === 'clear') return request({ type: 'rolls', rolls: [] });
      const rolls = words.slice(1).map((w) => int(w, 'a roll'));
      const bad = rolls.find((r) => typeof r === 'string' || r < 1 || r > 100);
      if (rolls.length === 0 || bad !== undefined) return fail(typeof bad === 'string' ? bad : 'rolls are whole numbers 1..100');
      return request({ type: 'rolls', rolls: rolls as number[] });
    }
    case 'talk':
      return effect({ type: 'startDialogue', dialogue: a });
    case 'trade':
      return effect({ type: 'startTrade', merchant: a });
    case 'fight':
      return effect({ type: 'startCombat', combat: a });
    case 'win':
      return request({ type: 'win' });
    case 'event':
      return request({ type: 'event', event: a! });
    case 'free':
      return request({ type: 'free' });
    case 'end':
      return effect({ type: 'endScenario', ending: a });
    case 'effect': {
      const json = line.slice(line.indexOf('effect') + 'effect'.length).trim();
      let raw: unknown;
      try {
        raw = JSON.parse(json);
      } catch {
        return fail('the effect is not valid JSON');
      }
      const list = Array.isArray(raw) ? raw : [raw];
      const effects: Effect[] = [];
      for (const one of list) {
        const parsed = Effect.safeParse(one);
        if (!parsed.success) return fail(parsed.error.issues.map((i) => `${i.path.join('.') || 'effect'}: ${i.message}`).join('; '));
        effects.push(parsed.data);
      }
      return request({ type: 'effects', effects });
    }
  }
  return fail(`unknown command "${name}"`);
}

/**
 * Lines the typed text could become: command names for the first word, ids of the right kind for
 * the first argument. Ids that start with the typed text come before ids that only contain it.
 */
export function completeDevCommand(ctx: EngineContext, line: string): string[] {
  const actor = /^\s*(@\S+\s+)/.exec(line)?.[1] ?? '';
  const rest = line.slice(line.indexOf(actor) + actor.length).replace(/^\s+/, '');
  const space = rest.search(/\s/);
  if (space < 0) return DEV_COMMANDS.filter((h) => h.name.startsWith(rest)).map((h) => `${actor}${h.name} `);
  const name = rest.slice(0, space);
  const arg = rest.slice(space).trim();
  const kind = DEV_COMMANDS.find((h) => h.name === name)?.id;
  if (kind === undefined || /\s/.test(arg)) return [];
  const ids = devIds(ctx)[kind];
  return [...ids.filter((id) => id.startsWith(arg)), ...ids.filter((id) => !id.startsWith(arg) && id.includes(arg))].map((id) => `${actor}${name} ${id}`);
}

/** Runs a console request on a copy of the state, marks the copy as touched and returns it with what it logged. */
export function runDevCommand(ctx: EngineContext, input: GameState, request: DevRequest): ActionResult {
  const state = structuredClone(input);
  const from = state.log.length;
  const dev = (state.dev ??= {});
  const actor = findCharacter(state, request.actorId) ?? state.party.find((c) => !c.down) ?? state.party[0];
  const command = request.command;
  switch (command.type) {
    case 'effects':
      if (state.ending !== undefined) throw new EngineError('ended', 'the scenario has ended');
      applyEffects(ctx, state, command.effects, request.actorId !== undefined ? { actorId: request.actorId } : {});
      break;
    case 'act': {
      const index = ctx.scenario.acts.findIndex((a) => a.id === command.act);
      const act = ctx.scenario.acts[index];
      if (!act) throw new EngineError('unknown-act', `unknown act ${command.act}`);
      state.actIndex = index;
      log(state, act.intro === undefined ? { kind: 'act', act: act.id } : { kind: 'act', act: act.id, text: act.intro.text });
      settle(ctx, state);
      break;
    }
    case 'event':
      if (state.pending) throw new EngineError('pending', `resolve the pending ${state.pending.type} first (or "free")`);
      triggerEvent(ctx, state, command.event);
      break;
    case 'heal':
      for (const c of state.party) {
        c.down = false;
        for (const [id, r] of Object.entries(c.resources)) changeResource(ctx, state, c, id, r.max - r.current);
      }
      break;
    case 'free':
      delete state.pending;
      delete state.combat;
      state.environment = [];
      break;
    case 'win':
      if (!state.combat) throw new EngineError('no-combat', 'no fight is running');
      finishCombat(ctx, state, 'victory');
      break;
    case 'rolls':
      if (command.rolls.length === 0) delete dev.rolls;
      else dev.rolls = [...(dev.rolls ?? []), ...command.rolls];
      break;
    case 'stat':
      if (!actor) throw new EngineError('no-party', 'the party is empty');
      if (command.kind === 'skill') {
        actor.skills[command.id] = command.value;
        log(state, { kind: 'skill', who: actor.id, skill: command.id, value: command.value });
      } else {
        actor.attributes[command.id] = command.value;
      }
      break;
  }
  return { state, events: state.log.slice(from) };
}
