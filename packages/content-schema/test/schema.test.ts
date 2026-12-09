import { describe, expect, it } from 'vitest';
import { CampaignParty, Check, Condition, Effect, Location, LocalizedAsset, Option, resolveAsset, resolveText } from '../src/index.js';

describe('Condition', () => {
  it('parses nested boolean expressions and applies atom defaults', () => {
    const parsed = Condition.parse({
      all: [{ skill: 'occultism', gte: 50 }, { any: [{ flag: 'knows-the-order' }, { not: { item: 'lantern' } }] }],
    });
    expect(parsed).toEqual({
      all: [
        { skill: 'occultism', gte: 50, who: 'party-best' },
        { any: [{ flag: 'knows-the-order', value: true }, { not: { item: 'lantern', who: 'party', present: true } }] },
      ],
    });
  });

  it('rejects unknown atoms and extra keys', () => {
    expect(Condition.safeParse({ mana: 'x' }).success).toBe(false);
    expect(Condition.safeParse({ flag: 'a', extra: 1 }).success).toBe(false);
  });

  it('accepts a script atom', () => {
    expect(Condition.safeParse({ script: 'lantern.is-lit', args: { strict: true } }).success).toBe(true);
    expect(Condition.safeParse({ script: 'nodots' }).success).toBe(false);
  });
});

describe('Effect', () => {
  it('applies defaults', () => {
    expect(Effect.parse({ type: 'addItem', item: 'knife' })).toEqual({ type: 'addItem', item: 'knife', quantity: 1, who: 'actor' });
    expect(Effect.parse({ type: 'setFlag', flag: 'x' })).toEqual({ type: 'setFlag', flag: 'x', value: true });
  });

  it('rejects unknown effect types', () => {
    expect(Effect.safeParse({ type: 'teleport', location: 'x' }).success).toBe(false);
  });
});

describe('Check and Option', () => {
  it('requires success and failure outcomes', () => {
    expect(Check.safeParse({ skill: 'spot', outcomes: { success: {} } }).success).toBe(false);
    expect(Check.safeParse({ skill: 'spot', outcomes: { success: {}, failure: {} } }).success).toBe(true);
  });

  it('requires an option to do something', () => {
    expect(Option.safeParse({ id: 'nothing', label: 'Nothing' }).success).toBe(false);
    expect(Option.safeParse({ id: 'leave', label: 'Leave', text: 'You leave.' }).success).toBe(true);
  });
});

describe('Location', () => {
  it('defaults kind to room and lists to empty', () => {
    const loc = Location.parse({ id: 'a', name: 'A', description: 'd' });
    expect(loc.kind).toBe('room');
    expect(loc.exits).toEqual([]);
    expect(loc.clues).toEqual([]);
  });
});

describe('resolveText', () => {
  it('falls back through languages', () => {
    expect(resolveText('plain', 'cs', 'en')).toBe('plain');
    expect(resolveText({ cs: 'Ahoj', en: 'Hi' }, 'en', 'cs')).toBe('Hi');
    expect(resolveText({ cs: 'Ahoj' }, 'en', 'cs')).toBe('Ahoj');
    expect(resolveText({ de: 'Hallo' }, 'en', 'cs')).toBe('Hallo');
  });
});

describe('LocalizedAsset', () => {
  it('accepts one path or a map per language and resolves without falling back', () => {
    expect(LocalizedAsset.parse('audio/hallway-enter.mp3')).toBe('audio/hallway-enter.mp3');
    const perLanguage = LocalizedAsset.parse({ cs: 'audio/cs/x.mp3', en: 'audio/en/x.mp3' });
    expect(resolveAsset(perLanguage, 'en')).toBe('audio/en/x.mp3');
    // A missing language means no recording, not the default language's recording.
    expect(resolveAsset(perLanguage, 'de')).toBeUndefined();
    expect(resolveAsset('audio/hallway-enter.mp3', 'de')).toBe('audio/hallway-enter.mp3');
    expect(resolveAsset(undefined, 'cs')).toBeUndefined();
    expect(() => LocalizedAsset.parse({ cs: '/absolute.mp3' })).toThrow();
  });
});

describe('CampaignParty', () => {
  it('defaults to an open party with no members of its own', () => {
    expect(CampaignParty.parse(undefined)).toEqual({ mode: 'open', members: [], recommended: [] });
  });

  it('refuses a fixed party without members and a member named twice', () => {
    expect(CampaignParty.safeParse({ mode: 'fixed' }).success).toBe(false);
    expect(CampaignParty.safeParse({ members: ['a', 'a'] }).success).toBe(false);
    expect(CampaignParty.safeParse({ mode: 'fixed', members: ['a', 'b'] }).success).toBe(true);
  });
});
