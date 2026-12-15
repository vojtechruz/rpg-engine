import * as z from 'zod';
import { Scene } from '../universe/universe.js';

/** The pools of scene paintings the screens outside any universe draw from (design bible 06). */
export const GameScenes = z.strictObject({
  /** Behind the world picker; one drawn at random each time the game opens. Paths are relative to `content/`. */
  picker: z.array(Scene).default([]),
});
export type GameScenes = z.infer<typeof GameScenes>;

/**
 * The optional `content/game.yaml`: what belongs to the game as a whole rather than to one
 * universe. For now only the world picker's paintings.
 */
export const GameManifest = z.strictObject({
  scenes: GameScenes.default({ picker: [] }),
});
export type GameManifest = z.infer<typeof GameManifest>;
