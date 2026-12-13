import { Injectable, signal } from '@angular/core';
import type { UiKey } from '../i18n/ui-strings';

/** What the dialog asks. Texts are UI string keys with their parameters. */
export interface ConfirmRequest {
  title: UiKey;
  text?: UiKey | undefined;
  params?: Record<string, string | number> | undefined;
  /** Label of the button that goes ahead. */
  confirm: UiKey;
  /** The action destroys something (a save): the button is drawn as danger. */
  danger?: boolean | undefined;
}

/**
 * One question before an action that cannot be undone (design bible 06, "Confirming"): deleting or
 * overwriting a save, loading or starting a game over the one in progress. A screen awaits `ask`
 * and goes ahead only on `true`; `ConfirmHost` draws the question.
 */
@Injectable({ providedIn: 'root' })
export class ConfirmService {
  readonly request = signal<ConfirmRequest | undefined>(undefined);
  private resolve: ((answer: boolean) => void) | undefined;

  /** Asks and resolves with the answer. A question still open is answered "no" first. */
  ask(request: ConfirmRequest): Promise<boolean> {
    this.answer(false);
    this.request.set(request);
    return new Promise((resolve) => (this.resolve = resolve));
  }

  answer(yes: boolean): void {
    const resolve = this.resolve;
    this.resolve = undefined;
    this.request.set(undefined);
    resolve?.(yes);
  }
}
