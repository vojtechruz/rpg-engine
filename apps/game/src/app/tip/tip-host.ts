import { DOCUMENT, Component, ElementRef, afterRenderEffect, inject, signal, viewChildren } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiPipe } from '../i18n/ui.pipe';
import type { TipTopic } from './tip';
import { TIP_MAX_DEPTH, TipService, tipId } from './tip.service';

/** Gap between the trigger and the tooltip, and the margin kept from the viewport edges. */
const GAP = 8;
const EDGE = 8;

/**
 * The page's tooltips (design bible 07): one manual popover per level of the stack, in the top
 * layer, placed next to its anchor (above when there is room, else below, inside the viewport).
 * Links in a description open the linked topic's tooltip on hover or focus and pin it on click;
 * the deepest level shows names without links. A pinned tooltip is a small non-modal dialog
 * with a close button; an unpinned one shows the pin, whose ring fills while the pointer rests
 * and locks the tooltip when full (it then waits longer, but still closes on leaving): Escape closes the topmost and returns focus to what opened it, a click
 * outside every tooltip closes them all. Unpinned tooltips close on scroll; pinned ones follow.
 */
@Component({
  selector: 'app-tip-host',
  imports: [UiPipe, RouterLink],
  template: `
    @for (v of tips.views(); track $index; let level = $index) {
      @let entry = tips.stack()[level];
      <div
        #tip
        [id]="id(level)"
        popover="manual"
        class="tip"
        [class.pinned]="entry?.pinned"
        [attr.role]="entry?.pinned ? 'dialog' : 'tooltip'"
        [attr.aria-labelledby]="entry?.pinned ? id(level) + '-title' : null"
        [attr.tabindex]="entry?.pinned ? -1 : null"
        (mouseenter)="tips.hold(level)"
        (mouseleave)="tips.leave(level)"
        (click)="tips.pinLevel(level)"
      >
        <div class="tip-head">
          @if (v.icon) { <img class="tip-icon" [src]="v.icon" alt="" /> }
          <div class="tip-titles">
            <strong class="tip-title" [id]="id(level) + '-title'">{{ v.title }}</strong>
            @if (v.kindKey) { <span class="tip-kind">{{ v.kindKey | ui }}@if (v.base) { · {{ 'glossary.base' | ui }} {{ v.base }}}</span> }
          </div>
          @if (entry?.pinned) {
            <button type="button" class="tip-close" [attr.aria-label]="'tip.close' | ui" (click)="closeAt(level, $event)">×</button>
          } @else if (entry && tips.canPin(entry.topic)) {
            <!-- Only a tooltip with somewhere to go has it (an entity, a link in the text). The pin: a click pins at once; resting fills its ring and locks (07). Mouse only: the keyboard pins with Enter on the trigger. -->
            <button type="button" class="tip-pin" tabindex="-1" [attr.aria-label]="'tip.pin' | ui" [class.locked]="entry?.locked" [class.run-b]="(entry?.serial ?? 0) % 2 === 1" (click)="pinAt(level, $event)">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle class="ring-track" cx="12" cy="12" r="10.5" />
                <circle class="ring" cx="12" cy="12" r="10.5" pathLength="100" />
                <path class="pin" d="M14.6 4.8 19.2 9.4 17.6 10.2 14.9 12.9 15.2 16.2 13.9 17.5 10.7 14.3 6.6 18.4 5.6 18.4 5.6 17.4 9.7 13.3 6.5 10.1 7.8 8.8 11.1 9.1 13.8 6.4Z" />
              </svg>
            </button>
          }
        </div>
        @if (v.scene) { <img class="tip-scene" [src]="v.scene" alt="" /> }
        @if (v.parts.length) {
          <p class="tip-body">
            @for (p of v.parts; track $index) {
              @if ('topic' in p) {
                @if (level + 1 < maxDepth) {
                  <button
                    type="button"
                    class="tip-link"
                    (mouseenter)="tips.request($any($event.currentTarget), p.topic, level + 1)"
                    (mouseleave)="tips.release($any($event.currentTarget))"
                    (focus)="tips.request($any($event.currentTarget), p.topic, level + 1)"
                    (click)="follow($any($event.currentTarget), p.topic, level + 1, $event)"
                  >{{ p.label }}</button>
                } @else {
                  <strong>{{ p.label }}</strong>
                }
              } @else {
                {{ p.text }}
              }
            }
          </p>
        }
        @if (entry?.pinned && entry?.topic?.kind !== 'text') {
          <a class="tip-more" routerLink="/glossary" [queryParams]="{ topic: entry!.topic.kind + ':' + $any(entry!.topic).id }" (click)="tips.close()">{{ 'glossary.open' | ui }} →</a>
        }
      </div>
    }
  `,
  host: {
    '(document:keydown.escape)': 'escape($event)',
    '(document:pointerdown)': 'outside($event)',
    '(window:resize)': 'moved()',
    '(document:scroll)': 'moved()',
  },
})
export class TipHost {
  protected readonly tips = inject(TipService);
  protected readonly maxDepth = TIP_MAX_DEPTH;
  protected readonly id = tipId;
  private readonly elements = viewChildren<ElementRef<HTMLElement>>('tip');
  private readonly window = inject(DOCUMENT).defaultView;
  /** Bumped on scroll and resize so pinned tooltips follow their anchors. */
  private readonly layout = signal(0);

  constructor() {
    afterRenderEffect(() => {
      this.layout();
      const stack = this.tips.stack();
      this.tips.views();
      if (stack.some((e) => !e.anchor.isConnected)) {
        this.tips.close();
        return;
      }
      const els = this.elements().map((r) => r.nativeElement);
      els.forEach((el, level) => {
        const entry = stack[level];
        if (!entry) return;
        if (!el.matches(':popover-open')) el.showPopover();
        this.place(el, entry.anchor, level > 0 ? els[level - 1] : undefined);
        if (entry.focus) {
          (el.querySelector<HTMLElement>('.tip-link') ?? el.querySelector<HTMLElement>('.tip-close') ?? el).focus();
          queueMicrotask(() => this.tips.focused(level));
        }
      });
    });
  }

  /** Follows a link: pins its tooltip; from the keyboard (no pointer position) focus goes into it. */
  protected follow(anchor: HTMLElement, topic: TipTopic, level: number, event: MouseEvent): void {
    event.stopPropagation();
    this.tips.pin(anchor, topic, level, event.detail === 0);
  }

  protected pinAt(level: number, event: Event): void {
    event.stopPropagation();
    this.tips.pinLevel(level);
  }

  protected closeAt(level: number, event: Event): void {
    event.stopPropagation();
    this.tips.closeFrom(level)?.focus();
  }

  protected escape(event: Event): void {
    if (this.tips.stack().length === 0) return;
    event.preventDefault();
    const top = this.tips.stack().at(-1);
    const anchor = this.tips.closeTop();
    if (top?.pinned) anchor?.focus();
  }

  /** A press outside every tooltip and every anchor closes them all (light dismiss). */
  protected outside(event: PointerEvent): void {
    const target = event.target as Node | null;
    const stack = this.tips.stack();
    if (!target || stack.length === 0) return;
    const inside = this.elements().some((r) => r.nativeElement.contains(target)) || stack.some((e) => e.anchor.contains(target));
    if (!inside) this.tips.close();
  }

  protected moved(): void {
    const firstLoose = this.tips.stack().findIndex((e) => !e.pinned);
    if (firstLoose >= 0) this.tips.closeFrom(firstLoose);
    this.layout.update((n) => n + 1);
  }

  /**
   * A trigger's tooltip goes above its trigger (below when there is no room); a linked topic's
   * goes beside the tooltip it came from, level with the link, so it never covers its parent.
   */
  private place(el: HTMLElement, anchor: HTMLElement, parent?: HTMLElement): void {
    const a = anchor.getBoundingClientRect();
    const t = el.getBoundingClientRect();
    const vw = this.window?.innerWidth ?? 1024;
    const vh = this.window?.innerHeight ?? 768;
    const clampTop = (y: number) => Math.max(EDGE, Math.min(y, vh - EDGE - t.height));
    const clampLeft = (x: number) => Math.max(EDGE, Math.min(x, vw - EDGE - t.width));
    let top: number;
    let left: number;
    const p = parent?.getBoundingClientRect();
    if (p && p.right + GAP + t.width <= vw - EDGE) {
      left = p.right + GAP;
      top = clampTop(a.top - GAP);
    } else if (p && p.left - GAP - t.width >= EDGE) {
      left = p.left - GAP - t.width;
      top = clampTop(a.top - GAP);
    } else {
      const ref = p ?? a;
      const above = (p ? p.top : a.top) - GAP - t.height;
      top = above >= EDGE ? above : clampTop(ref.bottom + GAP);
      left = clampLeft(a.left + a.width / 2 - t.width / 2);
    }
    el.style.top = `${Math.round(top)}px`;
    el.style.left = `${Math.round(left)}px`;
  }
}
