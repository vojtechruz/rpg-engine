import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { resolveText } from '@rpg-engine/content-schema';
import type { CharacterState } from '@rpg-engine/core';
import { AssetImage } from '../content/asset-image';
import { assetUrl } from '../content/assets';
import { ContentService } from '../content/content.service';
import { LanguageService } from '../content/language.service';
import { TextPipe } from '../content/text.pipe';
import { UiPipe } from '../i18n/ui.pipe';
import { GameSessionService } from '../session/game-session.service';
import { barState } from '../theme/bar-state';
import { SfxService } from '../sfx/sfx.service';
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
      <a class="medal-card" [class]="sfx.motion().of[c.id] ?? ''" routerLink="/play/party" [queryParams]="{ who: c.id }" [class.selected]="sheetOf() === c.id" [class.down]="c.down" [class.acting]="actingId() === c.id"
        [attr.aria-label]="(c.name | t) + ' · ' + resourceLine(c) + ' · ' + ('shell.sheet' | ui)" [appTip]="{ kind: 'text', title: c.name, body: resourceLine(c) }">
        <span class="medal">
          <svg class="medal-rings" viewBox="0 0 72 72" aria-hidden="true">
            @for (r of rings(); track r.id) {
              <circle class="ring-track" cx="36" cy="36" [attr.r]="r.radius" />
              <circle [class]="'ring ' + barState(c.resources[r.id]?.current ?? 0, c.resources[r.id]?.max ?? 0)" [class.mental]="r.id === mentalResource()" cx="36" cy="36" [attr.r]="r.radius"
                pathLength="100" [attr.stroke-dasharray]="share(c, r.id) + ' 100'" />
            }
          </svg>
          <app-asset-image class="portrait medal-portrait" [style.--medal-inset]="portraitInset()" [src]="portraitOf(c)" alt="" />
        </span>
        <span class="medal-body">
          <strong class="medal-name">{{ c.name | t }}</strong>
          <span class="medal-tags">
            @if (actingId() === c.id) { <span class="tag acting">{{ 'combat.acting' | ui }}</span> }
            @if (c.down) { <span class="tag">{{ 'common.down' | ui }}</span> }
            @for (id of c.conditions; track id) { <span class="tag" [appTip]="{ kind: 'condition', id }">{{ conditionName(id) | t }}</span> }
          </span>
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
  /** A member hit or missed in a fight shows it on the medallion (design bible 09). */
  protected readonly sfx = inject(SfxService);
  private readonly content = inject(ContentService);
  private readonly language = inject(LanguageService);
  protected readonly barState = barState;
  protected readonly resources = computed(() => [...(this.session.universe()?.resources ?? [])].sort((a, b) => a.order - b.order));
  protected readonly mentalResource = computed(() => this.session.universe()?.settings.mentalResource);
  private readonly router = inject(Router);
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.router.url),
    ),
    { initialValue: this.router.url },
  );
  /** One ring per resource, the first outermost; three at most fit a medallion. */
  protected readonly rings = computed(() => this.resources().slice(0, 3).map((r, i) => ({ id: r.id, radius: 34 - i * 4 })));
  /** How far the portrait sits inside the rings, in the medallion's own 72 units. */
  protected readonly portraitInset = computed(() => `${((4 + this.rings().length * 4) / 72) * 100}%`);

  /** The share of a resource left, 0 to 100. */
  protected share(c: CharacterState, id: string): number {
    const r = c.resources[id];
    return r && r.max > 0 ? Math.max(0, Math.min(100, (r.current / r.max) * 100)) : 0;
  }

  /** "Health 7/12 · Sanity 8/10": the numbers the rings stand for. */
  protected resourceLine(c: CharacterState): string {
    return this.resources()
      .map((r) => `${resolveText(r.name, this.language.current(), this.language.fallback())} ${c.resources[r.id]?.current ?? 0}/${c.resources[r.id]?.max ?? 0}`)
      .join(' · ');
  }

  /** The member whose sheet is open: the one `?who=` names, else the first; none off the sheets. */
  protected readonly sheetOf = computed(() => {
    const tree = this.router.parseUrl(this.url());
    if (!this.url().startsWith('/play/party') || this.session.inCombat()) return undefined;
    const party = this.session.party();
    return (party.find((c) => c.id === tree.queryParamMap.get('who')) ?? party[0])?.id;
  });
  /** The party member whose turn it is in a fight. */
  protected readonly actingId = computed(() => (this.session.inCombat() ? this.session.combatView()?.actor?.id : undefined));

  /** A member's own portrait (a custom character picked one), else the archetype's. */
  protected portraitOf(c: CharacterState): string | undefined {
    const portrait = c.portrait ?? (c.archetype !== undefined ? this.session.ctx()?.archetypes.get(c.archetype)?.portrait : undefined);
    return assetUrl(this.content.universeDir(), portrait);
  }

  protected conditionName(id: string) {
    return this.session.ctx()?.conditions.get(id)?.name ?? id;
  }
}
