import type { Scene, UniverseScenes } from '@rpg-engine/content-schema';
import { served } from './assets';

/** The screens outside play that stand on a scene painting (design bible 06). */
export type SceneKind = 'title' | 'settings' | 'picker';

/** One pick per universe and screen for this opening of the game, so going back and forth does not reshuffle the painting. */
const picks = new Map<string, string>();

/**
 * Draws the painting a screen shows: a random one from the pool the first time, the same one
 * afterwards while the page lives. Pure interface randomness, so `Math.random` is fine here;
 * tests pass their own `random`.
 */
export function pickScene(universeId: string, kind: SceneKind, pool: readonly Scene[], random: () => number = Math.random): Scene | undefined {
  if (pool.length === 0) return undefined;
  const key = `${universeId}/${kind}`;
  const keptId = picks.get(key);
  const kept = keptId === undefined ? undefined : pool.find((s) => s.id === keptId);
  if (kept) return kept;
  const drawn = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))]!;
  picks.set(key, drawn.id);
  return drawn;
}

/** The pool a screen draws from: the settings pool falls back to the title pool (content model). */
export function scenePool(scenes: UniverseScenes | undefined, kind: SceneKind): readonly Scene[] {
  if (!scenes) return [];
  return kind === 'settings' && scenes.settings.length > 0 ? scenes.settings : scenes.title;
}

/** URL of a scene image: scene paths are relative to the universe folder under `content/`. */
export function sceneUrl(universeDir: string, scene: Scene): string {
  return served(`content/${universeDir}/${scene.image}`);
}

/** URL of a game-level scene (`content/game.yaml`): its paths are relative to `content/`. */
export function gameSceneUrl(scene: Scene): string {
  return served(`content/${scene.image}`);
}

/** Forgets this opening's picks (tests). */
export function resetScenePicks(): void {
  picks.clear();
}
