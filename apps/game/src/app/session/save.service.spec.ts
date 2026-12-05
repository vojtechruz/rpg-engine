import 'fake-indexeddb/auto';
import { TestBed } from '@angular/core/testing';
import type { GameState, SaveSummary } from '@rpg-engine/core';
import { SaveService, type SaveRecord } from './save.service';

const summary: SaveSummary = {
  universeId: 'u',
  scenarioId: 's',
  scenariosCompleted: 0,
  scenarioName: 'S',
  actName: 'A',
  locationName: 'L',
  day: 1,
  hour: 8,
  minute: 0,
  minutes: 0,
  party: [],
  cluesResolved: 0,
  cluesTotal: 1,
  inCombat: false,
};

const record = (id: string, savedAt: number): SaveRecord => ({
  id,
  label: id,
  savedAt,
  summary,
  state: { version: 1, universeId: 'u', scenarioId: 's' } as unknown as GameState,
});

describe('SaveService', () => {
  it('stores, lists newest first and deletes records', async () => {
    const service = TestBed.inject(SaveService);
    expect(await service.put(record('slot-1', 1))).toBe(true);
    expect(await service.put(record('autosave', 2))).toBe(true);
    expect(service.saves().map((s) => s.id)).toEqual(['autosave', 'slot-1']);
    expect(service.get('slot-1')?.savedAt).toBe(1);
    await service.put(record('slot-1', 3));
    expect(service.saves().map((s) => s.id)).toEqual(['slot-1', 'autosave']);
    await service.delete('autosave');
    expect(service.saves().map((s) => s.id)).toEqual(['slot-1']);
    expect(service.error()).toBeUndefined();
  });
});
