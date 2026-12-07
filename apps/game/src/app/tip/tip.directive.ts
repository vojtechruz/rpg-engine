import { Directive, ElementRef, OnDestroy, effect, inject, input } from '@angular/core';
import type { TipTopic } from './tip';
import { TIP_ID, TipService } from './tip.service';

/**
 * `[appTip]="{ kind: 'condition', id }"`: shows the engine's tooltip for a topic on hover and on
 * keyboard focus (design bible 07). A trigger that is not focusable by itself (a tag, a span)
 * becomes focusable so keyboard users reach the same information. While the tooltip shows its
 * topic the trigger is described by it; `appTipNamesOnly` skips that when the tooltip only
 * repeats the trigger's own name (an icon button with its label).
 */
@Directive({
  selector: '[appTip]',
  host: {
    '(mouseenter)': 'open()',
    '(mouseleave)': 'tips.release(el)',
    '(focusin)': 'open()',
    '(focusout)': 'tips.release(el)',
    '(keydown.escape)': 'tips.close()',
  },
})
export class TipDirective implements OnDestroy {
  readonly appTip = input<TipTopic | undefined>();
  readonly appTipNamesOnly = input(false);
  protected readonly tips = inject(TipService);
  protected readonly el: HTMLElement = inject(ElementRef<HTMLElement>).nativeElement;

  constructor() {
    if (this.el.tabIndex < 0 && !this.el.hasAttribute('tabindex')) this.el.tabIndex = 0;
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

  ngOnDestroy(): void {
    if (this.tips.current()?.anchor === this.el) this.tips.close();
  }
}
