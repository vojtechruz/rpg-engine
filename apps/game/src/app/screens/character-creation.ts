import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { resolveText, type Archetype, type Attribute, type LocalizedText } from '@rpg-engine/content-schema';
import { carryBudget, carryLoad, sheetBudget, sheetItems, type CarryState, type CharacterSheet, type SheetBudget } from '@rpg-engine/core';
import { AssetImage } from '../content/asset-image';
import { assetUrl } from '../content/assets';
import { ContentService } from '../content/content.service';
import { LanguageService } from '../content/language.service';
import { skillGroups } from '../content/skill-groups';
import { TextPipe } from '../content/text.pipe';
import { UiPipe } from '../i18n/ui.pipe';
import { UiTextService } from '../i18n/ui-text.service';
import { GameSessionService } from '../session/game-session.service';
import { PartyDraftService } from '../session/party-draft.service';
import { TipDirective } from '../tip/tip.directive';

interface MemberView {
  index: number;
  archetype: Archetype;
  sheet: CharacterSheet;
  budget: SheetBudget;
  carry: CarryState;
  /** The name as typed, empty when the archetype's name stands. */
  typedName: string;
}

/**
 * Character creation: one card per party member with a name, the attributes
 * and skills to move within the universe's creation rules, and the kit. The
 * rules come from `universe.settings.creation`; the budget is computed by the
 * core on every change, so what the screen allows is exactly what `start`
 * accepts.
 */
@Component({
  selector: 'app-character-creation',
  imports: [TextPipe, UiPipe, RouterLink, AssetImage, TipDirective],
  template: `
    <main class="menu">
      <section class="menu-left">
        <span class="muted">{{ 'common.universe' | ui }}: {{ content.universe()?.name | t }}</span>
        <h1>{{ 'create.title' | ui }}<br /><small>{{ content.campaign()?.name ?? content.scenario()?.name | t }}</small></h1>
        <button class="btn primary big" type="button" (click)="begin()" [disabled]="!canStart()">
          <strong>{{ 'create.begin' | ui }}</strong>
          <span class="muted">{{ canStart() ? ('menu.partyOf' | ui: { n: members().length }) : ('create.fixFirst' | ui) }}</span>
        </button>
        @if (rules()?.enabled) {
          <button class="btn big" type="button" (click)="beginAsWritten()"><strong>{{ 'create.beginAsWritten' | ui }}</strong><span class="muted">{{ 'create.asWrittenHint' | ui }}</span></button>
        }
        <a routerLink="/menu" class="btn big" (click)="draft.clear()"><strong>{{ 'menu.backToMenu' | ui }}</strong><span class="muted">{{ 'create.pickOthers' | ui }}</span></a>
        @if (rules(); as r) {
          <p class="muted small">
            @if (r.enabled) {
              {{ 'create.rules' | ui: { attributePoints: r.attributePoints, skillPoints: r.skillPoints, attributeShift: r.attributeShift, skillShift: r.skillShift, step: r.step } }}
            } @else {
              {{ 'create.rulesDisabled' | ui }}
            }
          </p>
        }
        @if (session.error(); as e) { <span class="error small">{{ e }}</span> }
      </section>
      <section class="menu-right stack gap">
        @for (m of members(); track m.index) {
          <div class="panel stack gap">
            <div class="row between">
              <app-asset-image class="portrait small" [src]="universeAsset(m.archetype.portrait)" [alt]="m.archetype.name | t" />
              <strong class="grow">{{ m.archetype.name | t }} @if (m.index === 0) { <span class="tag">{{ 'common.main' | ui }}</span> }</strong>
              <span class="row gap">
                <span class="muted small">{{ pointsLine(m.budget) }}</span>
                <button type="button" class="btn small subtle" (click)="draft.reset(m.index)">{{ 'create.reset' | ui }}</button>
              </span>
            </div>
            <label class="field">
              <span>{{ 'create.name' | ui }}</span>
              <input type="text" maxlength="40" [value]="m.typedName" [placeholder]="m.archetype.name | t" (input)="setName(m.index, $event)" />
            </label>
            <div class="columns">
              <div class="stack">
                <span class="muted small">{{ 'create.attributes' | ui }}</span>
                @for (a of attributes(); track a.id) {
                  <div class="row between small">
                    <span class="tip-term" [appTip]="{ kind: 'attribute', id: a.id }">@if (universeAsset(a.icon); as i) { <img class="icon" [src]="i" alt="" /> }{{ a.name | t }}</span>
                    <span class="row">
                      @if (rules()?.enabled) {
                        <button type="button" class="btn small" (click)="moveAttribute(m, a.id, -1)" [disabled]="!canMoveAttribute(m, a.id, -1)">−</button>
                      }
                      <span class="value" [class.changed]="m.budget.attributes[a.id] !== m.budget.baseAttributes[a.id]">{{ m.budget.attributes[a.id] }}</span>
                      @if (rules()?.enabled) {
                        <button type="button" class="btn small" (click)="moveAttribute(m, a.id, 1)" [disabled]="!canMoveAttribute(m, a.id, 1)">+</button>
                      }
                    </span>
                  </div>
                }
              </div>
              <div class="skills">
                @for (g of groups(); track g.group.id) {
                  <div class="stack">
                    <span class="muted small">{{ g.group.name | t }}</span>
                    @for (s of g.skills; track s.id) {
                      <div class="row between small">
                        <span class="tip-term" [appTip]="{ kind: 'skill', id: s.id }">@if (universeAsset(s.icon); as i) { <img class="icon" [src]="i" alt="" /> }{{ s.name | t }}</span>
                        <span class="row">
                          @if (rules()?.enabled) {
                            <button type="button" class="btn small" (click)="moveSkill(m, s.id, -1)" [disabled]="!canMoveSkill(m, s.id, -1)">−</button>
                          }
                          <span class="value" [class.changed]="m.budget.skills[s.id] !== m.budget.baseSkills[s.id]">{{ m.budget.skills[s.id] }}</span>
                          @if (rules()?.enabled) {
                            <button type="button" class="btn small" (click)="moveSkill(m, s.id, 1)" [disabled]="!canMoveSkill(m, s.id, 1)">+</button>
                          }
                        </span>
                      </div>
                    }
                  </div>
                }
              </div>
            </div>
            <div class="stack">
              <div class="row between">
                <span class="muted small">{{ 'create.equipment' | ui }}</span>
                @if (m.carry.enabled) {
                  <span class="small" [class.error]="m.carry.overloaded">
                    {{ 'carry.load' | ui: { load: m.carry.load, capacity: m.carry.capacity, unit: m.carry.unit ?? '' } }}@if (m.carry.overloaded) { · {{ 'carry.overloaded' | ui }} }
                  </span>
                }
              </div>
              <div class="cards">
                <button type="button" class="card selectable" [class.selected]="m.sheet.kit === undefined" (click)="setKit(m.index, undefined)">
                  <strong>{{ 'create.asWritten' | ui }}</strong>
                  <span class="small">{{ itemsLine(m.archetype.items) }}</span>
                  @if (m.carry.enabled) { <span class="muted small">{{ weightLine(m.archetype.items) }}</span> }
                </button>
                @for (k of m.archetype.kits; track k.id) {
                  <button type="button" class="card selectable" [class.selected]="m.sheet.kit === k.id" (click)="setKit(m.index, k.id)">
                    <strong>{{ k.name | t }}</strong>
                    @if (k.description) { <span class="small">{{ k.description | t }}</span> }
                    <span class="muted small">{{ itemsLine(k.items) }}@if (m.carry.enabled) { · {{ weightLine(k.items) }} }</span>
                  </button>
                }
              </div>
            </div>
            @if (m.budget.issues.length > 0) {
              <ul class="issues">
                @for (issue of m.budget.issues; track $index) { <li class="error">{{ issue.message }}</li> }
              </ul>
            }
          </div>
        }
      </section>
    </main>
  `,
  styles: `
    .value { min-width: 2.5em; text-align: center; }
    .value.changed { font-weight: 600; text-decoration: underline; }
    .columns { display: grid; grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr)); gap: 1rem; }
    .skills { display: grid; grid-template-columns: repeat(auto-fill, minmax(12.5rem, 1fr)); gap: 0.5rem 1rem; }
    input[type='text'] { flex-grow: 1; max-width: 26.25rem; min-height: 2rem; padding: 0.25rem 0.5rem; border: 1px solid var(--line); background: var(--panel); color: var(--ink); font: inherit; }
  `,
})
export class CharacterCreation {
  protected readonly content = inject(ContentService);
  protected readonly session = inject(GameSessionService);
  protected readonly draft = inject(PartyDraftService);
  private readonly language = inject(LanguageService);
  private readonly ui = inject(UiTextService);
  private readonly router = inject(Router);

  protected readonly rules = computed(() => this.content.universe()?.settings.creation);
  protected readonly attributes = computed<Attribute[]>(() => this.content.universe()?.attributes ?? []);

  protected universeAsset(path: string | undefined): string | undefined {
    return assetUrl(this.content.universeDir(), path);
  }
  protected readonly groups = computed(() => skillGroups(this.content.universe()));
  protected readonly members = computed<MemberView[]>(() => {
    const universe = this.content.universe();
    if (!universe) return [];
    const sheets = this.draft.sheets();
    return this.draft
      .archetypes()
      .map((id, index) => {
        const archetype = universe.archetypes.find((a) => a.id === id);
        if (!archetype) return undefined;
        const sheet = sheets[index] ?? {};
        const budget = sheetBudget(universe, archetype, sheet);
        const carry = carryBudget(universe, budget.attributes, sheetItems(archetype, sheet));
        return { index, archetype, sheet, budget, carry, typedName: this.typedName(sheet) };
      })
      .filter((m): m is MemberView => m !== undefined);
  });
  protected readonly canStart = computed(() => this.content.ready() && this.members().length > 0 && this.members().every((m) => m.budget.issues.length === 0));

  constructor() {
    // Landing here without a draft (a reload, a typed URL) goes back to the menu.
    if (this.draft.archetypes().length === 0) void this.router.navigateByUrl('/menu');
  }

  protected pointsLine(b: SheetBudget): string {
    const r = this.rules();
    if (!r?.enabled) return '';
    return this.ui.t('create.pointsLeft', { a: b.attributePointsLeft, s: b.skillPointsLeft });
  }

  protected itemsLine(items: { item: string }[]): string {
    const counts = new Map<string, number>();
    for (const i of items) counts.set(i.item, (counts.get(i.item) ?? 0) + 1);
    return [...counts].map(([id, n]) => `${this.itemName(id)}${n > 1 ? ` ×${n}` : ''}`).join(', ') || this.ui.t('create.nothing');
  }

  protected weightLine(items: { item: string }[]): string {
    const u = this.content.universe();
    if (!u) return '';
    return `${carryLoad(u, items)} ${u.settings.carry.unit ?? ''}`.trim();
  }

  private itemName(id: string): string {
    const item = this.content.universe()?.items.find((i) => i.id === id);
    return item ? resolveText(item.name, this.language.current(), this.language.fallback()) : id;
  }

  protected setName(index: number, event: Event): void {
    const text = (event.target as HTMLInputElement).value.trim();
    // A typed name is the same in every language: a plain string is a valid LocalizedText.
    const name: LocalizedText | undefined = text === '' ? undefined : text;
    this.draft.update(index, (s) => ({ ...s, name }));
  }

  protected setKit(index: number, kit: string | undefined): void {
    this.draft.update(index, (s) => ({ ...s, kit }));
  }

  protected canMoveAttribute(m: MemberView, id: string, direction: 1 | -1): boolean {
    const r = this.rules();
    if (!r?.enabled) return false;
    const next = (m.budget.attributes[id] ?? 0) + direction * r.step;
    const base = m.budget.baseAttributes[id] ?? 0;
    if (next < r.attributeRange.min || next > r.attributeRange.max || Math.abs(next - base) > r.attributeShift) return false;
    return direction < 0 || m.budget.attributePointsLeft >= r.step;
  }

  protected moveAttribute(m: MemberView, id: string, direction: 1 | -1): void {
    const r = this.rules();
    if (!r || !this.canMoveAttribute(m, id, direction)) return;
    const next = (m.budget.attributes[id] ?? 0) + direction * r.step;
    this.draft.update(m.index, (s) => ({ ...s, attributes: { ...s.attributes, [id]: next } }));
  }

  protected canMoveSkill(m: MemberView, id: string, direction: 1 | -1): boolean {
    const r = this.rules();
    if (!r?.enabled) return false;
    const next = (m.budget.skills[id] ?? 0) + direction * r.step;
    const base = m.budget.baseSkills[id] ?? 0;
    if (next < r.skillRange.min || next > r.skillRange.max || Math.abs(next - base) > r.skillShift) return false;
    return direction < 0 || m.budget.skillPointsLeft >= r.step;
  }

  protected moveSkill(m: MemberView, id: string, direction: 1 | -1): void {
    const r = this.rules();
    if (!r || !this.canMoveSkill(m, id, direction)) return;
    const next = (m.budget.skills[id] ?? 0) + direction * r.step;
    this.draft.update(m.index, (s) => ({ ...s, skills: { ...s.skills, [id]: next } }));
  }

  protected async begin(): Promise<void> {
    await this.start(this.draft.sheets());
  }

  protected async beginAsWritten(): Promise<void> {
    await this.start(this.draft.archetypes().map(() => ({})));
  }

  private async start(sheets: CharacterSheet[]): Promise<void> {
    await this.content.loadStart();
    const party = this.draft.archetypes().map((archetype, i) => ({ archetype, main: i === 0, sheet: sheets[i] ?? {} }));
    if (this.session.start(party)) {
      this.draft.clear();
      await this.router.navigateByUrl('/play');
    }
  }

  private typedName(sheet: CharacterSheet): string {
    if (sheet.name === undefined) return '';
    return typeof sheet.name === 'string' ? sheet.name : resolveText(sheet.name, this.language.current(), this.language.fallback());
  }
}
