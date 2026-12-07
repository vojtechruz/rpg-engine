import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * A screen outside play (design bible 06): a full-bleed scene painting of the universe with
 * one solid panel over its quiet right third. The panel's content is projected; the picture
 * never carries text. Without an image the panel stands on the universe's background colour,
 * which is what a universe without scenes gets. The `stage` variant has no panel: its content
 * stands centred along the bottom of the painting over a dark scrim (the title menu).
 */
@Component({
  selector: 'app-scene-screen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'scene-screen' },
  template: `
    @if (image(); as src) {
      <img class="scene-image" [src]="src" [alt]="alt()" />
    }
    @if (stage()) {
      <div class="scene-scrim" aria-hidden="true"></div>
    }
    <!-- One projection slot: Angular projects content once, so the variant only swaps the class. -->
    <div [class.scene-panel]="!stage()" [class.scene-stage]="stage()" [class.wide]="wide() && !stage()"><ng-content /></div>
  `,
})
export class SceneScreen {
  /** URL of a 3:2 painting with its right third quiet; undefined shows the plain background. */
  readonly image = input<string | undefined>(undefined);
  readonly alt = input('');
  /** A wider panel for lists and cards (the party pick, the saves, the settings). */
  readonly wide = input(false);
  /** No panel: the content along the bottom of the painting (the title menu's row of cards). */
  readonly stage = input(false);
}
