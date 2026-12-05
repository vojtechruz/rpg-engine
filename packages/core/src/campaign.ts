import type { Campaign, CampaignNode } from '@rpg-engine/content-schema';
import { blankState, openScenario, type ActionResult } from './actions.js';
import { evaluate } from './condition.js';
import type { EngineContext } from './context.js';
import { EngineError, removeCondition } from './effects.js';
import type { CharacterState, GameState } from './state.js';

/** Where the campaign goes after the scenario that just ended. */
export interface CampaignStep {
  scenario: string;
  /** The party rests before the scenario: resources restored, conditions that last until a rest removed. */
  restBefore: boolean;
}

export interface ContinueOptions {
  /** Whether the party rests on the way; the campaign node says. */
  rest: boolean;
  seed?: string | undefined;
}

/** The campaign node of the running scenario, if the scenario belongs to the campaign. */
export function campaignNode(campaign: Campaign, state: GameState): CampaignNode | undefined {
  return campaign.nodes.find((n) => n.scenario === state.scenarioId);
}

/**
 * Picks the next scenario once the current one has ended: the first `next`
 * branch whose condition holds against the final state. No branch means the
 * campaign is over.
 */
export function nextScenario(campaign: Campaign, ctx: EngineContext, state: GameState): CampaignStep | undefined {
  if (state.ending === undefined) throw new EngineError('not-ended', 'the scenario has not ended yet');
  const node = campaignNode(campaign, state);
  if (!node) throw new EngineError('unknown-scenario', `scenario ${state.scenarioId} is not part of campaign ${campaign.id}`);
  const branch = node.next.find((b) => evaluate(ctx, state, b.condition));
  if (!branch) return undefined;
  const target = campaign.nodes.find((n) => n.scenario === branch.scenario);
  if (!target) throw new EngineError('unknown-scenario', `scenario ${branch.scenario} is not a node of campaign ${campaign.id}`);
  return { scenario: target.scenario, restBefore: target.restBefore };
}

/**
 * Starts the next scenario of a campaign with the party of the finished one.
 * Characters keep attributes, skills and their experience, perks, abilities,
 * inventory, counters and traumas; story flags and party counters carry over
 * too. Scene- and scenario-long conditions end with the scenario; a rest also
 * ends `rest` conditions and refills every resource. Without a rest, nobody
 * starts down: a depleted resource is left at one.
 */
export function continueCampaign(next: EngineContext, previous: GameState, opts: ContinueOptions): ActionResult {
  if (previous.ending === undefined) throw new EngineError('not-ended', 'the scenario has not ended yet');
  if (previous.universeId !== next.universe.id) {
    throw new EngineError('wrong-universe', `the party belongs to universe ${previous.universeId}, not ${next.universe.id}`);
  }
  const { scenario } = next;
  if (previous.party.length < scenario.partySize.min || previous.party.length > scenario.partySize.max) {
    throw new EngineError('party-size', `party size must be ${scenario.partySize.min}..${scenario.partySize.max}`);
  }
  const state = blankState(next, opts.seed);
  if (previous.campaignId !== undefined) state.campaignId = previous.campaignId;
  state.history = [...previous.history, { scenario: previous.scenarioId, ending: previous.ending, minutes: previous.minutes }];
  state.flags = { ...previous.flags };
  state.counters = { ...previous.counters };
  state.party = previous.party.map((c) => structuredClone(c));
  for (const c of state.party) recover(next, state, c, opts.rest);
  openScenario(next, state);
  return { state, events: state.log.slice(0) };
}

/** Puts a character back on their feet between scenarios. */
function recover(ctx: EngineContext, state: GameState, c: CharacterState, rest: boolean): void {
  for (const id of [...c.conditions]) {
    const duration = ctx.conditions.get(id)?.duration;
    if (duration === 'scene' || duration === 'scenario' || (rest && duration === 'rest')) removeCondition(ctx, state, c, id);
  }
  for (const r of Object.values(c.resources)) {
    if (rest) r.current = r.max;
    else if (r.current <= 0) r.current = Math.min(1, r.max);
  }
  c.down = false;
}
