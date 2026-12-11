import { Injectable, signal } from '@angular/core';
import type { GameState, SaveSummary } from '@rpg-engine/core';

export const AUTOSAVE_ID = 'autosave';
/** Where a game the developer console touched autosaves, so testing never overwrites the player's own autosave. */
export const DEV_AUTOSAVE_ID = 'autosave-dev';
export const MANUAL_SLOTS = ['slot-1', 'slot-2', 'slot-3'] as const;

export interface SaveRecord {
  id: string;
  label: string;
  savedAt: number;
  summary: SaveSummary;
  state: GameState;
  /** Image of the location the game was saved in (an app URL), for the save card; old saves have none. */
  thumb?: string;
}

const DB_NAME = 'rpg-engine';
const STORE = 'saves';

/**
 * Saves live in the browser's IndexedDB: one autosave plus manual slots.
 * The whole game state is stored as is; the summary makes the slot cards
 * cheap to render.
 */
@Injectable({ providedIn: 'root' })
export class SaveService {
  readonly saves = signal<SaveRecord[]>([]);
  readonly error = signal<string | undefined>(undefined);
  private db: Promise<IDBDatabase> | undefined;

  constructor() {
    void this.refresh();
  }

  get(id: string): SaveRecord | undefined {
    return this.saves().find((s) => s.id === id);
  }

  async refresh(): Promise<void> {
    try {
      const all = await this.request<SaveRecord[]>('readonly', (store) => store.getAll());
      this.saves.set(all.sort((a, b) => b.savedAt - a.savedAt));
    } catch (err) {
      this.fail(err);
    }
  }

  async put(record: SaveRecord): Promise<boolean> {
    try {
      await this.request('readwrite', (store) => store.put(record));
      await this.refresh();
      return true;
    } catch (err) {
      this.fail(err);
      return false;
    }
  }

  async delete(id: string): Promise<void> {
    try {
      await this.request('readwrite', (store) => store.delete(id));
      await this.refresh();
    } catch (err) {
      this.fail(err);
    }
  }

  private fail(err: unknown): void {
    this.error.set(err instanceof Error ? err.message : String(err));
  }

  private open(): Promise<IDBDatabase> {
    this.db ??= new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB is not available; saves are disabled'));
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('could not open the save database'));
    });
    return this.db;
  }

  private async request<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await this.open();
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = run(tx.objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('save request failed'));
    });
  }
}
