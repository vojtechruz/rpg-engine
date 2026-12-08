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
import { ScreenNav } from '../shell/screen-nav';
import { CardNav } from './card-nav';

/**
 * The first screen (design bible 06, "World picker"): one card per universe with its title
 * painting, name and description; picking one opens that universe's title screen. The page is
 * universe-neutral: it wears the engine's dark neutral palette whatever universe is loaded,
 * because it offers all of them and each card already carries its own world's painting. Behind
 * it one painting of the game's own pool (`content/game.yaml`), Settings as a gear top right.
 */
@Component({
  selector: 'app-universe-select',
  imports: [TextPipe, UiPipe, RouterLink, ScreenNav, CardNav],
  template: `
    @if (backdrop(); as b) {
      <img class="worlds-backdrop" [src]="b.src" [alt]="b.alt" />
    }
    <app-screen-nav [settings]="true" [settingsQuery]="{ from: 'worlds' }" />
    <main class="worlds-screen">
      <header class="worlds-head">
        <h1 class="wordmark">{{ 'app.title' | ui }}</h1>
        <div class="rule" aria-hidden="true"></div>
        <p class="tagline">{{ 'select.hint' | ui }}</p>
      </header>
      @if (worlds().length === 0) {
        <p class="muted">{{ (listed() ? 'select.none' : 'menu.loadingContent') | ui }}</p>
      }
      <div class="worlds" appCardNav [cardNavFocus]="true">
        @for (w of worlds(); track w.id) {
          <a class="cover-card selectable" [routerLink]="['/u', w.id]">
            @if (w.src) {
              <img class="cover scene" [src]="w.src" [alt]="w.alt" />
            } @else {
              <div class="cover"></div>
            }
            <div class="cover-text">
              <strong class="cover-name">{{ w.name | t }}</strong>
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
