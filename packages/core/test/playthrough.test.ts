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
  combatAttack,
  start,
  travel,
  useItem,
} from '../src/index.js';
import { any, force, fx, high, loadExample, low } from './helpers.js';

const ctx = loadExample();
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

    // Study: both notice checks succeed.
    state = travel(ctx, force(state, low, low), 'professors-study').state;
    expect(state.minutes).toBe(1);
    expect(state.clues['desk-drawer']).toBe('noticed');
    expect(state.clues['wall-symbol']).toBe('noticed');
    view = locationView(ctx, state);
    expect(view.clues.map((c) => [c.clue.id, c.display])).toEqual([
      ['desk-papers', 'available'],
      ['desk-drawer', 'available'],
      ['wall-symbol', 'available'],
      ['bookshelf', 'available'],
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
    expect(view.clues.map((c) => [c.clue.id, c.display])).toEqual([
      ['desk-papers', 'available'],
      ['desk-drawer', 'resolved'],
      ['wall-symbol', 'resolved'],
      ['bookshelf', 'available'],
      ['window-view', 'available'],
    ]);
    state = interact(ctx, state, 'window-view').state;
    expect(state.flags['harbor-connection']).toBe(true);
    state = interact(ctx, state, 'bookshelf').state;
    expect(state.clues['bookshelf']).toBeUndefined();
    expect(locationView(ctx, state).clues.find((c) => c.clue.id === 'bookshelf')?.display).toBe('available');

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
    state = interact(ctx, state, 'the-ritual').state;
    expect(state.pending).toEqual({ type: 'combat', combat: 'cellar-ritual', clue: 'the-ritual' });
    expect(state.environment.map((m) => m.value)).toEqual([-25]);
    expect(state.combat?.order).toEqual(['c1', 'cultist-1', 'c2', 'armed-cultist-1', 'hound-1']);
    // Fight: our rolls succeed, theirs miss, until nobody stands against us.
    const enemyMiss = [any, any, high, any, any, high, any, any, high];
    for (let i = 0; i < 60 && state.combat; i++) {
      const target = state.combat.enemies.find((e) => !e.down)!;
      state = combatAttack(ctx, force(state, low, ...enemyMiss), target.id).state;
    }
    expect(state.combat).toBeUndefined();
    expect(state.party.every((c) => !c.down)).toBe(true);
    expect(state.counters['cultists-defeated']).toBe(2);
    expect(state.counters['hounds-defeated']).toBe(1);
    expect(state.ending).toBe('ritual-interrupted');
    expect(state.flags['professor-alive']).toBe(true);
    expect(state.counters['rituals-stopped']).toBe(1);
    expect(state.party.some((c) => c.inventory.some((e) => e.item === 'order-medallion'))).toBe(true);
    expect(() => travel(ctx, state, 'hallway')).toThrow(/ended/);
  });

  it('fails the lockpick, keeps the clue open and lets another approach through', () => {
    let { state } = start(ctx, { party: [{ archetype: 'investigator' }, { archetype: 'fighter' }], seed: 'fail' });
    state = travel(ctx, force(state, low, low), 'professors-study').state;
    state = choose(ctx, force(state, (r) => r >= 60 && r <= 90), { clue: 'desk-drawer' }, 'lockpick').state;
    expect(state.goals['find-trail']).toBeUndefined();
    expect(state.clues['desk-drawer']).toBe('noticed');
    // Fumble breaks the picks: lockpicking drops from 60 to 45.
    state = choose(ctx, force(state, (r) => r >= 96), { clue: 'desk-drawer' }, 'lockpick').state;
    expect(state.party[0]!.inventory.some((e) => e.item === 'lockpick-set')).toBe(false);
    expect(optionsView(ctx, state, { clue: 'desk-drawer' }).options[0]!.check?.target).toBe(30);
    state = choose(ctx, force(state, low), { clue: 'desk-drawer' }, 'force').state;
    expect(state.flags['study-vandalized']).toBe(true);
    expect(state.goals['find-trail']).toBe(1);
  });

  it('shows a glimpsed clue after a near miss and hides a clear miss', () => {
    const { state } = start(ctx, { party: [{ archetype: 'fighter' }], seed: 'glimpse' });
    // fighter: spot 40 + 10 = 50, occultism 10. Rolls: 55 -> partial (glimpsed), 90 -> failure (hidden).
    const s = travel(ctx, force(state, (r) => r === 55, (r) => r === 90), 'professors-study').state;
    expect(s.clues['desk-drawer']).toBe('glimpsed');
    expect(s.clues['wall-symbol']).toBeUndefined();
    const view = locationView(ctx, s);
    expect(view.clues.map((c) => [c.clue.id, c.display])).toEqual([
      ['desk-papers', 'available'],
      ['desk-drawer', 'glimpsed'],
      ['bookshelf', 'available'],
    ]);
    expect(view.clues[1]!.glimpsedText).toBeDefined();
    expect(() => interact(ctx, s, 'desk-drawer')).toThrow(/not available/);
    // Leaving and coming back gives the missed clue another chance.
    const back = travel(ctx, travel(ctx, s, 'hallway').state, 'professors-study');
    expect(back.state.noticedIn).toEqual(['wall-symbol']);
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
