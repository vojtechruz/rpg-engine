import type { Clue, Exit, Location, LocalizedAsset, LocalizedText, Option } from '@rpg-engine/content-schema';
import { actLocations, clueAvailable } from './actions.js';
import { previewCheck, type CheckPreview } from './check.js';
import { evaluate, shortfall, type Shortfall } from './condition.js';
import type { EngineContext } from './context.js';
import { pickRoller } from './effects.js';
import type { ClueState, GameState } from './state.js';

/** How a clue shows on the location image. */
export type ClueDisplay = 'hidden' | 'glimpsed' | 'available' | 'resolved';

export interface ClueView {
  clue: Clue;
  display: ClueDisplay;
  state: ClueState | undefined;
  /** Shown instead of the label for a glimpsed clue. */
  glimpsedText?: LocalizedText | undefined;
}

export interface ExitView {
  exit: Exit;
  target: Location;
  open: boolean;
  /** The party has been there: the exit shows the place as they know it. */
  visited: boolean;
  /** Locked exits with text stay visible; others are hidden. */
  lockedText?: LocalizedText | undefined;
}

export interface LocationView {
  location: Location;
  clues: ClueView[];
  exits: ExitView[];
}

export function locationView(ctx: EngineContext, state: GameState): LocationView {
  const location = ctx.locations.get(state.locationId);
  if (!location) throw new Error(`unknown location ${state.locationId}`);
  const show = ctx.universe.settings.showGlimpsedClues;
  const places = actLocations(ctx, state);

  const clues: ClueView[] = [];
  for (const clue of location.clues) {
    const s = state.clues[clue.id];
    if (!evaluate(ctx, state, clue.visibleIf)) continue;
    if (s === 'resolved' && !clue.repeatable) {
      clues.push({ clue, display: 'resolved', state: s });
    } else if (clueAvailable(ctx, state, clue.id)) {
      clues.push({ clue, display: 'available', state: s });
    } else if (s === 'glimpsed' && show) {
      clues.push({ clue, display: 'glimpsed', state: s, glimpsedText: clue.notice?.glimpsedText });
    }
  }

  const exits: ExitView[] = [];
  for (const exit of location.exits) {
    const target = ctx.locations.get(exit.to);
    if (!target) continue;
    if (target.kind === 'place' && !places.includes(exit.to)) continue;
    const open = evaluate(ctx, state, exit.condition);
    if (!open && exit.lockedText === undefined) continue;
    const visited = state.visited.includes(exit.to);
    exits.push(open ? { exit, target, open, visited } : { exit, target, open, visited, lockedText: exit.lockedText });
  }
  return { location, clues, exits };
}

export interface OptionView {
  option: Option;
  available: boolean;
  unavailableText?: LocalizedText | undefined;
  /** What the party is short of, when the failed condition comes down to one nameable thing. */
  shortfall?: Shortfall | undefined;
  /** Present when the option has a check: who would roll and with what odds. */
  check?: CheckPreview | undefined;
  costMinutes: number;
}

/** Options of a choice clue or of the pending choice event, with availability and odds. */
export function optionsView(
  ctx: EngineContext,
  state: GameState,
  source: { clue?: string | undefined; event?: string | undefined },
  actorId?: string,
): { text?: LocalizedText | undefined; options: OptionView[] } {
  let options: Option[] = [];
  let text: LocalizedText | undefined;
  let clueCost = 0;
  if (source.clue !== undefined) {
    const found = ctx.clues.get(source.clue);
    if (found && found.clue.interaction.type === 'choice') {
      options = found.clue.interaction.options;
      text = found.clue.interaction.text;
      clueCost = found.clue.costMinutes;
    }
  } else if (source.event !== undefined) {
    const inter = ctx.events.get(source.event)?.interaction;
    if (inter && inter.type === 'choice') {
      options = inter.options;
      text = inter.text;
    }
  }
  const views: OptionView[] = [];
  for (const option of options) {
    const available = evaluate(ctx, state, option.condition, { actorId });
    if (!available && option.unavailableText === undefined) continue;
    const view: OptionView = { option, available, costMinutes: clueCost + option.costMinutes };
    if (!available) {
      view.unavailableText = option.unavailableText;
      view.shortfall = shortfall(ctx, state, option.condition, { actorId });
    }
    if (option.check) {
      const roller = pickRoller(ctx, state, option.check, actorId);
      view.check = previewCheck(ctx, state, roller, option.check.skill, option.check.modifiers);
    }
    views.push(view);
  }
  return { text, options: views };
}

/** Preview of a `check` clue before the player commits. */
export function cluePreview(ctx: EngineContext, state: GameState, clueId: string, actorId?: string): CheckPreview | undefined {
  const found = ctx.clues.get(clueId);
  if (!found || found.clue.interaction.type !== 'check') return undefined;
  const check = found.clue.interaction.check;
  const roller = pickRoller(ctx, state, check, actorId);
  return previewCheck(ctx, state, roller, check.skill, check.modifiers);
}

export interface DialogueOptionView {
  index: number;
  label: LocalizedText;
  available: boolean;
  /** The author's reason for a greyed option, when there is one. */
  unavailableText?: LocalizedText | undefined;
  /** What the party is short of, when the failed condition comes down to one nameable thing. */
  shortfall?: Shortfall | undefined;
  check?: CheckPreview | undefined;
}

export interface DialogueView {
  npc: { name: LocalizedText; portrait?: string | undefined };
  speaker?: LocalizedText | undefined;
  text: LocalizedText;
  audio?: LocalizedAsset | undefined;
  options: DialogueOptionView[];
}

export function dialogueView(ctx: EngineContext, state: GameState, actorId?: string): DialogueView | undefined {
  const pending = state.pending;
  if (!pending || pending.type !== 'dialogue') return undefined;
  const dialogue = ctx.dialogues.get(pending.dialogue);
  const node = dialogue?.nodes.find((n) => n.id === pending.node);
  if (!dialogue || !node) return undefined;
  const options: DialogueOptionView[] = node.options.map((o, index) => {
    const available = evaluate(ctx, state, o.condition, { actorId });
    const view: DialogueOptionView = { index, label: o.label, available };
    if (!available) {
      view.unavailableText = o.unavailableText;
      view.shortfall = shortfall(ctx, state, o.condition, { actorId });
    }
    if (o.check) {
      const roller = pickRoller(ctx, state, o.check, actorId);
      view.check = previewCheck(ctx, state, roller, o.check.skill, o.check.modifiers);
    }
    return view;
  });
  return {
    npc: dialogue.npc,
    speaker: node.speaker,
    text: node.text,
    audio: node.audio,
    options,
  };
}

export interface MapPlace {
  location: Location;
  current: boolean;
  visited: boolean;
}

/** Places on the act map, with the current one marked (rooms map to their place). */
export function mapView(ctx: EngineContext, state: GameState): MapPlace[] {
  const here = ctx.locations.get(state.locationId);
  const currentPlace = here?.kind === 'place' ? here.id : here?.parent;
  return actLocations(ctx, state)
    .map((id) => ctx.locations.get(id))
    .filter((l): l is Location => l !== undefined)
    .map((location) => ({ location, current: location.id === currentPlace, visited: state.visited.includes(location.id) }));
}

export interface GoalView {
  id: string;
  label: LocalizedText;
  progress: number;
  required: number;
  met: boolean;
}

export function goalsView(ctx: EngineContext, state: GameState): GoalView[] {
  const act = ctx.scenario.acts[state.actIndex];
  if (!act) return [];
  return act.goals
    .filter((g) => !g.hidden)
    .map((g) => {
      switch (g.type) {
        case 'counter': {
          const progress = Math.min(g.required, state.goals[g.id] ?? 0);
          return { id: g.id, label: g.label, progress, required: g.required, met: progress >= g.required };
        }
        case 'flag': {
          const met = state.flags[g.flag] === true;
          return { id: g.id, label: g.label, progress: met ? 1 : 0, required: 1, met };
        }
        case 'reach': {
          const met = state.visited.includes(g.location);
          return { id: g.id, label: g.label, progress: met ? 1 : 0, required: 1, met };
        }
      }
    });
}

export interface ClockView {
  day: number;
  hour: number;
  minute: number;
  /** Minutes left to the current act's deadline, if any. */
  untilDeadline?: number | undefined;
}

export function clockView(ctx: EngineContext, state: GameState): ClockView {
  const start = ctx.scenario.startsAt;
  const total = start.hour * 60 + start.minute + state.minutes;
  const day = start.day + Math.floor(total / 1440);
  const ofDay = total % 1440;
  const act = ctx.scenario.acts[state.actIndex];
  const view: ClockView = { day, hour: Math.floor(ofDay / 60), minute: ofDay % 60 };
  if (act?.deadlineMinute !== undefined) view.untilDeadline = Math.max(0, act.deadlineMinute - state.minutes);
  return view;
}
