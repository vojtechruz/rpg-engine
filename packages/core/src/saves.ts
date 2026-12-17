import type { LocalizedText } from '@rpg-engine/content-schema';
import type { EngineContext } from './context.js';
import { EngineError } from './effects.js';
import type { GameState } from './state.js';
import { clockView } from './view.js';
import { settleEquipment } from './equipment.js';

/** What a save slot shows without loading the game. */
export interface SaveSummary {
  universeId: string;
  campaignId?: string;
  scenarioId: string;
  /** Scenarios finished earlier in the campaign. */
  scenariosCompleted: number;
  scenarioName: LocalizedText;
  actName: LocalizedText;
  locationName: LocalizedText;
  day: number;
  hour: number;
  minute: number;
  minutes: number;
  party: { name: LocalizedText; main: boolean; down: boolean; resources: Record<string, { current: number; max: number }> }[];
  cluesResolved: number;
  cluesTotal: number;
  ending?: string;
  inCombat: boolean;
  /** The developer console changed this game. */
  dev?: boolean;
}

export function summarizeState(ctx: EngineContext, state: GameState): SaveSummary {
  const clock = clockView(ctx, state);
  const act = ctx.scenario.acts[state.actIndex];
  const summary: SaveSummary = {
    universeId: state.universeId,
    scenarioId: state.scenarioId,
    scenariosCompleted: state.history.length,
    scenarioName: ctx.scenario.name,
    actName: act?.name ?? '',
    locationName: ctx.locations.get(state.locationId)?.name ?? state.locationId,
    day: clock.day,
    hour: clock.hour,
    minute: clock.minute,
    minutes: state.minutes,
    party: state.party.map((c) => ({ name: c.name, main: c.main, down: c.down, resources: structuredClone(c.resources) })),
    cluesResolved: Object.values(state.clues).filter((s) => s === 'resolved').length,
    cluesTotal: ctx.clues.size,
    inCombat: state.combat !== undefined,
  };
  if (state.ending !== undefined) summary.ending = state.ending;
  if (state.campaignId !== undefined) summary.campaignId = state.campaignId;
  if (state.dev !== undefined) summary.dev = true;
  return summary;
}

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/**
 * Checks that parsed JSON has the shape of a game state. Not a full schema:
 * saves come from this engine, so this guards against the wrong file and
 * old versions, not against hostile input.
 */
export function parseGameState(raw: unknown): GameState {
  if (!isRecord(raw)) throw new EngineError('bad-save', 'not a save');
  if (raw['version'] !== 1) throw new EngineError('bad-save', `unsupported save version ${String(raw['version'])}`);
  const strings = ['universeId', 'scenarioId', 'seed', 'locationId'] as const;
  for (const key of strings) if (typeof raw[key] !== 'string') throw new EngineError('bad-save', `save lacks ${key}`);
  const numbers = ['rng', 'minutes', 'actIndex'] as const;
  for (const key of numbers) if (typeof raw[key] !== 'number') throw new EngineError('bad-save', `save lacks ${key}`);
  const arrays = ['party', 'visited', 'noticedIn', 'firedEvents', 'completedActs', 'deadlinesPassed', 'environment', 'log'] as const;
  for (const key of arrays) if (!Array.isArray(raw[key])) throw new EngineError('bad-save', `save lacks ${key}`);
  const records = ['flags', 'counters', 'clues', 'goals'] as const;
  for (const key of records) if (!isRecord(raw[key])) throw new EngineError('bad-save', `save lacks ${key}`);
  // Saves from before campaigns carry no history: they are a campaign of one scenario so far.
  if (!Array.isArray(raw['history'])) raw['history'] = [];
  return raw as unknown as GameState;
}

/** Serializes a state for storage or export. */
export function serializeState(state: GameState): string {
  return JSON.stringify(state);
}

/** Parses a serialized state and checks that it belongs to the given context. */
export function deserializeState(ctx: EngineContext, text: string): GameState {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new EngineError('bad-save', 'the file is not valid JSON');
  }
  const state = parseGameState(raw);
  if (state.universeId !== ctx.universe.id || state.scenarioId !== ctx.scenario.id) {
    throw new EngineError('wrong-content', `the save is for ${state.universeId}/${state.scenarioId}`);
  }
  settleEquipment(ctx, state);
  return state;
}
