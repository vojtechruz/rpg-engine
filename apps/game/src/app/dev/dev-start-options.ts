import { fillRecommended, startDraft, type PartyRules } from '../session/party-rules';

/** What a quick start may name; everything left out falls back to what the menu would offer first. */
export interface DevStartOptions {
  universe?: string;
  campaign?: string;
  scenario?: string;
  /** Archetype ids in party order; the first one leads. */
  party?: string[];
  seed?: string;
  /** Console lines to run once the game stands, in order. */
  run?: string[];
}

/** The seed of a quick start: fixed, so two quick starts play the same dice. */
export const DEV_SEED = 'dev';

const list = (text: string | undefined, by: string): string[] =>
  (text ?? '')
    .split(by)
    .map((s) => s.trim())
    .filter((s) => s !== '');

/** Reads `/dev/<universe>?campaign=&scenario=&party=a,b&seed=&do=line;line` into options. */
export function devStartOptions(universe: string | undefined, query: Partial<Record<'campaign' | 'scenario' | 'party' | 'seed' | 'do', string | undefined>>): DevStartOptions {
  const options: DevStartOptions = {};
  if (universe) options.universe = universe;
  if (query.campaign) options.campaign = query.campaign;
  if (query.scenario) options.scenario = query.scenario;
  if (query.seed) options.seed = query.seed;
  const party = list(query.party, ',');
  if (party.length > 0) options.party = party;
  const run = list(query.do, ';');
  if (run.length > 0) options.run = run;
  return options;
}

/**
 * The party a quick start plays: the campaign's own members, then its recommended ones, then
 * whoever the universe has until the scenario's smallest party is reached. All as written.
 */
export function defaultParty(rules: PartyRules, known: string[]): string[] {
  const party = [...fillRecommended(rules, startDraft(rules)).archetypes];
  if (rules.mode === 'fixed') return party;
  for (const id of known) {
    if (party.length >= rules.min) break;
    if (!party.includes(id)) party.push(id);
  }
  return party;
}
