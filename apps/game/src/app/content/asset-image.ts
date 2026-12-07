import { Component, computed, input, signal } from '@angular/core';

/**
 * An image from the content (a location, a portrait, an enemy, an item) in the box the host
 * element's class gives it (`image-frame`, `portrait`, `thumb`). Without an image, or when the
 * file is missing, the box shows the wireframe's dashed frame with the declared path in the
 * corner (design bible 05: the placeholder is part of the look, never a broken image). Children
 * (clue hotspots, map nodes) are laid over the image.
 */
@Component({
  selector: 'app-asset-image',
  template: `
    @if (shown(); as src) {
      <img [src]="src" [alt]="alt()" (error)="failed.set(src)" />
    } @else if (label()) {
      <span class="muted small corner">{{ label() }}</span>
    }
    <ng-content />
  `,
  host: { class: 'asset-image', '[class.placeholder]': '!shown()' },
})
export class AssetImage {
  /** The image URL, undefined when the content declares none. */
  readonly src = input<string | undefined>();
  readonly alt = input('');
  /** Text in the placeholder's corner: the declared path, or "no image". */
  readonly label = input<string | undefined>();
  /** The URL whose file did not load; a new URL gets its own try. */
  protected readonly failed = signal<string | undefined>(undefined);
  protected readonly shown = computed(() => {
    const src = this.src();
    return src !== undefined && src !== this.failed() ? src : undefined;
  });
}
