import { DOCUMENT, Component, ElementRef, afterRenderEffect, inject, viewChild } from '@angular/core';
import { UiPipe } from '../i18n/ui.pipe';
import { TIP_ID, TipService } from './tip.service';

/** Gap between the trigger and the tooltip, and the margin kept from the viewport edges. */
const GAP = 8;
const EDGE = 8;

/**
 * The page's one tooltip (design bible 07): a manual popover, so it sits in the top layer above
 * every panel and image, positioned next to its trigger: above when there is room, else below,
 * kept inside the viewport. The pointer may move onto it without closing it; Escape, scrolling
 * and resizing close it.
 */
@Component({
  selector: 'app-tip-host',
  imports: [UiPipe],
  template: `
    <div #tip [id]="tipId" popover="manual" role="tooltip" class="tip" (mouseenter)="tips.hold()" (mouseleave)="tips.leave()">
      @if (tips.view(); as v) {
        <div class="tip-head">
          @if (v.icon) { <img class="tip-icon" [src]="v.icon" alt="" /> }
          <div class="tip-titles">
            <strong class="tip-title">{{ v.title }}</strong>
            @if (v.kindKey) { <span class="tip-kind">{{ v.kindKey | ui }}</span> }
          </div>
        </div>
        @if (v.body) { <p class="tip-body">{{ v.body }}</p> }
      }
    </div>
  `,
  host: {
    '(document:keydown.escape)': 'tips.close()',
    '(window:resize)': 'tips.close()',
    '(document:scroll)': 'tips.close()',
  },
})
export class TipHost {
  protected readonly tips = inject(TipService);
  protected readonly tipId = TIP_ID;
  private readonly tip = viewChild.required<ElementRef<HTMLElement>>('tip');
  private readonly window = inject(DOCUMENT).defaultView;

  constructor() {
    afterRenderEffect(() => {
      const el = this.tip().nativeElement;
      const current = this.tips.current();
      this.tips.view(); // re-position when the content changes
      if (!current || !current.anchor.isConnected) {
        if (el.matches(':popover-open')) el.hidePopover();
        return;
      }
      if (!el.matches(':popover-open')) el.showPopover();
      this.place(el, current.anchor);
    });
  }

  private place(el: HTMLElement, anchor: HTMLElement): void {
    const a = anchor.getBoundingClientRect();
    const t = el.getBoundingClientRect();
    const vw = this.window?.innerWidth ?? 1024;
    const vh = this.window?.innerHeight ?? 768;
    const above = a.top - GAP - t.height;
    const top = above >= EDGE ? above : Math.min(a.bottom + GAP, vh - EDGE - t.height);
    const left = Math.max(EDGE, Math.min(a.left + a.width / 2 - t.width / 2, vw - EDGE - t.width));
    el.style.top = `${Math.round(top)}px`;
    el.style.left = `${Math.round(left)}px`;
  }
}
