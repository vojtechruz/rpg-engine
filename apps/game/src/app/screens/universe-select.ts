import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatIssue, resolveText } from '@rpg-engine/content-schema';
import { ContentService, storedUniverse } from '../content/content.service';
import { LanguageService } from '../content/language.service';
import { pickScene, scenePool, sceneUrl } from '../content/scenes';
import { TextPipe } from '../content/text.pipe';
import { UiPipe } from '../i18n/ui.pipe';
import { GameSessionService } from '../session/game-session.service';
import { ThemeService } from '../theme/theme.service';

/**
 * The first screen (design bible 06, "World picker"): one card per universe with its title
 * painting, name and description; picking one opens that universe's title screen. The page is
 * universe-neutral: it shows the wireframe fallback whatever universe is loaded, because it
 * offers all of them and each card already carries its own world's painting.
 */
@Component({
  selector: 'app-universe-select',
  imports: [TextPipe, UiPipe, RouterLink],
  template: `
    <main class="worlds-screen">
      <header>
        <h1>{{ 'app.title' | ui }}<br /><small>{{ 'select.title' | ui }}</small></h1>
        <p class="muted">{{ 'select.hint' | ui }}</p>
      </header>
      @if (worlds().length === 0) {
        <p class="muted">{{ (listed() ? 'select.none' : 'menu.loadingContent') | ui }}</p>
      }
      <div class="worlds">
        @for (w of worlds(); track w.id) {
          <a class="world" [routerLink]="['/u', w.id]">
            @if (w.src) {
              <img [src]="w.src" [alt]="w.alt" />
            } @else {
              <div class="world-image placeholder"></div>
            }
            <div class="world-text">
              <strong class="world-name">{{ w.name | t }}</strong>
              <span class="small">{{ w.description | t }}</span>
              <span class="muted small">
                {{ 'select.campaignCount' | ui: { n: w.campaigns } }}
                @if (w.id === last()) {
                  · {{ 'select.lastPlayed' | ui }}
                }
              </span>
            </div>
          </a>
        }
      </div>
      <div class="row gap">
        @if (session.running()) {
          <a routerLink="/play" class="btn primary">{{ 'menu.backToGame' | ui }}</a>
        }
        <a routerLink="/settings" class="btn subtle">{{ 'menu.settings' | ui }}</a>
      </div>
      @if (content.issues().length > 0) {
        <ul class="issues">
          @for (issue of content.issues(); track $index) {
            <li [class.error]="issue.level === 'error'">{{ format(issue) }}</li>
          }
        </ul>
      }
    </main>
  `,
})
export class UniverseSelect {
  protected readonly content = inject(ContentService);
  protected readonly session = inject(GameSessionService);
  private readonly language = inject(LanguageService);
  protected readonly format = formatIssue;
  /** The universe played last in this browser, marked on its card. */
  protected readonly last = signal(storedUniverse());
  /** True once the manifest answered, so an empty list means "none" rather than "loading". */
  protected readonly listed = signal(false);
  protected readonly worlds = computed(() =>
    this.content.universes().map((u) => {
      const scene = pickScene(u.id, 'title', scenePool(u.scenes, 'title'));
      return {
        ...u,
        src: scene ? sceneUrl(u.dir, scene) : undefined,
        alt: scene ? resolveText(scene.alt, this.language.current(), this.language.fallback()) : '',
        campaigns: this.content.campaignsOf(u.id).length,
      };
    }),
  );

  constructor() {
    void this.content.listUniverses().then(() => this.listed.set(true));
    const theme = inject(ThemeService);
    theme.neutral.set(true);
    inject(DestroyRef).onDestroy(() => theme.neutral.set(false));
  }
}
