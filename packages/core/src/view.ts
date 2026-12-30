import type { Area, Clue, Exit, Location, LocalizedAsset, LocalizedText, Option } from '@rpg-engine/content-schema';
import { actLocations, clueAvailable, cluePhase, clueSpent } from './actions.js';
import { previewCheck, type CheckPreview } from './check.js';
import { evaluate, shortfall, type Shortfall } from './condition.js';
import type { EngineContext } from './context.js';
import { pickRoller } from './effects.js';
import { cluesAt, findClue, remainsAreas, type AssetSource } from './remains.js';
import type { CheckRecord, ClueRecord, ClueState, GameState, LogEntry, RemainsState } from './state.js';
import type { Enemy } from '@rpg-engine/content-schema';

/** How a clue shows on the location image. */
export type ClueDisplay = 'hidden' | 'glimpsed' | 'available' | 'resolved';

export interface ClueView {
  clue: Clue;
  display: ClueDisplay;
  state: ClueState | undefined;
  /** `look` until the clue's notice roll has found it; the look tells nothing of what may be there. */
  phase: 'look' | 'act';
  /** The party can work on the clue now; a clue waiting for its `retryIf` shows its hint instead. */
  ready: boolean;
  /** What might help, while the clue waits for its one more go. */
  retryHint?: LocalizedText | undefined;
  /** Shown instead of the label for a glimpsed clue. */
  glimpsedText?: LocalizedText | undefined;
  /** The party's last work on the clue, when it has engaged it. */
  record?: ClueRecord | undefined;
  /** Whose folder the clue's image is in: the scenario's, or the universe's for a clue an enemy kind carries. */
  source: AssetSource;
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

/** An area of the location the party can step up to, with how its clues stand. */
export interface AreaView {
  area: Area;
  /** Every clue there is looked at and has nothing more for the party (and there is at least one). */
  done: boolean;
  /** Set when the area is what fallen enemies left: its images are the universe's. */
  remains?: { state: RemainsState; enemy: Enemy } | undefined;
}

/** The painting a place shows now: the first of its `imageVariants` whose condition holds, else its `image`. */
export function locationImage(ctx: EngineContext, state: GameState, location: Location): string | undefined {
  return location.imageVariants?.find((v) => evaluate(ctx, state, v.if))?.image ?? location.image;
}

/**
 * The painting behind a fight: the place without those the party is fighting. They stand on the
 * stage as figures, so the painting is the one the place shows once the fight is won (the
 * variant its `onVictory` flags bring), not the one with them painted in. Outside a fight, and
 * where winning changes no painting, the same as `locationImage`.
 */
export function fightBackdrop(ctx: EngineContext, state: GameState, location: Location): string | undefined {
  const def = state.combat ? ctx.combats.get(state.combat.combat) : undefined;
  const won = def?.onVictory.filter((e) => e.type === 'setFlag') ?? [];
  if (won.length === 0) return locationImage(ctx, state, location);
  const flags = { ...state.flags };
  for (const e of won) flags[e.flag] = e.value;
  return locationImage(ctx, { ...state, flags }, location);
}

/** The place as it looks now: `image` is the painting to show. Views hand this out, so screens read `image` as before. */
function asShown(ctx: EngineContext, state: GameState, location: Location): Location {
  const image = locationImage(ctx, state, location);
  return image === location.image ? location : { ...location, image };
}

export interface LocationView {
  location: Location;
  /** The areas that are there now; a clue of an area that is not is left out of `clues`. */
  areas: AreaView[];
  clues: ClueView[];
  exits: ExitView[];
}

export function locationView(ctx: EngineContext, state: GameState): LocationView {
  const location = ctx.locations.get(state.locationId);
  if (!location) throw new Error(`unknown location ${state.locationId}`);
  const places = actLocations(ctx, state);

  // Every clue in sight shows the same mark until it is looked at (06 "Searching a place"):
  // the mark never tells whether something is there. Done, it greys.
  const clues: ClueView[] = [];
  const fallen = remainsAreas(ctx, state, location.id);
  const there = [...location.areas.filter((a) => evaluate(ctx, state, a.visibleIf)), ...fallen.map((f) => f.area)];
  for (const { clue, source } of cluesAt(ctx, state, location.id)) {
    const s = state.clues[clue.id];
    if (clue.area !== undefined && !there.some((a) => a.id === clue.area)) continue;
    if (!evaluate(ctx, state, clue.visibleIf)) continue;
    const record = state.clueRecords?.[clue.id];
    const phase = cluePhase(state, clue);
    if ((s === 'resolved' && !clue.repeatable) || clueSpent(state, clue)) {
      clues.push({ clue, display: 'resolved', state: s, phase, ready: false, record, source });
      continue;
    }
    const ready = clueAvailable(ctx, state, clue.id);
    clues.push({ clue, display: 'available', state: s, phase, ready, retryHint: ready ? undefined : clue.retryHint, record, source });
  }

  const exits: ExitView[] = [];
  for (const exit of location.exits) {
    const target = ctx.locations.get(exit.to);
    if (!target) continue;
    if (target.kind === 'place' && !places.includes(exit.to)) continue;
    const open = evaluate(ctx, state, exit.condition);
    if (!open && exit.lockedText === undefined) continue;
    const visited = state.visited.includes(exit.to);
    const shown = asShown(ctx, state, target);
    exits.push(open ? { exit, target: shown, open, visited } : { exit, target: shown, open, visited, lockedText: exit.lockedText });
  }
  const areas = there.map((area) => {
    const inside = clues.filter((c) => c.clue.area === area.id);
    const left = fallen.find((f) => f.area.id === area.id);
    return { area, done: inside.length > 0 && inside.every((c) => c.display === 'resolved'), remains: left ? { state: left.remains, enemy: left.enemy } : undefined };
  });
  return { location: asShown(ctx, state, location), areas, clues, exits };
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
    const found = findClue(ctx, state, source.clue);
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
  const found = findClue(ctx, state, clueId);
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
    .map((location) => ({ location: asShown(ctx, state, location), current: location.id === currentPlace, visited: state.visited.includes(location.id) }));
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

/** What the party's last work on a clue wrote to the log; empty for a clue never engaged. */
export function clueOutcome(state: GameState, clueId: string): LogEntry[] {
  const record = state.clueRecords?.[clueId];
  return record ? state.log.slice(record.from, record.to) : [];
}

/** Where a clue stands in the casebook: dealt with, known and waiting, or only glimpsed. */
export type CaseClueStatus = 'resolved' | 'open' | 'glimpsed';

export interface CaseClue {
  clue: Clue;
  status: CaseClueStatus;
  record?: ClueRecord | undefined;
  glimpsedText?: LocalizedText | undefined;
}

export interface CasePlace {
  location: Location;
  current: boolean;
  clues: CaseClue[];
}

/** A fact the party established: the words of a successful check or of a clue that only describes. */
export interface CaseFinding {
  clue: Clue;
  location: Location;
  /** Minutes on the clock when it was established. */
  at: number;
  text: LocalizedText;
  check?: CheckRecord | undefined;
}

export interface Casebook {
  places: CasePlace[];
  findings: CaseFinding[];
}

function findingOf(clue: Clue, entries: LogEntry[]): { text: LocalizedText; check?: CheckRecord } | undefined {
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i]!;
    if (e.kind === 'check' && e.text !== undefined && (e.check.degree === 'success' || e.check.degree === 'critical')) return { text: e.text, check: e.check };
  }
  if (clue.interaction.type === 'describe') return { text: clue.interaction.text };
  return undefined;
}

/**
 * The casebook: every place the party has been to with the clues it knows of there, and what it
 * has established. It never tells of a clue the party has not noticed, and counts nothing.
 */
export function casebook(ctx: EngineContext, state: GameState): Casebook {
  const places: CasePlace[] = [];
  const findings: CaseFinding[] = [];
  for (const id of state.visited) {
    const place = ctx.locations.get(id);
    if (!place) continue;
    const location = asShown(ctx, state, place);
    const clues: CaseClue[] = [];
    for (const { clue } of cluesAt(ctx, state, location.id)) {
      const s = state.clues[clue.id];
      const record = state.clueRecords?.[clue.id];
      if (s === 'resolved' && !clue.repeatable) {
        clues.push({ clue, status: 'resolved', record });
        const found = record ? findingOf(clue, state.log.slice(record.from, record.to)) : undefined;
        if (found && record) findings.push({ clue, location, at: record.ended, ...found });
        continue;
      }
      if (!evaluate(ctx, state, clue.visibleIf)) continue;
      // A thing with a notice roll is not known until it is looked at.
      if (!record && cluePhase(state, clue) === 'look') continue;
      if (clueSpent(state, clue)) {
        if (s === 'glimpsed') clues.push({ clue, status: 'glimpsed', record, glimpsedText: clue.notice?.glimpsedText });
        continue;
      }
      clues.push({ clue, status: 'open', record });
    }
    places.push({ location, current: id === state.locationId, clues });
  }
  findings.sort((a, b) => a.at - b.at);
  return { places, findings };
}
