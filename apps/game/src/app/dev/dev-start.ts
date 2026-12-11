import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DevService } from './dev.service';
import { devStartOptions } from './dev-start-options';

/**
 * The quick start address: `/dev` or `/dev/<universe>`, optionally with
 * `?campaign=&scenario=&party=a,b&seed=&do=line;line`. Starts a game with the default party and
 * goes to play; with the console off it leads back to the menu.
 */
@Component({
  selector: 'app-dev-start',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <main class="dev-start">
      @if (error(); as message) {
        <p><strong>Quick start failed.</strong></p>
        <pre>{{ message }}</pre>
        <a routerLink="/">Menu</a>
      } @else {
        <p>Starting…</p>
      }
    </main>
  `,
  styles: `
    .dev-start { padding: 2rem; font-family: ui-monospace, Consolas, monospace; }
    pre { white-space: pre-wrap; }
  `,
})
export class DevStart implements OnInit {
  private readonly dev = inject(DevService);
  private readonly router = inject(Router);

  readonly universe = input<string>();
  readonly campaign = input<string>();
  readonly scenario = input<string>();
  readonly party = input<string>();
  readonly seed = input<string>();
  readonly do = input<string>();

  protected readonly error = signal<string | undefined>(undefined);

  async ngOnInit(): Promise<void> {
    if (!this.dev.enabled()) {
      await this.router.navigateByUrl('/', { replaceUrl: true });
      return;
    }
    this.error.set(await this.dev.start(devStartOptions(this.universe(), { campaign: this.campaign(), scenario: this.scenario(), party: this.party(), seed: this.seed(), do: this.do() })));
  }
}
