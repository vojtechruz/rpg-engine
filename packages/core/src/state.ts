import type { Degree, FallSound, LocalizedAsset, LocalizedText, Modifier, SoundGroup } from '@rpg-engine/content-schema';

export interface InventoryEntry {
  item: string;
  quantity: number;
  equipped: boolean;
  /** Rounds in a weapon that holds them (`weapon.ammoMax`); absent means not loaded yet. */
  loaded?: number;
}

export interface ResourceState {
  current: number;
  max: number;
}

export interface CharacterState {
  id: string;
  name: LocalizedText;
  archetype?: string;
  /** Where the character comes from: the background picked at creation, if the universe has them. */
  background?: string;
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
  /** The purse, in a universe whose `settings.money` is on; absent otherwise (and in older saves). */
  money?: number;
  /** Unconscious after a resource hit zero; recovers on rest. */
  down: boolean;
}

export type ClueState = 'glimpsed' | 'noticed' | 'resolved';

/**
 * What the party's last work on a clue left behind: the stretch of the log it wrote and the
 * minutes on the clock around it. The clue's own view and the casebook read the outcome from it.
 */
export interface ClueRecord {
  /** The location the clue was worked on in. */
  location: string;
  /** Minutes on the clock before and after. */
  started: number;
  ended: number;
  /** The log entries of that work: `log.slice(from, to)`. */
  from: number;
  to: number;
  /** How many times the party has worked on the clue. */
  times: number;
}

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
  | { kind: 'narration'; text: LocalizedText; audio?: LocalizedAsset }
  | { kind: 'move'; location: string }
  | { kind: 'check'; check: CheckRecord; text?: LocalizedText }
  | { kind: 'item'; who: string; item: string; delta: number }
  | { kind: 'money'; who: string; delta: number; current: number }
  /** A deal with a merchant: pieces bought and sold, and what the party paid (below zero: was paid). */
  | { kind: 'trade'; merchant: string; bought: { item: string; quantity: number }[]; sold: { who: string; item: string; quantity: number }[]; paid: number }
  | { kind: 'resource'; who: string; resource: string; delta: number; current: number }
  | { kind: 'condition'; who: string; condition: string; added: boolean }
  | { kind: 'perk'; who: string; perk: string }
  | { kind: 'skill'; who: string; skill: string; value: number }
  | { kind: 'flag'; flag: string; value: boolean }
  | { kind: 'counter'; counter: string; value: number }
  | { kind: 'clue'; clue: string; state: ClueState }
  | { kind: 'goal'; goal: string; progress: number; required: number }
  | { kind: 'act'; act: string; text?: LocalizedText; audio?: LocalizedAsset }
  | { kind: 'event'; event: string; text?: LocalizedText }
  | { kind: 'ending'; ending: string }
  | { kind: 'down'; who: string; resource: string }
  | { kind: 'ability'; who: string; ability: string }
  | { kind: 'combat'; phase: 'start' | 'round' | 'guard' | 'reload' | 'enemy-down' | 'enemy-out' | 'fled' | 'flee-failed' | 'victory' | 'defeat' | 'flee'; who?: string; round?: number; /** With `enemy-down`: what the fall sounds like, when not a body's (content `fall`). */ fall?: FallSound }
  | {
      kind: 'attack';
      attacker: string;
      target: string;
      weapon: LocalizedText;
      breakdown: CheckBreakdownLine[];
      chance: number;
      roll: number;
      degree: Degree;
      damage: number;
      resource: string;
      /** A blow with the flat: `damage` is harm that knocks out, not a wound. */
      flat?: true;
      /** The family of sounds the attack belongs to (content `sound`); missing in logs of older saves. */
      sound?: SoundGroup;
      /** Rounds the attacker has left for this weapon after the shot, when it fires ammunition. */
      rounds?: number;
      /** An enemy's shot that was its last, with nothing to reload from: the count itself is not told. */
      empty?: true;
    }
  /** How a fight ended, for the screen after it: who fell, what they left and what was picked up at once. */
  | {
      kind: 'aftermath';
      combat: string;
      result: 'victory' | 'flee';
      rounds: number;
      fallen: { enemy: string; count: number }[];
      /** Ids of the remains left in the room. */
      remains: string[];
      /** Those of them that are knocked out, not dead: what becomes of them is decided in the room. */
      out?: string[];
      loot: { who: string; item: string; quantity: number }[];
      recovered: { who: string; item: string; quantity: number }[];
    }
  | { kind: 'warning'; message: string }
);

export type Pending =
  | { type: 'dialogue'; dialogue: string; node: string; clue?: string }
  | { type: 'event'; event: string }
  | { type: 'combat'; combat: string; clue?: string }
  /** A merchant's trade; `dialogue` is the node to come back to when it was opened from a conversation. */
  | { type: 'trade'; merchant: string; clue?: string; dialogue?: { dialogue: string; node: string } };

/** A merchant in the running scenario: what is left in its purse and how many purchases of each item it has sold. */
export interface MerchantState {
  purse: number;
  sold: Record<string, number>;
}

export interface EnemyState {
  /** Instance id, e.g. `cultist-2`. */
  id: string;
  enemy: string;
  /** 1-based index among enemies of the same kind, for display. */
  index: number;
  health: number;
  maxHealth: number;
  down: boolean;
  /**
   * Harm from blows with the flat, summed over the whole fight. It changes no roll; once it is
   * more than the health left, the enemy is knocked out (`out`), down but alive.
   */
  shadow?: number;
  /** Knocked out, not dead: `down` is set too, so the fight passes it over. */
  out?: true;
  /** Rounds fired since the weapon was last filled, by the index of the attack that fires them. */
  spent?: Record<number, number>;
  /** Rounds taken from the reserve to reload, by the index of the attack. */
  drawn?: Record<number, number>;
}

/** A running fight. Present only while `pending` is a combat. */
export interface CombatState {
  combat: string;
  round: number;
  /** Participant ids in the order of their turns, by initiative. */
  order: string[];
  /** What each participant rolled for the order: a d10 and a tenth of their attribute or speed. */
  initiative?: Record<string, { roll: number; bonus: number }>;
  turn: number;
  enemies: EnemyState[];
  /** Participants guarding until their next turn. */
  guarding: string[];
  /** Recoverable rounds that missed, picked up after a won fight. */
  missed?: { who: string; item: string }[];
}

/** What one fallen enemy left in a room after a fight (`remains.ts`): every one lies as a body of its own. */
export interface RemainsState {
  /** `fallen-<combat>-<enemy>`, with a number from the second of a kind on; also the id of the area and the prefix of its clues' ids. */
  id: string;
  location: string;
  enemy: string;
  combat: string;
  /** Always 1 now. A game saved while the fallen of a kind shared one mark has how many lie under it. */
  count: number;
  /** Set on every body after the first of its kind in the fight: what only that fight's fallen carry lies on the first. */
  another?: true | undefined;
  /** Where the mark lies on the room's painting. */
  position: { x: number; y: number };
  /** How large the figure is there against one at the front of the floor; left out, 1. */
  size?: number | undefined;
  /**
   * Set while it lives: `out` knocked out and not yet decided on, `bound` a captive, `left` left
   * to lie (it comes round and is gone once the party leaves, as one nobody decided on). Not set, a body.
   */
  alive?: 'out' | 'bound' | 'left' | undefined;
  /** What was decided for one knocked out, once it was (`died`: bound or left, he did not live through waking). */
  fate?: 'bind' | 'kill' | 'leave' | 'died' | undefined;
  /** Of one knocked out: the health it has left and the harm from blows with the flat; waking costs a quarter of that harm. */
  health?: number | undefined;
  shadow?: number | undefined;
  /** What it carried, rolled as it fell: "search" hands it over. */
  loot: { item: string; quantity: number }[];
}

/** A scenario the party finished earlier in the campaign. */
export interface ScenarioRecord {
  scenario: string;
  ending: string;
  /** Minutes the scenario took. */
  minutes: number;
}

/** The whole serializable game state. Only actions change it. */
export interface GameState {
  version: 1;
  universeId: string;
  /** The campaign the game runs in, when it was started from one. */
  campaignId?: string;
  scenarioId: string;
  /** Scenarios finished before the current one, in order. */
  history: ScenarioRecord[];
  seed: string;
  rng: number;
  minutes: number;
  actIndex: number;
  locationId: string;
  party: CharacterState[];
  flags: Record<string, boolean>;
  counters: Record<string, number>;
  clues: Record<string, ClueState>;
  /** The last work on each clue the party engaged; absent in saves from before 2026-12-14. */
  clueRecords?: Record<string, ClueRecord>;
  goals: Record<string, number>;
  visited: string[];
  /** Unused since notice rolls moved from entering a place to looking at a clue (2026-12-16); kept for old saves. */
  noticedIn: string[];
  /** Clues looked at or tried that came up short: they show as done unless `retryIf` still allows another go. */
  exhausted?: string[];
  /** Clues that have had their one more go after `retryIf` came true. */
  retried?: string[];
  firedEvents: string[];
  completedActs: string[];
  deadlinesPassed: string[];
  pending?: Pending;
  combat?: CombatState;
  /** What fallen enemies left in the rooms of this scenario. */
  remains?: RemainsState[];
  /** The merchants the party has dealt with in this scenario, by id. */
  merchants?: Record<string, MerchantState>;
  ending?: string;
  /**
   * Present once the developer console changed the game (`dev.ts`): such a state did not come from play
   * alone. `rolls` are d100 results waiting for the next checks and attacks, in order.
   */
  dev?: { rolls?: number[] };
  /** Environment modifiers active for the current situation (combat sets them). */
  environment: Modifier[];
  log: LogEntry[];
}
