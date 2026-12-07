import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatIssue, resolveText } from '@rpg-engine/content-schema';
import { ContentService, storedUniverse } from '../content/content.service';
import { LanguageService } from '../content/language.service';
import { gameSceneUrl, pickScene, scenePool, sceneUrl } from '../content/scenes';
import { TextPipe } from '../content/text.pipe';
import { UiPipe } from '../i18n/ui.pipe';
import { GameSessionService } from '../session/game-session.service';
import { ThemeService } from '../theme/theme.service';
import { TipDirective } from '../tip/tip.directive';

/**
 * The first screen (design bible 06, "World picker"): one card per universe with its title
 * painting, name and description; picking one opens that universe's title screen. The page is
 * universe-neutral: it wears the engine's dark neutral palette whatever universe is loaded,
 * because it offers all of them and each card already carries its own world's painting. Behind
 * it one painting of the game's own pool (`content/game.yaml`), Settings as a gear top right.
 */
@Component({
  selector: 'app-universe-select',
  imports: [TextPipe, UiPipe, RouterLink, TipDirective],
  template: `
    @if (backdrop(); as b) {
      <img class="worlds-backdrop" [src]="b.src" [alt]="b.alt" />
    }
    <a routerLink="/settings" [queryParams]="{ from: 'worlds' }" class="icon-btn settings-gear" [attr.aria-label]="'menu.settings' | ui" [appTip]="{ kind: 'text', title: ('menu.settings' | ui) }" [appTipNamesOnly]="true">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M19.78 10.13 L22.41 10.60 L22.41 13.40 L19.78 13.87 L18.82 16.18 L20.35 18.37 L18.37 20.35 L16.18 18.82 L13.87 19.78 L13.40 22.41 L10.60 22.41 L10.13 19.78 L7.82 18.82 L5.63 20.35 L3.65 18.37 L5.18 16.18 L4.22 13.87 L1.59 13.40 L1.59 10.60 L4.22 10.13 L5.18 7.82 L3.65 5.63 L5.63 3.65 L7.82 5.18 L10.13 4.22 L10.60 1.59 L13.40 1.59 L13.87 4.22 L16.18 5.18 L18.37 3.65 L20.35 5.63 L18.82 7.82 Z M15.2 12 A3.2 3.2 0 1 0 8.8 12 A3.2 3.2 0 1 0 15.2 12 Z" /></svg>
    </a>
    <main class="worlds-screen">
      <header class="worlds-head">
        <h1 class="wordmark">{{ 'app.title' | ui }}</h1>
        <div class="rule"><span>{{ 'select.title' | ui }}</span></div>
        <p class="tagline">{{ 'select.hint' | ui }}</p>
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
      @if (session.running()) {
        <div class="row gap">
          <a routerLink="/play" class="btn primary">{{ 'menu.backToGame' | ui }}</a>
        </div>
      }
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
  /** The painting behind the picker, drawn once per opening from `content/game.yaml -> scenes.picker`. */
  protected readonly backdrop = computed(() => {
    const scene = pickScene('game', 'picker', this.content.gameScenes()?.picker ?? []);
    return scene ? { src: gameSceneUrl(scene), alt: resolveText(scene.alt, this.language.current(), this.language.fallback()) } : undefined;
  });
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
