import { Directive, ElementRef, inject } from '@angular/core';

/** True while the key belongs to a text field, so shortcuts leave it alone. */
export function typing(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('input, textarea, select, [contenteditable="true"]') !== null;
}

/**
 * The digits of play (design bible 08): inside the host, the options the player can take are
 * the `.opt` buttons, numbered in order by a CSS counter; the digit 1-9 presses the matching
 * one. A disabled option keeps its number and does nothing.
 */
@Directive({
  selector: '[appDigitKeys]',
  host: { '(document:keydown)': 'onKey($event)' },
})
export class DigitKeys {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected onKey(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || typing(event.target)) return;
    if (!/^[1-9]$/.test(event.key)) return;
    const option = this.host.nativeElement.querySelectorAll<HTMLButtonElement>('.opt')[Number(event.key) - 1];
    if (!option) return;
    event.preventDefault();
    if (!option.disabled) option.click();
  }
}
