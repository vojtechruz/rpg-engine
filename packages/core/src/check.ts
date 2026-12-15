import type { Check, Degree, LocalizedText, Modifier, Outcome } from '@rpg-engine/content-schema';
import { effectiveSkill } from './character.js';
import type { EngineContext } from './context.js';
import { rollDie } from './rng.js';
import type { CharacterState, CheckBreakdownLine, CheckRecord, GameState } from './state.js';

/** Degree of a d100 roll against a target, per the universe's `settings.degrees`. */
export function degreeOf(roll: number, target: number, degrees: EngineContext['universe']['settings']['degrees']): Degree {
  if (roll <= Math.max(1, Math.floor(target / degrees.criticalDivisor))) return 'critical';
  if (roll <= target) return 'success';
  if (roll >= degrees.fumbleFrom) return 'fumble';
  if (roll <= target + degrees.partialMargin) return 'partial';
  return 'failure';
}

/** Probability (0..1) that a d100 lands on or under the target. */
export function successChance(target: number): number {
  return Math.min(100, Math.max(0, target)) / 100;
}

export interface OddsBand {
  index: number;
  count: number;
  label: LocalizedText;
}

const defaultBands: LocalizedText[] = [
  { cs: 'Beznadějné', en: 'Hopeless' },
  { cs: 'Nepravděpodobné', en: 'Unlikely' },
  { cs: 'Vyrovnané', en: 'Even' },
  { cs: 'Pravděpodobné', en: 'Likely' },
  { cs: 'Téměř jisté', en: 'Near certain' },
];

/** Maps a target to one of the universe's 3-5 odds bands (uniform width). */
export function oddsBand(ctx: EngineContext, target: number): OddsBand {
  const labels = ctx.universe.settings.oddsBands ?? defaultBands;
  const count = labels.length;
  const index = Math.min(count - 1, Math.floor(successChance(target) * count));
  return { index, count, label: labels[index] ?? labels[0] ?? '' };
}

export interface CheckPreview {
  rollerId: string;
  target: number;
  breakdown: CheckBreakdownLine[];
  chance: number;
  band: OddsBand;
}

/** Target number and its breakdown without rolling; what the UI shows before the player commits. */
export function previewCheck(
  ctx: EngineContext,
  state: GameState,
  roller: CharacterState,
  skill: string,
  modifiers: Modifier[] = [],
): CheckPreview {
  const eff = effectiveSkill(ctx, state, roller, skill);
  const skillName = ctx.skills.get(skill)?.name ?? skill;
  const breakdown: CheckBreakdownLine[] = [{ label: skillName, value: eff.base }, ...eff.breakdown];
  for (const m of modifiers) if (m.value !== 0) breakdown.push({ label: m.label, value: m.value });
  for (const m of state.environment) if (m.value !== 0) breakdown.push({ label: m.label, value: m.value });
  const target = Math.max(0, breakdown.reduce((s, l) => s + l.value, 0));
  return { rollerId: roller.id, target, breakdown, chance: successChance(target), band: oddsBand(ctx, target) };
}

/** A d100 for the state: a roll the developer console queued (`state.dev.rolls`) when one waits, else the dice. */
export function rollD100(state: GameState): number {
  const forced = state.dev?.rolls?.shift();
  if (forced !== undefined) return forced;
  const rolled = rollDie(state.rng, 100);
  state.rng = rolled.state;
  return rolled.value;
}

/**
 * Rolls the check for a character, advances the RNG and applies skill growth.
 * Does not log and does not apply outcomes; `runCheck` in effects.ts does.
 */
export function performCheck(
  ctx: EngineContext,
  state: GameState,
  roller: CharacterState,
  input: { skill: string; modifiers?: Modifier[] | undefined; passive?: boolean | undefined },
): CheckRecord {
  const preview = previewCheck(ctx, state, roller, input.skill, input.modifiers ?? []);
  const roll = rollD100(state);
  const degree = degreeOf(roll, preview.target, ctx.universe.settings.degrees);
  const passive = input.passive ?? false;
  if (!passive) growSkill(ctx, state, roller, input.skill, degree);
  return {
    skill: input.skill,
    rollerId: roller.id,
    breakdown: preview.breakdown,
    target: preview.target,
    roll,
    degree,
    passive,
  };
}

/** How far a skill is on its way to the next point: practice gathered and practice the point needs. */
export interface SkillProgress {
  xp: number;
  need: number;
}

/** A skill's way to its next point, as `growSkill` counts it; none where the skill cannot grow (growth off, the skill does not grow by use, or it is at 100). */
export function skillProgress(ctx: EngineContext, c: CharacterState, skill: string): SkillProgress | undefined {
  if (!ctx.universe.settings.skillGrowth || !ctx.skills.get(skill)?.growsByUse) return undefined;
  const value = c.skills[skill] ?? 0;
  if (value >= 100) return undefined;
  return { xp: c.skillXp[skill] ?? 0, need: Math.max(1, Math.floor(value / 10)) };
}

/** Learning by doing: failures teach more; higher skills need more practice per point. */
export function growSkill(ctx: EngineContext, state: GameState, c: CharacterState, skill: string, degree: Degree): void {
  if (!ctx.universe.settings.skillGrowth) return;
  const def = ctx.skills.get(skill);
  if (!def || !def.growsByUse) return;
  const current = c.skills[skill] ?? 0;
  if (current >= 100) return;
  const gained = degree === 'failure' || degree === 'partial' ? 2 : 1;
  let xp = (c.skillXp[skill] ?? 0) + gained;
  let value = current;
  let threshold = Math.max(1, Math.floor(value / 10));
  while (xp >= threshold && value < 100) {
    xp -= threshold;
    value += 1;
    threshold = Math.max(1, Math.floor(value / 10));
  }
  c.skillXp[skill] = xp;
  if (value !== current) {
    c.skills[skill] = value;
    state.log.push({ t: state.minutes, kind: 'skill', who: c.id, skill, value });
  }
}

/** Outcome for a degree with the documented fallbacks. */
export function outcomeFor(check: Check, degree: Degree): Outcome {
  const o = check.outcomes;
  switch (degree) {
    case 'critical':
      return o.critical ?? o.success;
    case 'success':
      return o.success;
    case 'partial':
      return o.partial ?? o.failure;
    case 'fumble':
      return o.fumble ?? o.failure;
    case 'failure':
      return o.failure;
  }
}

export function isSuccess(degree: Degree): boolean {
  return degree === 'critical' || degree === 'success' || degree === 'partial';
}
