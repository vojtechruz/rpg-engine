import type { Effect, ScriptArgs } from '@rpg-engine/content-schema';
import type { GameState } from './state.js';

/** Read-only view a script receives. Scripts return effects; they never mutate state. */
export interface ScriptContext {
  state: Readonly<GameState>;
  actorId: string | undefined;
  targetId: string | undefined;
  args: ScriptArgs;
}

export type ConditionScript = (ctx: ScriptContext) => boolean;
export type EffectScript = (ctx: ScriptContext) => Effect[];

/** Scripts a universe package registers by id, e.g. `lantern.on-use`. */
export class ScriptRegistry {
  private readonly conditions = new Map<string, ConditionScript>();
  private readonly effects = new Map<string, EffectScript>();

  registerCondition(id: string, fn: ConditionScript): this {
    this.conditions.set(id, fn);
    return this;
  }

  registerEffect(id: string, fn: EffectScript): this {
    this.effects.set(id, fn);
    return this;
  }

  condition(id: string): ConditionScript | undefined {
    return this.conditions.get(id);
  }

  effect(id: string): EffectScript | undefined {
    return this.effects.get(id);
  }
}
