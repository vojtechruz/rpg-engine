import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import { EQUIP_SLOTS, itemSlot, resolveText, type Condition, type EquipSlot, type LocalizedText } from '@rpg-engine/content-schema';
import { archetypeLook, carryState, shortfall, skillProgress, slotOf, weaponAmmo, type CarryState, type CharacterState, type InventoryEntry } from '@rpg-engine/core';
import { AssetImage } from '../content/asset-image';
import { assetUrl } from '../content/assets';
import { ContentService } from '../content/content.service';
import { LanguageService } from '../content/language.service';
import { UiTextService } from '../i18n/ui-text.service';
import { RichText } from '../tip/rich-text';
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
  imports: [TextPipe, UiPipe, AssetImage, TipDirective, RichText],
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
            <span class="muted small">{{ archetypeName(c) | t }}@if (backgroundOf(c); as b) { · <span [title]="b.flavor | t">{{ b.name | t }}</span> }</span>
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
          <div class="sheet-block">
            <strong>{{ 'party.conditions' | ui }}</strong>
            @for (k of conditionsOf(c); track k.id) {
              <div class="sheet-entry">
                <span class="row gap">
                  @if (k.icon) { <img class="icon" [src]="k.icon" alt="" /> }
                  <strong class="tip-term" [appTip]="{ kind: 'condition', id: k.id }">{{ k.name | t }}</strong>
                  @if (k.trauma) { <span class="tag">{{ 'glossary.trauma' | ui }}</span> }
                  <span class="muted small push">{{ k.duration | ui }}</span>
                </span>
                @if (k.description) { <span class="small"><app-rich-text [text]="k.description" /></span> }
              </div>
            } @empty { <span class="muted small">{{ 'party.noConditions' | ui }}</span> }
          </div>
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
                    @if (progress(c, s.id); as p) {
                      <span class="skill-grow" [title]="'party.progressTip' | ui: { xp: p.xp, need: p.need }">
                        @if (p.today) { <span class="today" [title]="'party.today' | ui: { n: p.today }">+{{ p.today }}</span> }
                        <span class="grow-bar"><span class="fill" [style.width.%]="(p.xp / p.need) * 100"></span></span>
                      </span>
                    }
                    <span class="skill-value">{{ c.skills[s.id] ?? 0 }}</span>
                  </div>
                }
              </div>
            }
          </div>
          <div class="sheet-block perks">
            <div class="row between"><strong>{{ 'party.perks' | ui }}</strong><span class="muted small">{{ 'party.perksHint' | ui }}</span></div>
            @for (k of perksOf(c); track k.id) {
              <div class="sheet-entry" [class.locked]="k.locked">
                <span class="row gap">
                  <strong class="tip-term" [appTip]="{ kind: 'perk', id: k.id }">{{ k.name | t }}</strong>
                  @if (k.locked) { <span class="muted small">{{ 'party.locked' | ui }}@if (k.need) { · {{ k.need }} }</span> }
                </span>
                @if (k.flavor && !k.locked) { <span class="muted small">{{ k.flavor | t }}</span> }
                @if (k.description) { <span class="small"><app-rich-text [text]="k.description" /></span> }
              </div>
            } @empty { <span class="muted small">{{ 'party.noPerks' | ui }}</span> }
          </div>
        </div>
        <div class="panel sheet-inv">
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
          <div class="slot-tiles">
            @for (s of slotTiles(c); track s.slot) {
              @if (s.tile; as t) {
                <button type="button" class="ware item-tile slot-tile" [class.selected]="picked() === t.index" [attr.aria-pressed]="picked() === t.index" (click)="pick(t.index)">
                  @if (t.icon) { <img class="ware-icon" [src]="t.icon" alt="" /> } @else { <span class="ware-icon"></span> }
                  <span class="ware-body">
                    <strong>{{ t.name }}</strong>
                    <span class="muted small">{{ slotLabel(s.slot) }}@if (roundsLine(c, t.index); as r) { · {{ r }} }</span>
                  </span>
                </button>
              } @else {
                <div class="ware slot-tile empty">
                  @if (slotIcon(s.slot); as g) { <img class="ware-icon ghost" [src]="g" alt="" /> } @else { <span class="ware-icon"></span> }
                  <span class="ware-body"><strong>{{ slotLabel(s.slot) }}</strong><span class="muted small">{{ 'slot.empty' | ui }}</span></span>
                </div>
              }
            }
          </div>
          @for (group of inventoryGroups(c); track group.key) {
            <span class="muted small">{{ group.key | ui }}</span>
            <div class="item-tiles">
              @for (t of group.tiles; track t.index) {
                <button type="button" class="ware item-tile" [class.selected]="picked() === t.index" [attr.aria-pressed]="picked() === t.index" (click)="pick(t.index)">
                  @if (t.icon) { <img class="ware-icon" [src]="t.icon" alt="" /> } @else { <span class="ware-icon"></span> }
                  <span class="ware-body">
                    <strong>{{ t.name }}@if (t.entry.quantity > 1) { ×{{ t.entry.quantity }} }</strong>
                    <span class="muted small">{{ t.facts }}</span>
                  </span>
                </button>
              }
            </div>
          }
          @if (c.inventory.length === 0) { <span class="muted small">{{ 'party.empty' | ui }}</span> }
          @if (pickedTile(c); as t) {
            <div class="item-detail">
              <strong>{{ t.name }}@if (t.entry.quantity > 1) { ×{{ t.entry.quantity }} }</strong>
              @if (t.facts) { <span class="muted small">{{ t.facts }}</span> }
              @if (t.description) { <span class="small"><app-rich-text [text]="t.description" /></span> }
              <span class="row gap wrap">
                @if (isConsumable(t.entry.item)) {
                  <button type="button" class="btn small" (click)="session.useItem(c.id, t.entry.item)">{{ 'party.use' | ui }}</button>
                }
                @if (isEquippable(t.entry.item)) {
                  <button type="button" class="btn small subtle" (click)="session.equip(c.id, t.entry.item, !t.entry.equipped)">{{ (t.entry.equipped ? 'party.unequip' : 'party.equip') | ui }}</button>
                }
                @for (o of others(c); track o.id) {
                  <button type="button" class="btn small subtle" (click)="session.giveItem(c.id, o.id, t.entry.item)">{{ 'party.give' | ui: { name: o.name | t } }}</button>
                }
                <button type="button" class="btn small danger" (click)="session.dropItem(c.id, t.entry.item)">{{ 'party.drop' | ui }}</button>
              </span>
            </div>
          } @else if (c.inventory.length > 0) {
            <span class="item-detail muted small">{{ 'party.pickItem' | ui }}</span>
          }
        </div>
      </div>
    }
  `,
})
export class PartyView {
  protected readonly session = inject(GameSessionService);
  private readonly content = inject(ContentService);
  private readonly language = inject(LanguageService);
  private readonly ui = inject(UiTextService);
  private readonly router = inject(Router);
  private readonly who = toSignal(inject(ActivatedRoute).queryParamMap.pipe(map((q) => q.get('who'))), { initialValue: null });
  /** The member on the sheet: the one the strip named, else the first. */
  protected readonly shown = computed(() => {
    const party = this.session.party();
    return party.find((c) => c.id === this.who()) ?? party[0];
  });

  /** The inventory row picked for its detail and actions (index into the member's inventory). */
  protected readonly picked = signal<number | undefined>(undefined);

  constructor() {
    // A new member on the sheet starts with nothing picked.
    effect(() => {
      this.shown()?.id;
      this.picked.set(undefined);
      this.focus.set(undefined);
    });
  }

  protected pick(index: number): void {
    const next = this.picked() === index ? undefined : index;
    this.picked.set(next);
    // The picked item's scene takes the stage; putting it back returns the portrait.
    const item = next === undefined ? undefined : this.shown()?.inventory[next]?.item;
    this.focus.set(item === undefined ? undefined : `item:${item}`);
  }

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

  /** The attribute or skill row last pointed at, or the item tile picked (`kind:id`): its scene takes the portrait's place, as on character creation (06). */
  protected readonly focus = signal<string | undefined>(undefined);
  protected readonly stage = computed(() => {
    const [kind, id] = (this.focus() ?? '').split(':');
    const u = this.session.universe();
    const entity = kind === 'attribute' ? u?.attributes.find((a) => a.id === id) : kind === 'item' ? u?.items.find((it) => it.id === id) : u?.skills.find((s) => s.id === id);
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

  /** Where the member comes from: the background picked at creation, if any. */
  protected backgroundOf(c: CharacterState) {
    return c.background !== undefined ? this.session.universe()?.backgrounds.find((b) => b.id === c.background) : undefined;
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

  /** The member's conditions with what they do and how long they last. */
  protected conditionsOf(c: CharacterState) {
    return c.conditions.map((id) => {
      const k = this.session.ctx()?.conditions.get(id);
      return {
        id,
        name: k?.name ?? id,
        description: k?.description,
        icon: this.universeAsset(k?.icon),
        trauma: k?.kind === 'trauma',
        duration: `glossary.duration.${k?.duration ?? 'rest'}` as const,
      };
    });
  }

  /** The member's perks, then the ones still locked (hidden perks stay out until gained), with what a locked skill perk still needs. */
  protected perksOf(c: CharacterState) {
    const perks = this.session.universe()?.perks ?? [];
    const owned = perks.filter((p) => c.perks.includes(p.id));
    // A perk without a requirement is never earned in play (archetype or creation pick only).
    const locked = perks.filter((p) => !c.perks.includes(p.id) && !p.hidden && p.requirement !== undefined);
    return [
      ...owned.map((p) => ({ id: p.id, name: p.name, description: p.description, flavor: p.flavor, locked: false, need: '' })),
      ...locked.map((p) => ({ id: p.id, name: p.name, description: p.description, flavor: p.flavor, locked: true, need: p.requirement ? this.need(c, p.requirement) : '' })),
    ];
  }

  /** What a locked perk still needs, when it is a skill or an attribute the member can reach ("Lockpicking 60, now 45"); other requirements are told by the perk's description. */
  private need(c: CharacterState, requirement: Condition): string {
    const ctx = this.session.ctx();
    const state = this.session.state();
    const short = ctx && state ? shortfall(ctx, state, requirement, { actorId: c.id }) : undefined;
    if (!short || (short.kind !== 'skill' && short.kind !== 'attribute') || short.need > 100) return '';
    const named = short.kind === 'skill' ? ctx?.skills.get(short.id)?.name : this.session.universe()?.attributes.find((a) => a.id === short.id)?.name;
    return this.ui.t('party.needSkill', { skill: named ? this.text(named) : short.id, n: short.need, now: short.have });
  }

  /** A skill's way to its next point and the points it gained today; none where it cannot grow. */
  protected progress(c: CharacterState, skill: string) {
    const ctx = this.session.ctx();
    const state = this.session.state();
    const p = ctx ? skillProgress(ctx, c, skill) : undefined;
    if (!p || !state) return undefined;
    const day = this.session.dayAt(state.minutes);
    let today = 0;
    let before: number | undefined;
    for (const e of state.log) {
      if (e.kind !== 'skill' || e.who !== c.id || e.skill !== skill) continue;
      if (this.session.dayAt(e.t) === day) today += before === undefined ? 1 : e.value - before;
      before = e.value;
    }
    return { ...p, today };
  }

  /** The inventory as tiles, what is equipped first, then what is carried. */
  protected inventoryGroups(c: CharacterState) {
    const tiles = c.inventory.map((entry, index) => this.tile(entry, index));
    return [{ key: 'party.carriedGroup' as const, tiles: tiles.filter((t) => !t.entry.equipped) }].filter((g) => g.tiles.length > 0);
  }

  /** The three slots as tiles (drd-game's equipment): what is worn, or an empty frame with the slot's name. */
  protected slotTiles(c: CharacterState) {
    const ctx = this.session.ctx();
    return EQUIP_SLOTS.map((slot) => {
      const index = ctx ? c.inventory.findIndex((e) => e.equipped && slotOf(ctx, e.item) === slot) : -1;
      const entry = index >= 0 ? c.inventory[index] : undefined;
      return { slot, tile: entry ? this.tile(entry, index) : undefined };
    });
  }

  /**
   * Rounds of a worn weapon that fires ammunition, as the next fight will find it: there is
   * always time to reload between fights.
   */
  protected roundsLine(c: CharacterState, index: number): string {
    const ctx = this.session.ctx();
    const entry = c.inventory[index];
    const a = ctx && entry ? weaponAmmo(ctx, c, entry) : undefined;
    if (!a || !entry) return '';
    if (a.capacity === undefined) return this.ui.t('slot.spare', { n: a.spare });
    const total = (entry.loaded ?? 0) + a.spare;
    const loaded = Math.min(a.capacity, total);
    const spare = total - loaded;
    return this.ui.t('slot.rounds', { loaded, cap: a.capacity, spare });
  }

  /** The universe's ghost icon of an empty slot (04 family `slot`), if it has one. */
  protected slotIcon(slot: EquipSlot): string | undefined {
    return this.universeAsset(this.session.universe()?.slotIcons?.[slot]);
  }

  protected slotLabel(slot: EquipSlot): string {
    return this.ui.t(`slot.${slot}` as const);
  }

  protected pickedTile(c: CharacterState) {
    const i = this.picked();
    const entry = i === undefined ? undefined : c.inventory[i];
    return entry && i !== undefined ? this.tile(entry, i) : undefined;
  }

  private tile(entry: InventoryEntry, index: number) {
    const item = this.session.ctx()?.items.get(entry.item);
    return {
      index,
      entry,
      name: this.text(this.session.itemName(entry.item)),
      icon: this.itemIcon(entry.item),
      description: item?.description,
      facts: this.facts(entry.item),
    };
  }

  /** What an item does, in one line: the weapon's skill and damage, armour, modifiers, use, weight. */
  private facts(id: string): string {
    const ctx = this.session.ctx();
    const item = ctx?.items.get(id);
    if (!ctx || !item) return '';
    const skillName = (s: string) => (s === 'all' ? this.ui.t('party.fact.allChecks') : this.text(ctx.skills.get(s)?.name ?? s));
    const parts: string[] = [];
    if (item.weapon) parts.push(skillName(item.weapon.skill), this.ui.t('party.fact.damage', { n: item.weapon.damage }));
    if (item.weapon?.ammoMax !== undefined) parts.push(this.ui.t('party.fact.holds', { n: item.weapon.ammoMax }));
    if (item.armor) parts.push(this.ui.t('party.fact.armor', { n: item.armor.value }));
    for (const m of item.modifiers) parts.push(`${skillName(m.skill)} ${m.value > 0 ? '+' : '−'}${Math.abs(m.value)}`);
    if (item.consumable) parts.push(this.ui.t('glossary.item.consumable'));
    const w = this.weightOf(id);
    if (w) parts.push(`${w} ${this.unit()}`.trim());
    return parts.join(' · ');
  }

  private text(t: LocalizedText): string {
    return resolveText(t, this.language.current(), this.language.fallback());
  }

  protected isConsumable(id: string): boolean {
    return this.session.ctx()?.items.get(id)?.consumable !== undefined;
  }

  protected isEquippable(id: string): boolean {
    const item = this.session.ctx()?.items.get(id);
    return !!item && itemSlot(item) !== undefined;
  }
}
