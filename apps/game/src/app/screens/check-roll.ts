import { Component, effect, input, signal, untracked } from '@angular/core';

import { ROLL_STEPS, ROLL_STEP_MS, rollPlays } from '../session/roll-timing';

/**
 * The positions of a needle that settles on `roll`: every value is a d100 face (1-100), the
 * swings shrink step by step and the last value is the roll itself.
 */
export function spinValues(roll: number, steps: number, random: () => number): number[] {
  const values: number[] = [];
  for (let i = 0; i < steps - 1; i++) {
    const swing = (random() * 2 - 1) * 60 * (1 - i / steps);
    values.push(Math.min(100, Math.max(1, Math.round(roll + swing))));
  }
  values.push(roll);
  return values;
}

/** Rolls already shown: coming back to the screen does not roll them again. */
const played = new WeakSet<object>();

/**
 * The roll as an event (design bible 06, 09): a scale of the d100 with the part that succeeds
 * tinted, a needle that swings and rests on the roll, and the number. While it swings the host
 * carries `rolling`, and the card hides the outcome until it rests. Decoration only: the words
 * of the outcome follow in the card, so the host is hidden from assistive technology, and under
 * reduced motion the needle stands on the roll at once.
 */
@Component({
  selector: 'app-check-roll',
  template: `
    <span class="roll-scale">
      <span class="roll-zone" [style.width.%]="zone()"></span>
      <span class="roll-needle" [style.left.%]="shown()"></span>
    </span>
    <span class="roll-number">{{ shown() }}</span>
  `,
  host: { class: 'check-roll', '[class.rolling]': 'rolling()', 'aria-hidden': 'true' },
})
export class CheckRoll {
  readonly check = input.required<{ roll: number; target: number }>();
  /** A roll read back from a record: the needle stands on it and never swings. */
  readonly still = input(false);
  protected readonly shown = signal(0);
  protected readonly rolling = signal(false);

  constructor() {
    effect((onCleanup) => {
      const check = this.check();
      const timer = untracked(() => this.play(check));
      onCleanup(() => clearInterval(timer));
    });
  }

  protected zone(): number {
    return Math.min(100, Math.max(0, this.check().target));
  }

  private play(check: { roll: number; target: number }): ReturnType<typeof setInterval> | undefined {
    const still = this.still() || played.has(check) || !rollPlays();
    played.add(check);
    if (still) {
      this.shown.set(check.roll);
      this.rolling.set(false);
      return undefined;
    }
    const values = spinValues(check.roll, ROLL_STEPS, Math.random);
    let i = 0;
    this.rolling.set(true);
    this.shown.set(values[0] ?? check.roll);
    const timer = setInterval(() => {
      i += 1;
      this.shown.set(values[i] ?? check.roll);
      if (i >= values.length - 1) {
        clearInterval(timer);
        this.rolling.set(false);
      }
    }, ROLL_STEP_MS);
    return timer;
  }
}
