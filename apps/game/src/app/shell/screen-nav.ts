import { Component, inject, input, output } from '@angular/core';
import { Location } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { UiPipe } from '../i18n/ui.pipe';
import type { UiKey } from '../i18n/ui-strings';
import { TipDirective } from '../tip/tip.directive';

/**
 * The fixed navigation corners of every screen outside play (design bible 06/07, "Back and
 * Escape"): a round back arrow top left whose tooltip names the destination, and the settings
 * gear top right. Escape does what the arrow does, unless something else used the key first
 * (a tooltip, an open list) or focus is in a text field.
 */
@Component({
  selector: 'app-screen-nav',
  imports: [RouterLink, UiPipe, TipDirective],
  host: { '(document:keydown.escape)': 'escape($event)' },
  template: `
    @if (backLabel(); as label) {
      <button type="button" class="icon-btn screen-back" [attr.aria-label]="label | ui" [attr.aria-keyshortcuts]="'Escape'"
        [appTip]="{ kind: 'text', title: (label | ui) + ' · Esc' }" [appTipNamesOnly]="true" (click)="goBack()">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M19 12H5M11 6l-6 6 6 6" /></svg>
      </button>
    }
    @if (settings()) {
      <a routerLink="/settings" [queryParams]="settingsQuery()" class="icon-btn settings-gear" [attr.aria-label]="'menu.settings' | ui"
        [appTip]="{ kind: 'text', title: ('menu.settings' | ui) }" [appTipNamesOnly]="true">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M19.78 10.13 L22.41 10.60 L22.41 13.40 L19.78 13.87 L18.82 16.18 L20.35 18.37 L18.37 20.35 L16.18 18.82 L13.87 19.78 L13.40 22.41 L10.60 22.41 L10.13 19.78 L7.82 18.82 L5.63 20.35 L3.65 18.37 L5.18 16.18 L4.22 13.87 L1.59 13.40 L1.59 10.60 L4.22 10.13 L5.18 7.82 L3.65 5.63 L5.63 3.65 L7.82 5.18 L10.13 4.22 L10.60 1.59 L13.40 1.59 L13.87 4.22 L16.18 5.18 L18.37 3.65 L20.35 5.63 L18.82 7.82 Z M15.2 12 A3.2 3.2 0 1 0 8.8 12 A3.2 3.2 0 1 0 15.2 12 Z" /></svg>
      </a>
    }
  `,
})
export class ScreenNav {
  private readonly router = inject(Router);
  private readonly location = inject(Location);

  /** What the arrow says ("Change world"); no label, no arrow. */
  readonly backLabel = input<UiKey>();
  /** Where the arrow leads; without it the screen handles `back` itself. */
  readonly backTo = input<string>();
  /** Go back in the app's own history when there is one (screens reached from several places); `backTo` is the fallback. */
  readonly history = input(false);
  /** Show the settings gear. */
  readonly settings = input(false);
  readonly settingsQuery = input<Record<string, string> | undefined>(undefined);
  readonly back = output<void>();

  protected goBack(): void {
    if (this.history() && this.router.lastSuccessfulNavigation()?.previousNavigation) {
      this.location.back();
      return;
    }
    const to = this.backTo();
    if (to !== undefined) void this.router.navigateByUrl(to);
    else this.back.emit();
  }

  protected escape(event: Event): void {
    if (event.defaultPrevented || !this.backLabel()) return;
    const target = event.target;
    if (target instanceof Element && target.closest('input, textarea, select, [contenteditable="true"]')) return;
    event.preventDefault();
    this.goBack();
  }
}
