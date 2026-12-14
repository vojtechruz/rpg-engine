import { describe, expect, it } from 'vitest';
import { casebook, clueOutcome, dialogueChoose, dialogueView, endDialogue, interact, locationView, start, travel } from '../src/index.js';
import { force, high, loadExample, low } from './helpers.js';

// What the party's work on a clue leaves behind, and the casebook read from it.
const ctx = loadExample();

function atLibrary() {
  const { state } = start(ctx, { party: [{ archetype: 'investigator', main: true }, { archetype: 'fighter' }], seed: 'record' });
  // High rolls: no random event on the way.
  return travel(ctx, force(travel(ctx, force(state, high), 'professors-house').state, high), 'university-library').state;
}

describe('clue record', () => {
  it('keeps the stretch of the log a check left, with the clock around it', () => {
    const before = atLibrary();
    const after = interact(ctx, force(before, low), 'restricted-section').state;
    const record = after.clueRecords?.['restricted-section'];
    expect(record).toMatchObject({ location: 'university-library', started: before.minutes, ended: before.minutes + 120, from: before.log.length, to: after.log.length, times: 1 });
    const kinds = clueOutcome(after, 'restricted-section').map((e) => e.kind);
    expect(kinds[0]).toBe('text');
    expect(kinds).toContain('check');
    expect(kinds).toContain('goal');
    expect(locationView(ctx, after).clues.find((c) => c.clue.id === 'restricted-section')).toMatchObject({ display: 'resolved', record });
  });

  it('records a failed try too, and counts the tries', () => {
    const failed = interact(ctx, force(atLibrary(), high), 'restricted-section').state;
    expect(failed.clues['restricted-section']).not.toBe('resolved');
    expect(failed.clueRecords?.['restricted-section']?.times).toBe(1);
    expect(locationView(ctx, failed).clues.find((c) => c.clue.id === 'restricted-section')?.record).toBeDefined();
    const again = interact(ctx, force(failed, low), 'restricted-section').state;
    expect(again.clueRecords?.['restricted-section']).toMatchObject({ times: 2, from: failed.log.length });
  });

  it('follows a dialogue to its end', () => {
    let state = interact(ctx, atLibrary(), 'librarian').state;
    const opened = state.clueRecords?.['librarian'];
    expect(opened?.times).toBe(1);
    for (let i = 0; i < 12 && state.pending?.type === 'dialogue'; i++) {
      const options = dialogueView(ctx, state)!.options.filter((o) => o.available);
      state = options.length > 0 ? dialogueChoose(ctx, force(state, low), options[0]!.index).state : endDialogue(ctx, state).state;
    }
    expect(state.pending).toBeUndefined();
    expect(state.clues['librarian']).toBe('resolved');
    expect(state.clueRecords?.['librarian']).toMatchObject({ from: opened!.from, to: state.log.length, times: 1 });
  });

  it('is empty for a clue never engaged and survives a save from before the records', () => {
    const state = atLibrary();
    expect(clueOutcome(state, 'restricted-section')).toEqual([]);
    delete state.clueRecords;
    expect(interact(ctx, force(state, low), 'restricted-section').state.clueRecords?.['restricted-section']?.times).toBe(1);
  });
});

describe('casebook', () => {
  it('lists the places the party has been to with the clues it knows of', () => {
    const book = casebook(ctx, atLibrary());
    expect(book.places.map((p) => p.location.id)).toContain('university-library');
    expect(book.places.find((p) => p.current)?.location.id).toBe('university-library');
    expect(book.places.find((p) => p.current)?.clues.map((c) => [c.clue.id, c.status])).toEqual([
      ['restricted-section', 'open'],
      ['librarian', 'open'],
    ]);
    expect(book.findings).toEqual([]);
  });

  it('turns a successful check into a finding and keeps the clue when the place hides it', () => {
    const solved = interact(ctx, force(atLibrary(), low), 'restricted-section').state;
    let book = casebook(ctx, solved);
    expect(book.places.find((p) => p.current)?.clues[0]).toMatchObject({ status: 'resolved' });
    expect(book.findings.map((f) => f.clue.id)).toEqual(['restricted-section']);
    expect(book.findings[0]?.at).toBe(solved.clueRecords!['restricted-section']!.ended);
    // The library closes: its clues go from the painting, the solved one stays in the book.
    solved.flags['library-closed'] = true;
    book = casebook(ctx, solved);
    expect(book.places.find((p) => p.current)?.clues.map((c) => c.clue.id)).toEqual(['restricted-section']);
  });

  it('does not tell of a clue the party has not noticed', () => {
    const { state } = start(ctx, { party: [{ archetype: 'investigator', main: true }], seed: 'unseen' });
    // High rolls fail both notice checks of the study.
    const study = travel(ctx, force(state, high, high, high), 'professors-study').state;
    const listed = casebook(ctx, study).places.find((p) => p.current)!.clues;
    expect(listed.length).toBeGreaterThan(0);
    for (const c of listed) {
      if (c.clue.notice) expect(study.clues[c.clue.id]).toBe(c.status === 'glimpsed' ? 'glimpsed' : 'noticed');
    }
    expect(study.clues['desk-drawer']).not.toBe('noticed');
    expect(listed.filter((c) => c.status === 'open').map((c) => c.clue.id)).not.toContain('desk-drawer');
  });

  it('keeps the clues of an area with their area, and says when the area is done', () => {
    const { state } = start(ctx, { party: [{ archetype: 'investigator', main: true }], seed: 'area' });
    // Low rolls: both notice checks of the study pass.
    const study = travel(ctx, force(state, low, low, low), 'professors-study').state;
    const view = locationView(ctx, study);
    expect(view.areas.map((a) => [a.area.id, a.done])).toEqual([['study-desk', false]]);
    expect(view.clues.filter((c) => c.clue.area === 'study-desk').map((c) => c.clue.id)).toEqual(['desk-papers', 'desk-drawer']);
    const read = interact(ctx, study, 'desk-papers').state;
    expect(locationView(ctx, read).areas[0]!.done).toBe(false);
    expect(casebook(ctx, read).findings.map((f) => f.clue.id)).toEqual(['desk-papers']);
  });
});
