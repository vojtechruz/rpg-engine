import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { CharacterState } from '@rpg-engine/core';
import { AssetImage } from '../content/asset-image';
import { assetUrl } from '../content/assets';
import { ContentService } from '../content/content.service';
import { TextPipe } from '../content/text.pipe';
import { UiPipe } from '../i18n/ui.pipe';
import { GameSessionService } from '../session/game-session.service';
import { barState } from '../theme/bar-state';
import { TipDirective } from '../tip/tip.directive';

/**
 * The party along the bottom of every screen in play (design bible 06): a card per member with
 * the portrait, the resource bars and the conditions, so the party's state never needs a visit
 * to another screen. A card opens the character sheets; in combat the acting member is framed.
 */
@Component({
  selector: 'app-party-strip',
  imports: [RouterLink, TextPipe, UiPipe, AssetImage, TipDirective],
  host: { class: 'party-strip' },
  template: `
    @for (c of session.party(); track c.id) {
      <a class="strip-card" routerLink="/play/party" [class.down]="c.down" [class.acting]="actingId() === c.id" [attr.aria-label]="(c.name | t) + ' · ' + ('shell.sheet' | ui)">
        <app-asset-image class="portrait strip-portrait" [src]="portraitOf(c)" alt="" />
        <span class="strip-body">
          <span class="strip-head">
            <strong class="strip-name">{{ c.name | t }}</strong>
            <span class="strip-tags">
              @if (actingId() === c.id) { <span class="tag acting">{{ 'combat.acting' | ui }}</span> }
              @if (c.down) { <span class="tag">{{ 'common.down' | ui }}</span> }
              @for (id of c.conditions; track id) { <span class="tag" [appTip]="{ kind: 'condition', id }">{{ conditionName(id) | t }}</span> }
            </span>
          </span>
          @for (r of resources(); track r.id) {
            <span class="strip-res">
              <span>{{ r.name | t }}</span>
              <span [class]="'bar ' + barState(c.resources[r.id]?.current ?? 0, c.resources[r.id]?.max ?? 0)" [class.mental]="r.id === mentalResource()">
                <span class="fill" [style.width.%]="((c.resources[r.id]?.current ?? 0) / (c.resources[r.id]?.max || 1)) * 100"></span>
              </span>
              <span class="strip-num">{{ c.resources[r.id]?.current }}/{{ c.resources[r.id]?.max }}</span>
            </span>
          }
        </span>
      </a>
    }
    <span class="strip-hint muted small">
      <span><kbd class="key">1</kbd>–<kbd class="key">9</kbd> {{ 'shell.keysOptions' | ui }}</span>
      <span><kbd class="key">Esc</kbd> {{ 'shell.keysBack' | ui }}</span>
    </span>
  `,
})
export class PartyStrip {
  protected readonly session = inject(GameSessionService);
  private readonly content = inject(ContentService);
  protected readonly barState = barState;
  protected readonly resources = computed(() => this.session.universe()?.resources ?? []);
  protected readonly mentalResource = computed(() => this.session.universe()?.settings.mentalResource);
  /** The party member whose turn it is in a fight. */
  protected readonly actingId = computed(() => (this.session.inCombat() ? this.session.combatView()?.actor?.id : undefined));

  /** Party members wear their archetype's portrait until named portraits exist (design bible 03). */
  protected portraitOf(c: CharacterState): string | undefined {
    const portrait = c.archetype !== undefined ? this.session.ctx()?.archetypes.get(c.archetype)?.portrait : undefined;
    return assetUrl(this.content.universeDir(), portrait);
  }

  protected conditionName(id: string) {
    return this.session.ctx()?.conditions.get(id)?.name ?? id;
  }
}
