/**
 * Threshold states of a resource bar (design bible 02, engine `tokens.yaml -> resource_thresholds`):
 * above half of the maximum `full`, at or below half `low`, at or below a quarter `critical`.
 * The stylesheet colours `.bar.low` and `.bar.critical` by the `health` (or `mental`) roles.
 */
export const RESOURCE_THRESHOLDS = { low: 0.5, critical: 0.25 } as const;

export type BarState = 'full' | 'low' | 'critical';

export function barState(current: number, max: number): BarState {
  if (max <= 0) return 'critical';
  const ratio = current / max;
  if (ratio <= RESOURCE_THRESHOLDS.critical) return 'critical';
  if (ratio <= RESOURCE_THRESHOLDS.low) return 'low';
  return 'full';
}
