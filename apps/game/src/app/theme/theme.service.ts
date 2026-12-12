import { HttpClient } from '@angular/common/http';
import { DOCUMENT, Injectable, computed, effect, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ContentService } from '../content/content.service';
import { themeAttributes, themeVariables, type Theme } from './theme-tokens';

/** The universe-independent values a screen may need while no theme is loaded (engine defaults, 05). */
export const DEFAULT_CLOCK_THRESHOLDS = { low: 60, critical: 30 } as const;

/**
 * Applies the loaded universe's skin: when the content service switches universes, the theme
 * the build step wrote (`themes/<universe>.json`) is fetched and its tokens become CSS custom
 * properties and `data-*` attributes on the document root; the universe's font stylesheets are
 * linked. A universe without a theme clears everything, which leaves the wireframe fallback of
 * `styles.scss`. Themes are cached per universe, so switching back is instant. A screen that
 * belongs to no universe (the world picker, design bible 06) sets `neutral` while it lives: the
 * fallback shows there even when a universe is loaded, and the skin returns when it leaves.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly http = inject(HttpClient);
  private readonly content = inject(ContentService);
  private readonly document = inject(DOCUMENT);
  private readonly cache = new Map<string, Promise<Theme | undefined>>();
  /** Custom properties currently set on the root, so a switch removes exactly those. */
  private applied: string[] = [];
  private appliedAttributes: string[] = [];

  /** True while a universe-neutral screen is on the page; the loaded universe's skin waits. */
  readonly neutral = signal(false);
  /** The theme on the page, undefined while the wireframe fallback shows. */
  readonly theme = signal<Theme | undefined>(undefined);
  /** Game minutes under which the clock turns low or critical (05 `controls.clock`). */
  readonly clockThresholds = computed(() => this.theme()?.controls.clock.thresholds_min ?? DEFAULT_CLOCK_THRESHOLDS);

  /** True when the universe shows the time on a watch dial beside the text (05 `controls.clock.face`). */
  readonly clockDial = computed(() => this.theme()?.controls.clock.face === 'dial');
  /** True when the deadline is a ring that fills beside the readout, with no bar (05 `controls.clock.face: ring`). */
  readonly clockRing = computed(() => this.theme()?.controls.clock.face === 'ring');

  constructor() {
    effect(() => {
      const id = this.neutral() ? undefined : this.content.universe()?.id;
      void this.applyUniverse(id);
    });
    // The neutral screens wear the engine's dark neutral palette (`html[data-neutral]` in styles.scss).
    effect(() => this.document.documentElement.toggleAttribute('data-neutral', this.neutral()));
  }

  /** Loads and applies the theme of a universe; `undefined` (or a universe without a theme) restores the fallback. */
  async applyUniverse(id: string | undefined): Promise<void> {
    const theme = id === undefined ? undefined : await this.load(id);
    // The universe (or the neutral flag) may have changed again while the theme was on its way.
    if (this.wanted() !== id) return;
    this.apply(theme);
  }

  /** Writes a theme onto the document root, or clears the previous one when none is given. */
  apply(theme: Theme | undefined): void {
    const root = this.document.documentElement;
    for (const name of this.applied) root.style.removeProperty(name);
    for (const name of this.appliedAttributes) root.removeAttribute(name);
    this.applied = [];
    this.appliedAttributes = [];
    if (theme) {
      const variables = themeVariables(theme);
      for (const [name, value] of Object.entries(variables)) root.style.setProperty(name, value);
      const attributes = themeAttributes(theme);
      for (const [name, value] of Object.entries(attributes)) root.setAttribute(name, value);
      this.applied = Object.keys(variables);
      this.appliedAttributes = Object.keys(attributes);
      this.linkFonts(theme.fonts);
    }
    this.theme.set(theme);
  }

  private wanted(): string | undefined {
    return this.neutral() ? undefined : this.content.universe()?.id;
  }

  private load(id: string): Promise<Theme | undefined> {
    let pending = this.cache.get(id);
    if (!pending) {
      pending = firstValueFrom(this.http.get<Theme>(`themes/${id}.json`)).catch(() => undefined);
      this.cache.set(id, pending);
    }
    return pending;
  }

  /** Adds a stylesheet link per font file once; a sheet already on the page stays (the faces are cached anyway). */
  private linkFonts(hrefs: string[]): void {
    const head = this.document.head;
    for (const href of hrefs) {
      if (head.querySelector(`link[data-theme-font][href="${href}"]`)) continue;
      const link = this.document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.setAttribute('data-theme-font', '');
      head.appendChild(link);
    }
  }
}
