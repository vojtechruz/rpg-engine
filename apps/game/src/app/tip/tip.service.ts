import { Injectable, computed, inject, signal } from '@angular/core';
import { ContentService } from '../content/content.service';
import { LanguageService } from '../content/language.service';
import { resolveTip, type TipTopic } from './tip';

/** Delays of design bible 07: open after 300 ms of hover or focus; a short grace before closing lets the pointer reach the tooltip (WCAG 1.4.13, hoverable). */
export const TIP_OPEN_MS = 300;
export const TIP_CLOSE_MS = 120;

/** The id of the one tooltip element; triggers point `aria-describedby` at it while it shows their topic. */
export const TIP_ID = 'app-tip';

/**
 * The one tooltip of the page: which trigger it belongs to and what it shows. Triggers
 * (`TipDirective`) ask for it with a delay; the host (`TipHost`) renders it in the top layer.
 */
@Injectable({ providedIn: 'root' })
export class TipService {
  private readonly content = inject(ContentService);
  private readonly language = inject(LanguageService);
  private openTimer: ReturnType<typeof setTimeout> | undefined;
  private closeTimer: ReturnType<typeof setTimeout> | undefined;

  /** The trigger and topic currently shown, undefined while closed. */
  readonly current = signal<{ anchor: HTMLElement; topic: TipTopic } | undefined>(undefined);
  readonly view = computed(() => {
    const c = this.current();
    if (!c) return undefined;
    return resolveTip(c.topic, {
      universe: this.content.universe(),
      universeDir: this.content.universeDir(),
      language: this.language.current(),
      fallback: this.language.fallback(),
    });
  });

  /** Opens the tooltip for a trigger after the open delay; switching between triggers while one is open is immediate. */
  request(anchor: HTMLElement, topic: TipTopic): void {
    this.cancelClose();
    clearTimeout(this.openTimer);
    if (this.current()) {
      this.current.set({ anchor, topic });
      return;
    }
    this.openTimer = setTimeout(() => this.current.set({ anchor, topic }), TIP_OPEN_MS);
  }

  /** Closes after the grace delay, unless the pointer reaches the tooltip or another trigger first. */
  release(anchor: HTMLElement): void {
    clearTimeout(this.openTimer);
    if (this.current()?.anchor !== anchor) return;
    this.cancelClose();
    this.closeTimer = setTimeout(() => this.current.set(undefined), TIP_CLOSE_MS);
  }

  /** The pointer is over the tooltip itself: keep it. */
  hold(): void {
    this.cancelClose();
  }

  /** Leaving the tooltip closes it like leaving its trigger. */
  leave(): void {
    const c = this.current();
    if (c) this.release(c.anchor);
  }

  /** Closes at once (Escape, scroll, the trigger going away). */
  close(): void {
    clearTimeout(this.openTimer);
    this.cancelClose();
    this.current.set(undefined);
  }

  private cancelClose(): void {
    clearTimeout(this.closeTimer);
    this.closeTimer = undefined;
  }
}
