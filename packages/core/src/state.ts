import type { Degree, LocalizedText, Modifier } from '@rpg-engine/content-schema';

export interface InventoryEntry {
  item: string;
  quantity: number;
  equipped: boolean;
}

export interface ResourceState {
  current: number;
  max: number;
}

export interface CharacterState {
  id: string;
  name: LocalizedText;
  archetype?: string;
  portrait?: string;
  /** Who decides for this character. The data is the same either way. */
  controlled: 'player' | 'story';
  /** The main character's death is a hard defeat. */
  main: boolean;
  attributes: Record<string, number>;
  skills: Record<string, number>;
  /** Experience towards the next point, per skill. */
  skillXp: Record<string, number>;
  resources: Record<string, ResourceState>;
  conditions: string[];
  perks: string[];
  abilities: string[];
  inventory: InventoryEntry[];
  counters: Record<string, number>;
  /** Unconscious after a resource hit zero; recovers on rest. */
  down: boolean;
}

export type ClueState = 'glimpsed' | 'noticed' | 'resolved';

export interface CheckBreakdownLine {
  label: LocalizedText;
  value: number;
}

export interface CheckRecord {
  skill: string;
  rollerId: string;
  breakdown: CheckBreakdownLine[];
  target: number;
  roll: number;
  degree: Degree;
  passive: boolean;
}

/** Structured entries the UI renders; every state change leaves one. */
export type LogEntry = { t: number } & (
  | { kind: 'text'; text: LocalizedText }
  | { kind: 'narration'; text: LocalizedText; audio?: string }
  | { kind: 'move'; location: string }
  | { kind: 'check'; check: CheckRecord; text?: LocalizedText }
  | { kind: 'item'; who: string; item: string; delta: number }
  | { kind: 'resource'; who: string; resource: string; delta: number; current: number }
  | { kind: 'condition'; who: string; condition: string; added: boolean }
  | { kind: 'perk'; who: string; perk: string }
  | { kind: 'skill'; who: string; skill: string; value: number }
  | { kind: 'flag'; flag: string; value: boolean }
  | { kind: 'counter'; counter: string; value: number }
  | { kind: 'clue'; clue: string; state: ClueState }
  | { kind: 'goal'; goal: string; progress: number; required: number }
  | { kind: 'act'; act: string; text?: LocalizedText; audio?: string }
  | { kind: 'event'; event: string; text?: LocalizedText }
  | { kind: 'ending'; ending: string }
  | { kind: 'down'; who: string; resource: string }
  | { kind: 'warning'; message: string }
);

export type Pending =
  | { type: 'dialogue'; dialogue: string; node: string; clue?: string }
  | { type: 'event'; event: string }
  | { type: 'combat'; combat: string; clue?: string };

/** The whole serializable game state. Only actions change it. */
export interface GameState {
  version: 1;
  universeId: string;
  scenarioId: string;
  seed: string;
  rng: number;
  minutes: number;
  actIndex: number;
  locationId: string;
  party: CharacterState[];
  flags: Record<string, boolean>;
  counters: Record<string, number>;
  clues: Record<string, ClueState>;
  goals: Record<string, number>;
  visited: string[];
  /** Locations whose notice checks ran during the current visit. */
  noticedIn: string[];
  firedEvents: string[];
  completedActs: string[];
  deadlinesPassed: string[];
  pending?: Pending;
  ending?: string;
  /** Environment modifiers active for the current situation (combat sets them). */
  environment: Modifier[];
  log: LogEntry[];
}
