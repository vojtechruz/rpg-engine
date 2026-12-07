import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { LocalizedText } from '@rpg-engine/content-schema';
import { textParts } from './tip';
import { TipDirective } from './tip.directive';
import { TipService } from './tip.service';

/**
 * A content text with its links to topics (design bible 07): each link shows the linked topic's
 * tooltip on hover or focus and, being a link to the glossary entry, jumps there on click.
 * Used where a description is shown in full (the glossary); plain places use the `t` pipe.
 */
@Component({
  selector: 'app-rich-text',
  imports: [RouterLink, TipDirective],
  template: `@for (p of parts(); track $index) {@if ('topic' in p) {<a class="tip-term rich-link" routerLink="/glossary" [queryParams]="{ topic: p.topic.kind + ':' + ($any(p.topic).id) }" [appTip]="p.topic">{{ p.label }}</a>} @else {<span>{{ p.text }}</span>}}`,
})
export class RichText {
  readonly text = input<LocalizedText | undefined>();
  private readonly tips = inject(TipService);
  protected readonly parts = computed(() => textParts(this.text(), this.tips.context()));
}
