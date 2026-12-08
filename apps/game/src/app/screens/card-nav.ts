import { afterNextRender, DestroyRef, Directive, ElementRef, inject, input } from '@angular/core';

/**
 * Arrow keys move between the cards of a row (`.menu-cards`, the world picker), so the menus
 * work like a game menu: arrows pick, Enter or Space confirms. With `cardNavFocus` the row takes
 * the focus when it appears, on its `.lead` or `.selected` card, else the first one.
 */
@Directive({
  selector: '[appCardNav]',
  host: { '(keydown)': 'onKey($event)' },
})
export class CardNav {
  readonly cardNavFocus = input(false);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    afterNextRender(() => {
      if (!this.cardNavFocus()) return;
      const host = this.host.nativeElement;
      // Cards arrive and enable while the content and the saves load: keep the focus on the best
      // card until then, but never once the player has moved it.
      const place = (): void => {
        const all = [...host.querySelectorAll<HTMLButtonElement>(':scope > .cover-card')];
        const start = all.find((c) => c.matches('.lead')) ?? all.find((c) => c.matches('.selected')) ?? all[0];
        const active = document.activeElement;
        const free = !active || active === document.body || host.contains(active);
        if (start && !start.disabled && free && active !== start) start.focus();
      };
      place();
      const observer = new MutationObserver(place);
      observer.observe(host, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'class'] });
      const stop = (): void => observer.disconnect();
      host.addEventListener('keydown', stop, { once: true });
      host.addEventListener('pointerdown', stop, { once: true });
      const timer = setTimeout(stop, 3000);
      this.destroyRef.onDestroy(() => {
        stop();
        clearTimeout(timer);
      });
    });
  }

  private cards(): HTMLElement[] {
    return [...this.host.nativeElement.querySelectorAll<HTMLElement>(':scope > .cover-card')].filter(
      (c) => !(c as HTMLButtonElement).disabled,
    );
  }

  protected onKey(event: KeyboardEvent): void {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (step === undefined && event.key !== 'Home' && event.key !== 'End') return;
    const cards = this.cards();
    if (cards.length === 0) return;
    const at = cards.indexOf(document.activeElement as HTMLElement);
    const next =
      event.key === 'Home' ? 0 : event.key === 'End' ? cards.length - 1 : at < 0 ? 0 : (at + step! + cards.length) % cards.length;
    event.preventDefault();
    cards[next]?.focus();
  }
}
