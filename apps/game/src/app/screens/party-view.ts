import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import { archetypeLook, carryState, type CarryState, type CharacterState } from '@rpg-engine/core';
import { AssetImage } from '../content/asset-image';
import { assetUrl } from '../content/assets';
import { ContentService } from '../content/content.service';
import { skillGroups } from '../content/skill-groups';
import { barState } from '../theme/bar-state';
import { TextPipe } from '../content/text.pipe';
import { UiPipe } from '../i18n/ui.pipe';
import { GameSessionService } from '../session/game-session.service';
import { typing } from '../shell/digit-keys';
import { TipDirective } from '../tip/tip.directive';

/**
 * The character sheet on the skeleton of play (design bible 06): one party member at a time,
 * picked on the party strip (`?who=`) or with Left and Right; who they are with resources,
 * conditions and perks, then the skills by group, then the inventory.
 */
@Component({
  selector: 'app-party-view',
  imports: [TextPipe, UiPipe, AssetImage, TipDirective],
  host: { '(document:keydown)': 'onKey($event)' },
  template: `
    @if (shown(); as c) {
      <div class="sheet" [class.down]="c.down">
        <div class="panel sheet-id">
          @if (stage(); as st) {
            <div class="stage-scene">
              <app-asset-image class="portrait" [src]="st.image" [alt]="st.name | t" />
              <app-asset-image class="portrait medallion" [src]="portraitOf(c)" alt="" />
            </div>
          } @else {
            <app-asset-image class="portrait" [src]="portraitOf(c)" [alt]="c.name | t" />
          }
          <div class="row between">
            <strong class="title">{{ c.name | t }} @if (c.main) { <span class="tag">{{ 'common.main' | ui }}</span> } @if (c.down) { <span class="tag">{{ 'common.down' | ui }}</span> }</strong>
            <span class="muted small">{{ archetypeName(c) | t }}</span>
          </div>
          <div class="stack">
            @for (r of resources(); track r.id) {
              <div class="row between small">
                <span>{{ r.name | t }}</span>
                <span>{{ c.resources[r.id]?.current }} / {{ c.resources[r.id]?.max }}</span>
              </div>
              <div class="bar" [class]="'bar ' + barState(c.resources[r.id]?.current ?? 0, c.resources[r.id]?.max ?? 0)" [class.mental]="r.id === mentalResource()">
                <div class="fill" [style.width.%]="((c.resources[r.id]?.current ?? 0) / (c.resources[r.id]?.max || 1)) * 100"></div>
              </div>
            }
          </div>
          @if (purse(c); as m) { <div class="row between small"><span>{{ 'party.money' | ui }}</span><span>{{ m }}</span></div> }
          @if (c.conditions.length || c.perks.length) {
            <div class="row gap wrap">
              @for (id of c.conditions; track id) {
                <span class="tag" [appTip]="{ kind: 'condition', id }">@if (conditionIcon(id); as i) { <img class="icon" [src]="i" alt="" /> }{{ conditionName(id) | t }}</span>
              }
              @for (id of c.perks; track id) { <span class="tag perk" [appTip]="{ kind: 'perk', id }">{{ perkName(id) | t }}</span> }
            </div>
          }
        </div>
        <div class="panel sheet-skills">
          <strong>{{ 'create.attributes' | ui }}</strong>
          <div class="sheet-attrs">
            @for (a of attributes(); track a.id) {
              <div class="row between small skill-row" [class.focused]="focus() === 'attribute:' + a.id" (mouseenter)="focus.set('attribute:' + a.id)" (focusin)="focus.set('attribute:' + a.id)">
                <span class="tip-term" [appTip]="{ kind: 'attribute', id: a.id, scene: false }">@if (universeAsset(a.icon); as i) { <img class="icon" [src]="i" alt="" /> }{{ a.name | t }}</span>
                <span>{{ c.attributes[a.id] ?? 0 }}</span>
              </div>
            }
          </div>
          <strong>{{ 'party.skills' | ui }}</strong>
          <div class="skills">
            @for (g of groups(); track g.group.id) {
              <div class="stack">
                <span class="muted small">{{ g.group.name | t }}</span>
                @for (s of g.skills; track s.id) {
                  <div class="row between small skill-row" [class.focused]="focus() === 'skill:' + s.id" (mouseenter)="focus.set('skill:' + s.id)" (focusin)="focus.set('skill:' + s.id)">
                    <span class="tip-term" [appTip]="{ kind: 'skill', id: s.id, scene: false }">@if (universeAsset(s.icon); as i) { <img class="icon" [src]="i" alt="" /> }{{ s.name | t }}</span>
                    <span>{{ c.skills[s.id] ?? 0 }}</span>
                  </div>
                }
              </div>
            }
          </div>
        </div>
        <div class="panel sheet-inv">
          <div class="stack">
            <div class="row between">
              <strong>{{ 'party.inventory' | ui }}</strong>
              @if (carry(c); as w) {
                @if (w.enabled) {
                  <span class="small" [class.error]="w.overloaded">
                    {{ 'carry.load' | ui: { load: w.load, capacity: w.capacity, unit: w.unit ?? '' } }}@if (w.overloaded) { · {{ 'carry.overloaded' | ui }} }
                  </span>
                }
              }
            </div>
            @for (e of c.inventory; track $index) {
              <div class="row between small">
                <span>
                  <span class="tip-term" [appTip]="{ kind: 'item', id: e.item }">@if (itemIcon(e.item); as i) { <img class="icon" [src]="i" alt="" /> }{{ session.itemName(e.item) | t }}</span> @if (e.quantity > 1) { ×{{ e.quantity }} } @if (e.equipped) { <span class="muted">· {{ 'party.equipped' | ui }}</span> }
                  @if (weightOf(e.item); as w) { <span class="muted"> · {{ w }} {{ unit() }}</span> }
                </span>
                <span class="row wrap">
                  @if (isConsumable(e.item)) {
                    <button type="button" class="btn small" (click)="session.useItem(c.id, e.item)">{{ 'party.use' | ui }}</button>
                  }
                  @if (isEquippable(e.item)) {
                    <button type="button" class="btn small subtle" (click)="session.equip(c.id, e.item, !e.equipped)">{{ (e.equipped ? 'party.unequip' : 'party.equip') | ui }}</button>
                  }
                  @for (o of others(c); track o.id) {
                    <button type="button" class="btn small subtle" (click)="session.giveItem(c.id, o.id, e.item)">{{ 'party.give' | ui: { name: o.name | t } }}</button>
                  }
                  <button type="button" class="btn small danger" (click)="session.dropItem(c.id, e.item)">{{ 'party.drop' | ui }}</button>
                </span>
              </div>
            }
            @if (c.inventory.length === 0) { <span class="muted small">{{ 'party.empty' | ui }}</span> }
          </div>
        </div>
      </div>
    }
  `,
})
export class PartyView {
  protected readonly session = inject(GameSessionService);
  private readonly content = inject(ContentService);
  private readonly router = inject(Router);
  private readonly who = toSignal(inject(ActivatedRoute).queryParamMap.pipe(map((q) => q.get('who'))), { initialValue: null });
  /** The member on the sheet: the one the strip named, else the first. */
  protected readonly shown = computed(() => {
    const party = this.session.party();
    return party.find((c) => c.id === this.who()) ?? party[0];
  });

  /** Left and right turn to the previous and the next member. */
  protected onKey(event: KeyboardEvent): void {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || typing(event.target)) return;
    const party = this.session.party();
    if (party.length < 2) return;
    const at = party.findIndex((c) => c.id === this.shown()?.id);
    const next = party[(at + (event.key === 'ArrowRight' ? 1 : -1) + party.length) % party.length];
    if (!next) return;
    event.preventDefault();
    void this.router.navigate(['/play/party'], { queryParams: { who: next.id }, replaceUrl: true });
  }
  protected readonly resources = computed(() => [...(this.session.universe()?.resources ?? [])].sort((a, b) => a.order - b.order));
  protected readonly groups = computed(() => skillGroups(this.session.universe()));

  protected readonly unit = computed(() => this.session.universe()?.settings.carry.unit ?? '');
  /** The resource whose bar takes the `mental` colours; every other bar takes `health`. */
  protected readonly mentalResource = computed(() => this.session.universe()?.settings.mentalResource);
  protected readonly barState = barState;

  protected carry(c: CharacterState): CarryState | undefined {
    const ctx = this.session.ctx();
    return ctx ? carryState(ctx, c) : undefined;
  }

  protected weightOf(id: string): number {
    const u = this.session.universe();
    if (!u?.settings.carry.enabled) return 0;
    return this.session.ctx()?.items.get(id)?.weight ?? 0;
  }

  /** The other living party members an item can be handed to. */
  protected others(c: CharacterState): CharacterState[] {
    return this.session.party().filter((o) => o.id !== c.id && !o.down);
  }

  protected universeAsset(path: string | undefined): string | undefined {
    return assetUrl(this.content.universeDir(), path);
  }

  protected readonly attributes = computed(() => this.session.universe()?.attributes ?? []);

  /** The attribute or skill row last pointed at (`kind:id`): its scene takes the portrait's place, as on character creation (06). */
  protected readonly focus = signal<string | undefined>(undefined);
  protected readonly stage = computed(() => {
    const [kind, id] = (this.focus() ?? '').split(':');
    const u = this.session.universe();
    const entity = kind === 'attribute' ? u?.attributes.find((a) => a.id === id) : u?.skills.find((s) => s.id === id);
    const image = this.universeAsset(entity?.scene);
    return entity && image ? { name: entity.name, image } : undefined;
  });

  /** The member's money with the universe's sign; none where the universe has no money. */
  protected purse(c: CharacterState): string | undefined {
    const money = this.session.universe()?.settings.money;
    if (!money?.enabled || c.money === undefined) return undefined;
    return this.session.moneyText(c.money);
  }

  /** A member's own portrait (a custom character picked one), else the archetype's. */
  protected portraitOf(c: CharacterState): string | undefined {
    return this.universeAsset(c.portrait ?? (c.archetype !== undefined ? this.session.ctx()?.archetypes.get(c.archetype)?.portrait : undefined));
  }

  protected conditionIcon(id: string): string | undefined {
    return this.universeAsset(this.session.ctx()?.conditions.get(id)?.icon);
  }

  protected itemIcon(id: string): string | undefined {
    return this.universeAsset(this.session.ctx()?.items.get(id)?.image);
  }

  protected archetypeName(c: CharacterState) {
    const archetype = c.archetype !== undefined ? this.session.ctx()?.archetypes.get(c.archetype) : undefined;
    return archetype ? archetypeLook(archetype, c.portrait).name : (c.archetype ?? '');
  }

  protected conditionName(id: string) {
    return this.session.ctx()?.conditions.get(id)?.name ?? id;
  }

  protected perkName(id: string) {
    return this.session.ctx()?.perks.get(id)?.name ?? id;
  }

  protected isConsumable(id: string): boolean {
    return this.session.ctx()?.items.get(id)?.consumable !== undefined;
  }

  protected isEquippable(id: string): boolean {
    const item = this.session.ctx()?.items.get(id);
    return !!item && (item.weapon !== undefined || item.armor !== undefined || item.modifiers.some((m) => !m.carried));
  }
}
