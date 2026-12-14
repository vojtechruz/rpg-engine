import { Component, computed, inject, input } from '@angular/core';
import type { Degree } from '@rpg-engine/content-schema';
import { clueOutcome, type ClueRecord } from '@rpg-engine/core';
import { TextPipe } from '../content/text.pipe';
import { UiPipe } from '../i18n/ui.pipe';
import type { UiKey } from '../i18n/ui-strings';
import { GameSessionService } from '../session/game-session.service';
import { LogLinePipe } from '../session/log-line.pipe';
import { CheckRoll } from './check-roll';

/**
 * What the party's last work on a clue came to (design bible 06, "A clue is a state of the
 * scene"): when, how long, the roll at a larger size, the words of the outcome said once and a
 * line for each thing that came of it. The clue's view at the location and the casebook both
 * read it; only a record that is the last thing that happened lets its needle swing.
 */
@Component({
  selector: 'app-clue-record',
  imports: [TextPipe, UiPipe, LogLinePipe, CheckRoll],
  host: { class: 'clue-record' },
  template: `
    <span class="small-caps">{{ (resolved() ? 'clue.examinedAt' : 'clue.lastTryAt') | ui: { time: clockAt(record().ended) } }}@if (record().ended > record().started) { · {{ 'common.min' | ui: { n: record().ended - record().started } }} }</span>
    @for (e of outcome(); track $index) {
      @if (e.kind === 'check') {
        <div [class]="'check big ' + e.check.degree">
          <div class="row between">
            <strong>{{ session.characterName(e.check.rollerId) | t }} · {{ session.skillName(e.check.skill) | t }}</strong>
            <strong class="after-roll degree">{{ degreeKey(e.check.degree) | ui }}</strong>
          </div>
          <app-check-roll [check]="e.check" [still]="!fresh()" />
          <span class="small after-roll">{{ 'loc.rolled' | ui: { roll: e.check.roll, target: e.check.target } }}</span>
          <span class="muted small">
            @for (line of e.check.breakdown; track $index) {
              {{ line.label | t }} {{ line.value > 0 && !$first ? '+' : '' }}{{ line.value }}@if (!$last) { · }
            }
          </span>
          @if (e.text) { <p class="clue-said after-roll">{{ e.text | t }}</p> }
        </div>
      } @else if (e.kind === 'text' || e.kind === 'narration') {
        <p class="clue-said" [class.after-roll]="afterCheck($index)">{{ e.text | t }}</p>
      } @else if (e.kind !== 'clue') {
        @if (e | logLine; as line) { <span class="small clue-gain after-roll">{{ line }}</span> }
      }
    }
  `,
})
export class ClueRecordView {
  protected readonly session = inject(GameSessionService);
  readonly clue = input.required<string>();
  readonly record = input.required<ClueRecord>();
  /** The clue is done with: the record is its outcome, not the last try. */
  readonly resolved = input(false);
  /** Never let the roll swing (the casebook reads old records only). */
  readonly still = input(false);

  /** What the work wrote to the log; the narrator's repeat of a check's words is left out. */
  protected readonly outcome = computed(() => {
    const state = this.session.state();
    this.record();
    const entries = state ? clueOutcome(state, this.clue()) : [];
    return entries.filter((e, i) => {
      const before = entries[i - 1];
      return !(e.kind === 'narration' && before?.kind === 'check' && JSON.stringify(before.text) === JSON.stringify(e.text));
    });
  });
  protected readonly fresh = computed(() => !this.still() && this.record().to === this.session.log().length);
  /** A line after a check waits for the needle like the check's own words. */
  protected afterCheck(index: number): boolean {
    return this.outcome().slice(0, index).some((e) => e.kind === 'check');
  }
  protected degreeKey(degree: Degree): UiKey {
    return `degree.${degree}`;
  }
  protected clockAt(minute: number): string {
    return this.session.clockAt(minute);
  }
}
