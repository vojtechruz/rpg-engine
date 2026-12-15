import * as z from 'zod';
import { Condition } from '../common/condition.js';
import { AssetPath, Id } from '../common/ids.js';
import { LocalizedText } from '../common/text.js';

export const CampaignNode = z.strictObject({
  scenario: Id,
  /** Branches evaluated after the scenario ends; first match wins; none means campaign end. */
  next: z.array(z.strictObject({ condition: Condition.optional(), scenario: Id })).default([]),
  /** Whether the party rests (resources restored) before this scenario. */
  restBefore: z.boolean().default(true),
});

/**
 * How the party of a new campaign is put together. The size comes from the start scenario's
 * `partySize`; a campaign may only narrow what the universe's `settings.creation` allows.
 */
export const CampaignParty = z
  .strictObject({
    /**
     * `open`: the player fills the slots from the archetypes and may change each one as far as
     * the universe's creation rules go. `archetypes`: the player picks who comes, everyone
     * plays as written. `fixed`: the party is `members`, nothing to pick.
     */
    mode: z.enum(['open', 'archetypes', 'fixed']).default('open'),
    /** Archetypes the story needs, in party order (the first is the lead): they cannot be removed or changed. */
    members: z.array(Id).max(4).default([]),
    /** The party "Recommended party" fills the free slots with; none means the universe's first two archetypes. */
    recommended: z.array(Id).max(4).default([]),
  })
  .refine((p) => new Set(p.members).size === p.members.length, { message: 'members must not repeat an archetype', path: ['members'] })
  .refine((p) => p.mode !== 'fixed' || p.members.length > 0, { message: 'a fixed party needs members', path: ['members'] })
  .prefault({});
export type CampaignParty = z.infer<typeof CampaignParty>;

export const Campaign = z.strictObject({
  id: Id,
  universe: Id,
  name: LocalizedText,
  summary: LocalizedText,
  cover: AssetPath.optional(),
  /** Position in the campaign list; lower first, ties by id. The first campaign is the default one the app opens. */
  order: z.number().int().default(0),
  start: Id,
  party: CampaignParty,
  nodes: z.array(CampaignNode).min(1),
  /** Shown when the campaign ends, after the last scenario's ending. */
  epilogue: LocalizedText.optional(),
});
export type CampaignNode = z.infer<typeof CampaignNode>;
export type Campaign = z.infer<typeof Campaign>;
