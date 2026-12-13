import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { UiPipe } from '../i18n/ui.pipe';
import { ConfirmService } from './confirm.service';

/**
 * Draws `ConfirmService`'s question as a native modal dialog: the page behind is inert, focus
 * stays inside, Escape and a click beside the box mean "no". Focus starts on Cancel, so Enter
 * pressed by habit destroys nothing. Keys do not leave the dialog, so the game's own shortcuts
 * (digits, M, Escape to the menu) stay quiet while it is open.
 */
@Component({
  selector: 'app-confirm-host',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiPipe],
  template: `
    <dialog #dialog class="confirm" aria-labelledby="confirm-title" (cancel)="$event.preventDefault(); confirm.answer(false)" (click)="onClick($event)" (keydown)="$event.stopPropagation()">
      @if (confirm.request(); as r) {
        <div class="confirm-box col gap">
          <h2 id="confirm-title">{{ r.title | ui: r.params }}</h2>
          @if (r.text) { <p class="small">{{ r.text | ui: r.params }}</p> }
          <div class="row gap confirm-actions">
            <button type="button" class="btn" (click)="confirm.answer(false)">{{ 'set.cancel' | ui }}</button>
            <button type="button" class="btn" [class.danger]="r.danger" [class.primary]="!r.danger" (click)="confirm.answer(true)">{{ r.confirm | ui }}</button>
          </div>
        </div>
      }
    </dialog>
  `,
})
export class ConfirmHost {
  protected readonly confirm = inject(ConfirmService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    effect(() => {
      const el = this.dialog().nativeElement;
      const open = this.confirm.request() !== undefined;
      if (open && !el.open) {
        el.showModal();
        // The box is drawn after the dialog opens, so its `autofocus` comes too late: focus Cancel by hand.
        setTimeout(() => el.querySelector<HTMLButtonElement>('button')?.focus());
      } else if (!open && el.open) el.close();
    });
  }

  /** A click on the dialog element itself is a click on the backdrop: the box fills the dialog. */
  protected onClick(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.confirm.answer(false);
  }
}
