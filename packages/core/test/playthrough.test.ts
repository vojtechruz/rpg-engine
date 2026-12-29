import { describe, expect, it } from 'vitest';
import {
  EngineError,
  applyEffects,
  choose,
  clockView,
  dialogueChoose,
  dialogueView,
  goalsView,
  interact,
  locationView,
  mapView,
  optionsView,
  combatAttack as attackOnly,
  start,
  travel,
  useItem,
} from '../src/index.js';
import { alternating, any, force, fx, high, loadExample, low, settled } from './helpers.js';

const ctx = loadExample();
const combatAttack = settled(attackOnly);
const noEvent = (r: number) => r > 20;

describe('the missing scholar', () => {
  it('can be played to the good ending with controlled dice', () => {
    let { state } = start(ctx, { party: [{ archetype: 'investigator', name: 'Petra' }, { archetype: 'fighter' }], seed: 'play' });
    expect(state.locationId).toBe('hallway');
    expect(state.log.map((e) => e.kind).slice(0, 3)).toEqual(['act', 'move', 'narration']);
    expect(clockView(ctx, state)).toEqual({ day: 1, hour: 8, minute: 0, untilDeadline: 960 });
    expect(mapView(ctx, state).map((p) => p.location.id)).toEqual(['professors-house', 'university-library', 'police-station', 'general-store']);
    expect(mapView(ctx, state).find((p) => p.current)?.location.id).toBe('professors-house');

    // Hallway: cellar door hidden in act 1, cellar exit locked but listed.
    let view = locationView(ctx, state);
    expect(view.clues).toEqual([]);
    const cellar = view.exits.find((e) => e.exit.to === 'cellar');
    // An exit knows whether the party has seen where it leads.
    expect(view.exits.every((e) => e.visited === state.visited.includes(e.exit.to))).toBe(true);
    expect(cellar?.open).toBe(false);
    expect(cellar?.lockedText).toBeDefined();
    expect(() => travel(ctx, state, 'cellar')).toThrow(EngineError);

    // Study: every mark shows alike until it is looked at; entering rolls nothing.
    state = travel(ctx, state, 'professors-study').state;
    expect(state.minutes).toBe(1);
    expect(state.clues).toEqual({});
    view = locationView(ctx, state);
    expect(view.clues.map((c) => [c.clue.id, c.display, c.phase])).toEqual([
      ['desk-papers', 'available', 'act'],
      ['desk-drawer', 'available', 'act'],
      ['wall-symbol', 'available', 'act'],
      ['bookshelf', 'available', 'act'],
      ['coat-on-chair', 'available', 'look'],
      ['wastebasket', 'available', 'look'],
      ['globe', 'available', 'act'],
    ]);

    // Desk drawer is a choice; the lockpick option shows odds for the investigator.
    const opts = optionsView(ctx, state, { clue: 'desk-drawer' });
    expect(opts.options.map((o) => [o.option.id, o.available])).toEqual([
      ['lockpick', true],
      ['force', true],
      ['key', false],
    ]);
    const lockpick = opts.options[0]!;
    expect(lockpick.check?.rollerId).toBe('c1');
    expect(lockpick.check?.target).toBe(45);
    expect(lockpick.check?.band.index).toBe(2);
    expect(lockpick.costMinutes).toBe(10);
    expect(opts.options[1]!.check?.rollerId).toBe('c2');

    let result = choose(ctx, force(state, low), { clue: 'desk-drawer' }, 'lockpick');
    state = result.state;
    expect(result.events.find((e) => e.kind === 'check')?.kind).toBe('check');
    expect(state.minutes).toBe(11);
    expect(state.party[0]!.inventory.some((e) => e.item === 'professors-letters')).toBe(true);
    expect(state.goals['find-trail']).toBe(1);
    expect(state.clues['desk-drawer']).toBe('resolved');
    expect(goalsView(ctx, state)).toEqual([{ id: 'find-trail', label: expect.anything(), progress: 1, required: 3, met: false }]);

    // Wall symbol: success grants the flag, the perk and reveals the window.
    state = interact(ctx, force(state, low), 'wall-symbol').state;
    expect(state.flags['knows-the-order']).toBe(true);
    expect(state.goals['find-trail']).toBe(2);
    expect(state.party[0]!.perks).toContain('seen-the-sign');
    expect(state.party[1]!.perks).toContain('seen-the-sign');
    view = locationView(ctx, state);
    expect(view.clues.filter((c) => c.display === 'resolved').map((c) => c.clue.id)).toEqual(['desk-drawer', 'wall-symbol']);
    expect(view.clues.find((c) => c.clue.id === 'window-view')?.display).toBe('available');
    state = interact(ctx, state, 'window-view').state;
    expect(state.flags['harbor-connection']).toBe(true);
    // A thing that only describes greys once looked at.
    state = interact(ctx, state, 'bookshelf').state;
    expect(locationView(ctx, state).clues.find((c) => c.clue.id === 'bookshelf')?.display).toBe('resolved');

    // To the police station without a random event.
    state = travel(ctx, state, 'hallway').state;
    state = travel(ctx, state, 'professors-house').state;
    state = travel(ctx, force(state, noEvent), 'police-station').state;
    expect(state.locationId).toBe('police-station');
    expect(state.minutes).toBe(11 + 1 + 1 + 35);

    // Witness dialogue: persuade succeeds, the key and the third trail piece complete act 1.
    state = interact(ctx, state, 'witness').state;
    let dlg = dialogueView(ctx, state)!;
    expect(dlg.options.map((o) => o.label)).toHaveLength(4);
    // The bottle is within the investigator's pocket money.
    expect(dlg.options[2]!.available).toBe(true);
    expect(dlg.options[0]!.check?.rollerId).toBe('c1');
    result = dialogueChoose(ctx, force(state, low), 0);
    state = result.state;
    expect(state.pending?.type).toBe('dialogue');
    expect(state.pending?.type === 'dialogue' && state.pending.node).toBe('confession');
    expect(state.party[0]!.inventory.some((e) => e.item === 'cellar-key')).toBe(true);
    expect(state.goals['find-trail']).toBe(3);
    expect(state.completedActs).toEqual(['act-1']);
    expect(state.actIndex).toBe(1);
    expect(state.flags['trail-found']).toBe(true);
    expect(result.events.some((e) => e.kind === 'act' && e.act === 'act-2')).toBe(true);
    expect(() => travel(ctx, state, 'professors-house')).toThrow(/pending/);
    dlg = dialogueView(ctx, state)!;
    expect(dlg.options).toHaveLength(1);
    state = dialogueChoose(ctx, state, 0).state;
    expect(state.pending).toBeUndefined();
    expect(state.clues['witness']).toBe('resolved');

    // Back home: cellar door appears in act 2; the key opens it without a roll.
    state = travel(ctx, force(state, noEvent), 'professors-house').state;
    state = travel(ctx, state, 'hallway').state;
    view = locationView(ctx, state);
    expect(view.clues.map((c) => c.clue.id)).toEqual(['cellar-door']);
    const doorOpts = optionsView(ctx, state, { clue: 'cellar-door' });
    expect(doorOpts.options.find((o) => o.option.id === 'key')?.available).toBe(true);
    state = choose(ctx, state, { clue: 'cellar-door' }, 'key').state;
    expect(state.flags['cellar-unlocked']).toBe(true);
    expect(locationView(ctx, state).exits.find((e) => e.exit.to === 'cellar')?.open).toBe(true);

    // Cellar costs sanity on first entry; the ritual is a combat we win.
    const sanityBefore = state.party[1]!.resources['sanity']!.current;
    state = travel(ctx, state, 'cellar').state;
    expect(state.party[1]!.resources['sanity']!.current).toBe(sanityBefore - 1);
    state = alternating(interact(ctx, state, 'the-ritual').state);
    expect(state.pending).toEqual({ type: 'combat', combat: 'cellar-ritual', clue: 'the-ritual' });
    expect(state.environment.map((m) => m.value)).toEqual([-25]);
    expect(state.combat?.order).toEqual(['c1', 'cultist-1', 'c2', 'cultist-2', 'armed-cultist-1', 'hound-1']);
    // The fight weakens its two plain cultists; the armed one keeps the enemy's own health.
    expect(state.combat?.enemies.map((e) => e.maxHealth)).toEqual([4, 4, 9, 15]);
    // Fight: our rolls succeed, theirs miss, until nobody stands against us.
    const enemyMiss = [any, any, high, any, any, high, any, any, high, any, any, high];
    for (let i = 0; i < 60 && state.combat; i++) {
      const target = state.combat.enemies.find((e) => !e.down)!;
      state = combatAttack(ctx, force(state, low, ...enemyMiss), target.id).state;
    }
    expect(state.combat).toBeUndefined();
    expect(state.party.every((c) => !c.down)).toBe(true);
    expect(state.counters['cultists-defeated']).toBe(3);
    expect(state.counters['hounds-defeated']).toBe(1);
    expect(state.ending).toBe('ritual-interrupted');
    expect(state.flags['professor-alive']).toBe(true);
    expect(state.counters['rituals-stopped']).toBe(1);
    expect(state.party.some((c) => c.inventory.some((e) => e.item === 'order-medallion'))).toBe(true);
    expect(() => travel(ctx, state, 'hallway')).toThrow(/ended/);
  });

  it('fails the lockpick, keeps the clue open and lets another approach through', () => {
    let { state } = start(ctx, { party: [{ archetype: 'investigator' }, { archetype: 'fighter' }], seed: 'fail' });
    state = travel(ctx, state, 'professors-study').state;
    state = choose(ctx, force(state, (r) => r >= 60 && r <= 90), { clue: 'desk-drawer' }, 'lockpick').state;
    expect(state.goals['find-trail']).toBeUndefined();
    expect(state.clues['desk-drawer']).toBeUndefined();
    expect(locationView(ctx, state).clues.find((c) => c.clue.id === 'desk-drawer')?.display).toBe('available');
    // Fumble breaks the picks: lockpicking drops from 60 to 45.
    state = choose(ctx, force(state, (r) => r >= 96), { clue: 'desk-drawer' }, 'lockpick').state;
    expect(state.party[0]!.inventory.some((e) => e.item === 'lockpick-set')).toBe(false);
    expect(optionsView(ctx, state, { clue: 'desk-drawer' }).options[0]!.check?.target).toBe(30);
    state = choose(ctx, force(state, low), { clue: 'desk-drawer' }, 'force').state;
    expect(state.flags['study-vandalized']).toBe(true);
    expect(state.goals['find-trail']).toBe(1);
  });

  it('rolls the notice when a thing is looked at: a miss tells the plain look, a success finds it', () => {
    const { state } = start(ctx, { party: [{ archetype: 'fighter' }], seed: 'look' });
    // fighter: spot 40. The coat has no difficulty; 90 misses, 15 finds.
    const s = travel(ctx, state, 'professors-study').state;
    const missed = interact(ctx, force(s, (r) => r === 90), 'coat-on-chair');
    expect(missed.events.find((e) => e.kind === 'check')).toMatchObject({ text: { en: expect.stringContaining('wool coat') } });
    const coat = locationView(ctx, missed.state).clues.find((c) => c.clue.id === 'coat-on-chair')!;
    expect(coat.display).toBe('resolved');
    expect(coat.record).toBeDefined();
    // With no way back, a look that came up short is final.
    expect(() => interact(ctx, missed.state, 'coat-on-chair')).toThrow(/not available/);

    const found = interact(ctx, force(s, low), 'coat-on-chair');
    expect(found.state.clues['coat-on-chair']).toBe('resolved');
    expect(found.events.filter((e) => e.kind === 'text').at(-1)).toMatchObject({ text: { en: expect.stringContaining('salt') } });
  });

  it('keeps a glimpsed thing open while its way back is ahead, and greys the area once all is done', () => {
    const { state } = start(ctx, { party: [{ archetype: 'fighter' }], seed: 'glimpse' });
    // fighter: spot 40, the wastebasket -10: target 30, 35 is a partial roll.
    let s = travel(ctx, state, 'professors-study').state;
    s = interact(ctx, force(s, (r) => r === 35), 'wastebasket').state;
    expect(s.clues['wastebasket']).toBe('glimpsed');
    let basket = locationView(ctx, s).clues.find((c) => c.clue.id === 'wastebasket')!;
    // The fighter has no lantern: the mark stays lit, the hint says what might help.
    expect([basket.display, basket.ready, basket.phase]).toEqual(['available', false, 'look']);
    expect(basket.retryHint).toBeDefined();
    expect(() => interact(ctx, s, 'wastebasket')).toThrow(/not available/);

    applyEffects(ctx, s, fx({ type: 'addItem', item: 'lantern' }));
    basket = locationView(ctx, s).clues.find((c) => c.clue.id === 'wastebasket')!;
    expect([basket.ready, basket.retryHint]).toEqual([true, undefined]);
    // The one more go misses again: now it is done for good.
    s = interact(ctx, force(s, (r) => r === 90), 'wastebasket').state;
    basket = locationView(ctx, s).clues.find((c) => c.clue.id === 'wastebasket')!;
    expect(basket.display).toBe('resolved');
    expect(() => interact(ctx, s, 'wastebasket')).toThrow(/not available/);

    // The desk area greys only when everything in it is done.
    const desk = () => locationView(ctx, s).areas.find((a) => a.area.id === 'study-desk')!.done;
    expect(desk()).toBe(false);
    s = interact(ctx, s, 'desk-papers').state;
    expect(desk()).toBe(false);
    s = choose(ctx, force(s, low), { clue: 'desk-drawer' }, 'force').state;
    expect(desk()).toBe(true);
  });

  it('closes a failed check that names a way back and opens it again once', () => {
    const { state } = start(ctx, { party: [{ archetype: 'fighter' }], seed: 'symbol' });
    let s = travel(ctx, state, 'professors-study').state;
    s = interact(ctx, force(s, high), 'wall-symbol').state;
    let symbol = locationView(ctx, s).clues.find((c) => c.clue.id === 'wall-symbol')!;
    expect([symbol.display, symbol.ready]).toEqual(['available', false]);
    applyEffects(ctx, s, fx({ type: 'addItem', item: 'professors-letters' }));
    s = interact(ctx, force(s, (r) => r === 5), 'wall-symbol').state;
    expect(s.flags['knows-the-order']).toBe(true);
    symbol = locationView(ctx, s).clues.find((c) => c.clue.id === 'wall-symbol')!;
    expect(symbol.display).toBe('resolved');
  });

  it('fires timed events and the deadline', () => {
    const { state } = start(ctx, { party: [{ archetype: 'mystic' }], seed: 'time' });
    const s = structuredClone(state);
    applyEffects(ctx, s, fx({ type: 'passTime', minutes: 700 }));
    expect(s.flags['library-closed']).toBe(true);
    expect(s.firedEvents).toEqual(['library-closes']);
    expect(s.ending).toBeUndefined();
    applyEffects(ctx, s, fx({ type: 'passTime', minutes: 100 }));
    expect(s.flags['ritual-begun']).toBe(true);
    expect(s.party[0]!.resources['sanity']!.current).toBe(9);
    applyEffects(ctx, s, fx({ type: 'passTime', minutes: 200 }));
    expect(s.ending).toBe('too-late');
    expect(s.flags['professor-lost']).toBe(true);
    expect(clockView(ctx, s).day).toBe(2);
  });

  it('draws a travel event and resolves it through choose', () => {
    let { state } = start(ctx, { party: [{ archetype: 'investigator' }], seed: 'event' });
    state.flags['knows-the-order'] = true;
    state = travel(ctx, state, 'professors-house').state;
    // percent roll <= 20 -> event; then the weighted draw; "followed" needs the flag and is in the deck.
    let drawn: typeof state | undefined;
    for (let attempt = 0; attempt < 50 && !drawn; attempt++) {
      const s = travel(ctx, { ...state, rng: state.rng + attempt }, 'general-store').state;
      if (s.pending?.type === 'event' && s.pending.event === 'followed') drawn = s;
    }
    expect(drawn).toBeDefined();
    const opts = optionsView(ctx, drawn!, { event: 'followed' });
    expect(opts.options.map((o) => o.option.id)).toEqual(['confront', 'lose-him']);
    expect(() => interact(ctx, drawn!, 'counter')).toThrow(/pending/);
    const after = choose(ctx, force(drawn!, high), { event: 'followed' }, 'lose-him').state;
    expect(after.pending).toBeUndefined();
    expect(after.flags['order-knows-party']).toBe(true);
    expect(after.minutes).toBe(drawn!.minutes + 15);
  });

  it('uses consumables', () => {
    let { state } = start(ctx, { party: [{ archetype: 'fighter' }], seed: 'items' });
    applyEffects(ctx, state, fx({ type: 'changeResource', resource: 'health', delta: -5 }));
    expect(state.party[0]!.resources['health']!.current).toBe(7);
    state = useItem(ctx, state, 'c1', 'bandage').state;
    expect(state.party[0]!.resources['health']!.current).toBe(10);
    expect(state.party[0]!.inventory.find((e) => e.item === 'bandage')?.quantity).toBe(1);
    expect(() => useItem(ctx, state, 'c1', 'knife')).toThrow(/cannot be used/);
  });
});
