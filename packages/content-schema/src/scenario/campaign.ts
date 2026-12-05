import { z } from 'zod';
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

export const Campaign = z.strictObject({
  id: Id,
  universe: Id,
  name: LocalizedText,
  summary: LocalizedText,
  cover: AssetPath.optional(),
  /** Position in the campaign list; lower first, ties by id. The first campaign is the default one the app opens. */
  order: z.number().int().default(0),
  start: Id,
  nodes: z.array(CampaignNode).min(1),
  /** Shown when the campaign ends, after the last scenario's ending. */
  epilogue: LocalizedText.optional(),
});
export type CampaignNode = z.infer<typeof CampaignNode>;
export type Campaign = z.infer<typeof Campaign>;
