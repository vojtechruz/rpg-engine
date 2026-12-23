import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ConfirmHost } from './confirm/confirm-host';
import { DevConsole } from './dev/dev-console';
import { DevService } from './dev/dev.service';
import { UiPipe } from './i18n/ui.pipe';
import { PreloaderService } from './preload/preloader.service';
import { ThemeService } from './theme/theme.service';
import { TipHost } from './tip/tip-host';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, TipHost, ConfirmHost, DevConsole, UiPipe],
  template: `
    <router-outlet /><app-tip-host /><app-confirm-host />
    @if (preloader.waiting(); as w) {
      <div class="load-gate" role="status">
        <div class="panel load-card">
          <span>{{ 'common.loading' | ui }}</span>
          <progress [value]="w.done" [max]="w.total"></progress>
        </div>
      </div>
    }
    @if (dev.enabled()) {
      @if (dev.open()) {
        @defer {
          <app-dev-console />
        }
      } @else if (dev.touched()) {
        <button type="button" class="dev-badge" (click)="dev.open.set(true)" title="The developer console changed this game">DEV</button>
      }
    }
  `,
  styles: `
    .load-gate { position: fixed; inset: 0; z-index: 8000; display: grid; place-items: center; background: var(--color-background); }
    .load-card { display: grid; gap: var(--space-3, 0.75rem); min-width: 16rem; text-align: center; }
    .load-card progress { width: 100%; }
    .dev-badge { position: fixed; right: 6px; bottom: 6px; z-index: 9000; font: 11px/1 ui-monospace, Consolas, monospace; letter-spacing: 0.1em; color: #8fbcbb; background: #14161ad9; border: 1px solid #8fbcbb; border-radius: 3px; padding: 3px 6px; cursor: pointer; opacity: 0.7; }
    .dev-badge:hover, .dev-badge:focus-visible { opacity: 1; }
  `,
})
export class App {
  /** Created with the app so the loaded universe's skin is on the page whatever the route. */
  protected readonly theme = inject(ThemeService);
  /** The developer console: its key and `window.gameDev` exist from the first screen on. */
  protected readonly dev = inject(DevService);
  /** Fetches ahead what the game is about to show, and holds a game's first screen for its painting. */
  protected readonly preloader = inject(PreloaderService);
}
