import { describe, expect, it } from 'vitest';
import { CUSTOM_ARCHETYPE } from '@rpg-engine/core';
import { addMember, canAdd, fillRecommended, isLocked, makeLead, partyRules, removeMember, replaceMember, sizeFits, startDraft, type PartyDraft, type PartyRules } from './party-rules';

const universe = { archetypes: [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }] } as Parameters<typeof partyRules>[0];
const size = (min: number, max: number) => ({ partySize: { min, max } });
const party = (p: Partial<{ mode: 'open' | 'archetypes' | 'fixed'; members: string[]; recommended: string[] }>) => ({
  party: { mode: 'open' as const, members: [], recommended: [], ...p },
});
const open: PartyRules = { min: 1, max: 3, mode: 'custom', locked: [], recommended: ['a', 'b'], custom: false };
const draft = (...ids: string[]): PartyDraft => ({ archetypes: ids, sheets: ids.map(() => ({})) });

describe('partyRules', () => {
  it('takes the size from the start scenario and recommends the first two archetypes', () => {
    expect(partyRules(universe, party({}), size(1, 3))).toEqual(open);
  });

  it('falls back to 1-4 and an open party without a campaign', () => {
    expect(partyRules(universe, undefined, undefined)).toMatchObject({ min: 1, max: 4, mode: 'custom', locked: [] });
  });

  it('keeps the campaign members it knows as locked slots and its own recommendation', () => {
    const rules = partyRules(universe, party({ mode: 'archetypes', members: ['c', 'ghost'], recommended: ['d'] }), size(2, 4));
    expect(rules).toMatchObject({ mode: 'archetypes', locked: ['c'], recommended: ['d'] });
  });
});

describe('party slots', () => {
  it('starts with the campaign members and nothing else', () => {
    expect(startDraft({ ...open, locked: ['c'] })).toEqual(draft('c'));
    expect(startDraft(open)).toEqual(draft());
  });

  it('adds an archetype at the end as written', () => {
    expect(addMember(open, draft('a'), 'b')).toEqual(draft('a', 'b'));
  });

  it('does not add one twice or past the maximum', () => {
    expect(addMember(open, draft('a'), 'a')).toEqual(draft('a'));
    expect(addMember(open, draft('a', 'b', 'c'), 'd')).toEqual(draft('a', 'b', 'c'));
    expect(canAdd(open, draft('a', 'b', 'c'))).toBe(false);
  });

  it('removing the lead makes the next one the lead and keeps their sheet', () => {
    const d: PartyDraft = { archetypes: ['a', 'b'], sheets: [{}, { name: 'Bee' }] };
    expect(removeMember(open, d, 0)).toEqual({ archetypes: ['b'], sheets: [{ name: 'Bee' }] });
  });

  it('removing the last one leaves the party empty', () => {
    expect(removeMember(open, draft('a'), 0)).toEqual(draft());
  });

  it('a replaced slot starts as written and cannot take someone already in', () => {
    const d: PartyDraft = { archetypes: ['a', 'b'], sheets: [{ name: 'Ay' }, {}] };
    expect(replaceMember(open, d, 0, 'c')).toEqual(draft('c', 'b'));
    expect(replaceMember(open, d, 0, 'b')).toBe(d);
  });

  it('a locked slot is not removed, replaced or outranked', () => {
    const rules: PartyRules = { ...open, locked: ['c'] };
    const d = draft('c', 'a');
    expect(isLocked(rules, 0)).toBe(true);
    expect(isLocked(rules, 1)).toBe(false);
    expect(removeMember(rules, d, 0)).toBe(d);
    expect(replaceMember(rules, d, 0, 'b')).toBe(d);
    expect(makeLead(rules, d, 1)).toBe(d);
    expect(removeMember(rules, d, 1)).toEqual(draft('c'));
  });

  it('a fixed party takes no change at all', () => {
    const rules: PartyRules = { ...open, mode: 'fixed', locked: ['a', 'b'] };
    const d = startDraft(rules);
    expect(canAdd(rules, d)).toBe(false);
    expect(addMember(rules, d, 'c')).toBe(d);
    expect(removeMember(rules, d, 1)).toBe(d);
    expect(isLocked(rules, 1)).toBe(true);
  });

  it('makes a member the lead and keeps the others in order with their sheets', () => {
    const d: PartyDraft = { archetypes: ['a', 'b', 'c'], sheets: [{}, {}, { kit: 'k' }] };
    expect(makeLead(open, d, 2)).toEqual({ archetypes: ['c', 'a', 'b'], sheets: [{ kit: 'k' }, {}, {}] });
  });

  it('the recommended party fills the free slots and keeps who is there', () => {
    expect(fillRecommended(open, draft())).toEqual(draft('a', 'b'));
    expect(fillRecommended(open, draft('b'))).toEqual(draft('b', 'a'));
    expect(fillRecommended({ ...open, max: 1 }, draft('c'))).toEqual(draft('c'));
  });

  it('knows a party the scenario starts with', () => {
    const rules: PartyRules = { ...open, min: 2 };
    expect(sizeFits(rules, draft('a'))).toBe(false);
    expect(sizeFits(rules, draft('a', 'b'))).toBe(true);
  });

  it('a custom character joins only where the rules allow it, and more than once', () => {
    const rules: PartyRules = { ...open, custom: true };
    expect(addMember(open, draft('a'), CUSTOM_ARCHETYPE)).toEqual(draft('a'));
    const two = addMember(rules, addMember(rules, draft('a'), CUSTOM_ARCHETYPE), CUSTOM_ARCHETYPE);
    expect(two).toEqual(draft('a', CUSTOM_ARCHETYPE, CUSTOM_ARCHETYPE));
    expect(replaceMember(rules, draft('a', 'b'), 1, CUSTOM_ARCHETYPE)).toEqual(draft('a', CUSTOM_ARCHETYPE));
  });

  it('offers the custom character only in an open party of a universe with a template', () => {
    const withTemplate = { ...universe, settings: { creation: { custom: {} } } } as Parameters<typeof partyRules>[0];
    expect(partyRules(withTemplate, party({}), size(1, 3)).custom).toBe(true);
    expect(partyRules(withTemplate, party({ mode: 'archetypes' }), size(1, 3)).custom).toBe(false);
    expect(partyRules(universe, party({}), size(1, 3)).custom).toBe(false);
  });
});
