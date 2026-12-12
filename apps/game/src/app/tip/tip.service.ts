import { Injectable, computed, inject, signal } from '@angular/core';
import { ContentService } from '../content/content.service';
import { LanguageService } from '../content/language.service';
import { resolveTip, type TipContext, type TipTopic } from './tip';

/** Delays of design bible 07: open after 300 ms of hover or focus; a short grace before closing lets the pointer reach the tooltip (WCAG 1.4.13, hoverable). */
export const TIP_OPEN_MS = 300;
export const TIP_CLOSE_MS = 120;
/** Resting this long on a trigger or in its tooltip locks it (the Paradox lock): the ring round the pin fills (07). */
export const TIP_LOCK_MS = 1000;
/** A locked tooltip waits longer for the pointer, so it can cross other triggers to reach it. */
export const TIP_LOCK_GRACE_MS = 500;
/** How many tooltips may stand on each other: the trigger's and two levels of links (07). */
export const TIP_MAX_DEPTH = 3;

/** The id of the tooltip at a level; triggers point `aria-describedby` at level 0. */
export const tipId = (level: number) => `app-tip-${level}`;
export const TIP_ID = tipId(0);

export interface TipEntry {
  anchor: HTMLElement;
  topic: TipTopic;
  /** Stays until closed on purpose (close button, Escape, a click elsewhere), not on leaving. */
  pinned: boolean;
  /**
   * Rested on long enough: other triggers no longer replace it and it waits longer for the
   * pointer, but it still closes once the pointer leaves it for good. A pin is for keeps.
   */
  locked: boolean;
  /** Counts each opening, so the lock ring restarts for a new tooltip in the same place. */
  serial: number;
  /** Opened from the keyboard: the host moves focus into it. */
  focus: boolean;
}

/**
 * The tooltips of the page as a stack: level 0 belongs to a trigger (`TipDirective`), every
 * further level to a link inside the tooltip below it. Hover and focus open unpinned entries
 * that close on leaving; resting on one for `TIP_LOCK_MS` locks it (it then waits longer and is
 * not replaced by other triggers, but still closes on leaving); a click, Enter or the pin pins
 * them, and pinned entries are always the bottom of the stack. `TipHost` renders the stack in the top layer.
 */
@Injectable({ providedIn: 'root' })
export class TipService {
  private readonly content = inject(ContentService);
  private readonly language = inject(LanguageService);
  private openTimer: ReturnType<typeof setTimeout> | undefined;
  private closeTimer: ReturnType<typeof setTimeout> | undefined;
  private serial = 0;

  readonly stack = signal<TipEntry[]>([]);
  /** The trigger's tooltip (level 0), undefined while none shows. */
  readonly current = computed(() => this.stack()[0]);
  /** What topics resolve against: the loaded universe in the current language. */
  readonly context = computed<TipContext>(() => ({
    universe: this.content.universe(),
    universeDir: this.content.universeDir(),
    language: this.language.current(),
    fallback: this.language.fallback(),
  }));
  readonly views = computed(() => {
    const ctx = this.context();
    return this.stack().map((e) => resolveTip(e.topic, ctx));
  });
  /** The level-0 view, for tests and single-tooltip callers. */
  readonly view = computed(() => this.views()[0]);

  /**
   * Whether a tooltip has somewhere to go: an entity (its glossary entry) or a link in its text.
   * Only those have the pin, lock on rest and can be pinned (07, 2026-12-12); a plain hint has
   * nothing to click, so it just shows and goes.
   */
  canPin(topic: TipTopic): boolean {
    return topic.kind !== 'text' || resolveTip(topic, this.context()).parts.some((p) => 'topic' in p);
  }

  /** Hover or focus on a trigger (level 0) or on a link inside the tooltip at `level - 1`. */
  request(anchor: HTMLElement, topic: TipTopic, level = 0): void {
    if (level >= TIP_MAX_DEPTH) return;
    const stack = this.stack();
    if (stack[level]?.anchor === anchor) {
      this.cancelClose();
      return;
    }
    // A pinned or locked tooltip is not replaced by passing over another trigger.
    if (stack[level]?.pinned || stack[level]?.locked) return;
    this.cancelClose();
    clearTimeout(this.openTimer);
    const put = () => {
      const entry: TipEntry = { anchor, topic, pinned: false, locked: false, focus: false, serial: ++this.serial };
      this.stack.set([...this.stack().slice(0, level), entry]);
      if (this.canPin(topic)) setTimeout(() => this.lock(entry), TIP_LOCK_MS);
    };
    // Moving from one trigger to the next while a tooltip shows is immediate.
    if (stack.length > level) put();
    else this.openTimer = setTimeout(put, TIP_OPEN_MS);
  }

  /** Leaving a trigger or link: its tooltip (and any above it) closes after the grace, unless pinned. */
  release(anchor: HTMLElement): void {
    clearTimeout(this.openTimer);
    const level = this.stack().findIndex((e) => e.anchor === anchor);
    if (level >= 0) this.scheduleClose(level);
  }

  /** The pointer entered the tooltip at `level`: keep it and everything below. */
  hold(level: number): void {
    if (level < this.stack().length) this.cancelClose();
  }

  /** The pointer left the tooltip at `level`: it closes like leaving its trigger. */
  leave(level: number): void {
    this.scheduleClose(level);
  }

  /** Opens a topic pinned at `level` (a click or Enter on a trigger or a link), pinning everything below. */
  pin(anchor: HTMLElement, topic: TipTopic, level = 0, focus = false): void {
    if (level >= TIP_MAX_DEPTH) return;
    clearTimeout(this.openTimer);
    this.cancelClose();
    if (!this.canPin(topic)) {
      // Nothing to follow in it: a click only shows it at once, and it goes as any other.
      if (this.stack()[level]?.anchor !== anchor) this.stack.set([...this.stack().slice(0, level), { anchor, topic, pinned: false, locked: false, focus: false, serial: ++this.serial }]);
      return;
    }
    const below = this.stack().slice(0, level).map((e) => ({ ...e, pinned: true }));
    this.stack.set([...below, { anchor, topic, pinned: true, locked: true, focus, serial: ++this.serial }]);
  }

  /** Pins the tooltip at `level` as it is (a click inside it). */
  pinLevel(level: number): void {
    this.cancelClose();
    const entry = this.stack()[level];
    if (!entry || !this.canPin(entry.topic)) return;
    this.stack.update((s) => s.map((e, i) => (i <= level ? { ...e, pinned: true } : e)));
  }

  /** The ring is full: the tooltip and the ones under it lock, if it still shows and is not pinned. */
  private lock(entry: TipEntry): void {
    const stack = this.stack();
    const level = stack.indexOf(entry);
    if (level < 0 || entry.pinned) return;
    this.stack.set(stack.map((e, i) => (i <= level && !e.locked ? { ...e, locked: true } : e)));
  }

  /** The host moved focus into the tooltip at `level`; do not do it again. */
  focused(level: number): void {
    this.stack.update((s) => s.map((e, i) => (i === level ? { ...e, focus: false } : e)));
  }

  /** Closes the tooltip at `level` and everything above it; returns the anchor of the closed one. */
  closeFrom(level: number): HTMLElement | undefined {
    clearTimeout(this.openTimer);
    this.cancelClose();
    const anchor = this.stack()[level]?.anchor;
    this.stack.set(this.stack().slice(0, level));
    return anchor;
  }

  /** Closes the topmost tooltip (Escape); returns its anchor so focus can go back there. */
  closeTop(): HTMLElement | undefined {
    const n = this.stack().length;
    return n === 0 ? undefined : this.closeFrom(n - 1);
  }

  /** Closes every tooltip (the trigger went away, a click elsewhere). */
  close(): void {
    this.closeFrom(0);
  }

  private scheduleClose(level: number): void {
    this.cancelClose();
    const locked = this.stack().slice(level).some((e) => e.locked && !e.pinned);
    this.closeTimer = setTimeout(() => {
      // Pinned entries form the bottom of the stack and stay.
      const firstLoose = this.stack().findIndex((e) => !e.pinned);
      if (firstLoose >= 0) this.stack.set(this.stack().slice(0, Math.max(level, firstLoose)));
    }, locked ? TIP_LOCK_GRACE_MS : TIP_CLOSE_MS);
  }

  private cancelClose(): void {
    clearTimeout(this.closeTimer);
    this.closeTimer = undefined;
  }
}
