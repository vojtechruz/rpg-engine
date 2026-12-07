import { Directive, ElementRef, OnDestroy, effect, inject, input } from '@angular/core';
import type { TipTopic } from './tip';
import { TIP_ID, TipService } from './tip.service';

/** Elements that do something of their own on click; on them a click is theirs, not a pin. */
const INTERACTIVE = 'a, button, input, select, textarea, summary';

/**
 * `[appTip]="{ kind: 'condition', id }"`: shows the engine's tooltip for a topic on hover and on
 * keyboard focus (design bible 07). A trigger that is not focusable by itself (a tag, a term)
 * becomes focusable, and a click or Enter on it pins the tooltip so its links can be followed;
 * on a button the click stays the button's. While the tooltip shows its topic the trigger is
 * described by it; `appTipNamesOnly` skips that when it only repeats the trigger's own name.
 */
@Directive({
  selector: '[appTip]',
  host: {
    '(mouseenter)': 'open()',
    '(mouseleave)': 'tips.release(el)',
    '(focusin)': 'open()',
    '(focusout)': 'tips.release(el)',
    '(click)': 'toggle(false)',
    '(keydown.enter)': 'key($event)',
    '(keydown.space)': 'key($event)',
    '(keydown.escape)': 'escape($event)',
  },
})
export class TipDirective implements OnDestroy {
  readonly appTip = input<TipTopic | undefined>();
  readonly appTipNamesOnly = input(false);
  protected readonly tips = inject(TipService);
  protected readonly el: HTMLElement = inject(ElementRef<HTMLElement>).nativeElement;
  private readonly interactive = this.el.matches(INTERACTIVE);

  constructor() {
    if (!this.interactive && !this.el.hasAttribute('tabindex')) this.el.tabIndex = 0;
    effect(() => {
      const mine = this.tips.current()?.anchor === this.el;
      if (mine && !this.appTipNamesOnly()) this.el.setAttribute('aria-describedby', TIP_ID);
      else if (this.el.getAttribute('aria-describedby') === TIP_ID) this.el.removeAttribute('aria-describedby');
    });
  }

  protected open(): void {
    const topic = this.appTip();
    if (topic) this.tips.request(this.el, topic);
  }

  /** A click on a term pins its tooltip, a second click closes it; buttons keep their click. */
  protected toggle(fromKeyboard: boolean): void {
    const topic = this.appTip();
    if (this.interactive || !topic) return;
    const own = this.tips.current();
    if (own?.anchor === this.el && own.pinned) this.tips.close();
    else this.tips.pin(this.el, topic, 0, fromKeyboard);
  }

  protected key(event: Event): void {
    if (this.interactive) return;
    event.preventDefault();
    this.toggle(true);
  }

  ngOnDestroy(): void {
    if (this.tips.stack().some((e) => e.anchor === this.el)) this.tips.close();
  }

  /** Escape closes the open tooltips and tells later listeners (the screen's back) it was used. */
  protected escape(event: Event): void {
    if (this.tips.stack().length === 0) return;
    event.preventDefault();
    this.tips.close();
  }
}
