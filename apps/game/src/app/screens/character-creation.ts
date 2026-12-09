import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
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
import { addMember, canAdd, fillRecommended, isLocked, makeLead, partyRules, removeMember, replaceMember, sizeFits, type PartyRules } from '../session/party-rules';
import { pickScene, scenePool, sceneUrl } from '../content/scenes';
import { typing } from '../shell/digit-keys';
import { ScreenNav } from '../shell/screen-nav';
import { TipDirective } from '../tip/tip.directive';

interface MemberView {
  index: number;
  archetype: Archetype;
  sheet: CharacterSheet;
  budget: SheetBudget;
  carry: CarryState;
  /** The campaign put this member here: not removable, not changeable. */
  locked: boolean;
  /** Name and kit may be chosen. */
  editable: boolean;
  /** Attributes and skills may be moved. */
  tunable: boolean;
  /** The name as typed, empty when the archetype's name stands. */
  typedName: string;
}

/** The steps of one member's creation, in order; digits jump to them. A fixed party has no origin to pick. */
const STEPS = ['origin', 'who', 'attributes', 'skills', 'kit'] as const;
type Step = (typeof STEPS)[number];

/**
 * The party of a new campaign, put together member by member (design bible 06): the party runs
 * along the bottom as slots (add, remove; the campaign may fill some itself), one member stands
 * on the left (portrait, who they are, what is still open) and the step being decided is on the
 * right (origin = which archetype, then who, attributes, skills, kit). Picking an archetype
 * makes a complete character; the later steps only change it. What may be picked and changed
 * comes from `party-rules` (the campaign) and `universe.settings.creation`. The
 * rules come from `universe.settings.creation`; the budget is computed by the core on every
 * change, so what the screen allows is exactly what `start` accepts.
 */
@Component({
  selector: 'app-character-creation',
  imports: [TextPipe, UiPipe, AssetImage, TipDirective, ScreenNav],
  host: { '(document:keydown)': 'onKey($event)' },
  template: `
    <app-screen-nav backLabel="title.backToCampaigns" [backTo]="'/u/' + (content.universe()?.id ?? '') + '?panel=campaigns'" />
    <main class="create">
      @if (scene(); as url) { <img class="scene-image create-scene" [src]="url" alt="" /> }
      <header class="create-head">
        <div class="create-title">
          <h1>{{ 'create.title' | ui }}</h1>
          <span class="muted small">{{ content.campaign()?.name ?? content.scenario()?.name | t }} · {{ 'create.partySize' | ui: { n: members().length, min: party().min, max: party().max } }}</span>
        </div>
        <nav class="create-steps" [attr.aria-label]="'create.steps' | ui">
          @for (s of steps(); track s; let i = $index) {
            <button type="button" class="step-tab" [class.active]="activeStep() === s" [attr.aria-current]="activeStep() === s ? 'step' : null" [disabled]="!shown() && s !== 'origin'" (click)="step.set(s)">
              <kbd class="key">{{ i + 1 }}</kbd>{{ stepLabel(s) }}
            </button>
          }
        </nav>
      </header>
      <div class="create-stage">
        @if (shown(); as m) {
          <section class="panel showcase">
            <app-asset-image class="portrait" [src]="universeAsset(m.archetype.portrait)" [alt]="m.archetype.name | t" />
            <div class="row between">
              <strong class="title">{{ m.typedName || (m.archetype.name | t) }} @if (m.index === 0) { <span class="tag">{{ 'common.main' | ui }}</span> } @if (m.locked && party().mode !== 'fixed') { <span class="tag">{{ 'create.given' | ui }}</span> }</strong>
              <span class="muted small">{{ m.archetype.name | t }}</span>
            </div>
            @if (m.archetype.description) { <p class="muted small showcase-text">{{ m.archetype.description | t }}</p> }
            @if (m.archetype.perks.length) {
              <div class="row gap wrap">
                @for (id of m.archetype.perks; track id) { <span class="tag perk" [appTip]="{ kind: 'perk', id }">{{ perkName(id) | t }}</span> }
              </div>
            }
            <div class="stack showcase-facts">
              @if (m.tunable) {
                <div class="row between small"><span>{{ 'create.attributes' | ui }}</span><span [class.todo]="m.budget.attributePointsLeft > 0">{{ 'create.left' | ui: { n: m.budget.attributePointsLeft } }}</span></div>
                <div class="row between small"><span>{{ 'party.skills' | ui }}</span><span [class.todo]="m.budget.skillPointsLeft > 0">{{ 'create.left' | ui: { n: m.budget.skillPointsLeft } }}</span></div>
              }
              <div class="row between small"><span>{{ 'create.equipment' | ui }}</span><span>{{ kitName(m) }}</span></div>
              @if (m.carry.enabled) {
                <div class="row between small"><span>{{ 'create.load' | ui }}</span><span [class.error]="m.carry.overloaded">{{ m.carry.load }} / {{ m.carry.capacity }} {{ m.carry.unit ?? '' }}</span></div>
              }
            </div>
            @if (m.budget.issues.length > 0) {
              <ul class="issues">
                @for (issue of m.budget.issues; track $index) { <li class="error">{{ issue.message }}</li> }
              </ul>
            }
            @if (!m.locked) {
              <div class="row gap wrap showcase-actions">
                @if (m.editable) { <button type="button" class="btn small subtle" (click)="draft.reset(m.index)" [disabled]="untouched(m)">{{ 'create.reset' | ui }}</button> }
                @if (m.index > 0 && party().locked.length === 0) { <button type="button" class="btn small subtle" (click)="lead(m.index)">{{ 'create.makeLead' | ui }}</button> }
                <button type="button" class="btn small danger" (click)="remove(m.index)">{{ 'create.remove' | ui }}</button>
              </div>
            }
          </section>
        } @else {
          <section class="panel showcase empty">
            <div class="portrait empty-portrait" aria-hidden="true">+</div>
            <strong class="title">{{ 'create.newMember' | ui }}</strong>
            <p class="muted small showcase-text">{{ 'create.newMemberHint' | ui }}</p>
          </section>
        }
        <section class="panel create-step">
          @if (activeStep() === 'origin') {
            <div class="row between">
              <strong>{{ stepLabel('origin') }}</strong>
              @if (canRecommend()) { <button type="button" class="btn small" (click)="recommend()">{{ 'create.recommended' | ui }}</button> }
            </div>
            <p class="muted small">{{ (shown()?.locked ? 'create.lockedHint' : party().mode === 'custom' ? 'create.originHint' : 'create.originHintAsWritten') | ui }}</p>
            <div class="origin-cards">
              @for (a of archetypes(); track a.id) {
                <button type="button" class="card selectable origin-card" [class.selected]="shown()?.archetype?.id === a.id" [attr.aria-pressed]="shown()?.archetype?.id === a.id" [disabled]="originBlocked(a.id)" (click)="pickOrigin(a.id)">
                  <app-asset-image class="portrait" [src]="universeAsset(a.portrait)" alt="" />
                  <span class="stack">
                    <strong>{{ a.name | t }} @if (inParty(a.id) && shown()?.archetype?.id !== a.id) { <span class="tag">{{ 'create.inParty' | ui }}</span> }</strong>
                    @if (a.description) { <span class="small">{{ a.description | t }}</span> }
                    <span class="muted small">{{ topSkills(a) }}</span>
                  </span>
                </button>
              }
            </div>
          } @else if (shown(); as m) {
            @switch (activeStep()) {
              @case ('who') {
                <strong>{{ stepLabel('who') }}</strong>
                @if (m.editable) {
                  <label class="field">
                    <span>{{ 'create.name' | ui }}</span>
                    <input type="text" maxlength="40" [value]="m.typedName" [placeholder]="m.archetype.name | t" (input)="setName(m.index, $event)" />
                  </label>
                }
                @if (m.archetype.description) { <p>{{ m.archetype.description | t }}</p> }
                @for (id of m.archetype.perks; track id) {
                  <div class="card">
                    <strong><span class="tag perk">{{ perkName(id) | t }}</span></strong>
                    @if (perkText(id); as d) { <span class="small">{{ d | t }}</span> }
                  </div>
                }
                @if (!m.editable) {
                  <p class="muted small">{{ (m.locked ? 'create.lockedHint' : 'create.originHintAsWritten') | ui }}</p>
                } @else if (rules(); as r) {
                  <p class="muted small">
                    @if (r.enabled) {
                      {{ 'create.rules' | ui: { attributePoints: r.attributePoints, skillPoints: r.skillPoints, attributeShift: r.attributeShift, skillShift: r.skillShift, step: r.step } }}
                    } @else {
                      {{ 'create.rulesDisabled' | ui }}
                    }
                  </p>
                }
              }
              @case ('attributes') {
                <div class="row between">
                  <strong>{{ stepLabel('attributes') }}</strong>
                  @if (m.tunable) { <span class="small" [class.todo]="m.budget.attributePointsLeft > 0">{{ 'create.left' | ui: { n: m.budget.attributePointsLeft } }}</span> }
                </div>
                <div class="stat-list">
                  @for (a of attributes(); track a.id) {
                    <div class="stat-row">
                      <span class="tip-term" [appTip]="{ kind: 'attribute', id: a.id }">@if (universeAsset(a.icon); as i) { <img class="icon" [src]="i" alt="" /> }{{ a.name | t }}</span>
                      <span class="row stepper">
                        @if (m.tunable) {
                          <button type="button" class="btn small" [attr.aria-label]="('create.lower' | ui) + ' ' + (a.name | t)" (click)="moveAttribute(m, a.id, -1)" [disabled]="!canMoveAttribute(m, a.id, -1)">−</button>
                        }
                        <span class="value" [class.changed]="m.budget.attributes[a.id] !== m.budget.baseAttributes[a.id]">{{ m.budget.attributes[a.id] }}</span>
                        @if (m.tunable) {
                          <button type="button" class="btn small" [attr.aria-label]="('create.raise' | ui) + ' ' + (a.name | t)" (click)="moveAttribute(m, a.id, 1)" [disabled]="!canMoveAttribute(m, a.id, 1)">+</button>
                        }
                      </span>
                    </div>
                  }
                </div>
              }
              @case ('skills') {
                <div class="row between">
                  <strong>{{ stepLabel('skills') }}</strong>
                  @if (m.tunable) { <span class="small" [class.todo]="m.budget.skillPointsLeft > 0">{{ 'create.left' | ui: { n: m.budget.skillPointsLeft } }}</span> }
                </div>
                <div class="skill-groups">
                  @for (g of groups(); track g.group.id) {
                    <div class="stat-list">
                      <span class="muted small">{{ g.group.name | t }}</span>
                      @for (s of g.skills; track s.id) {
                        <div class="stat-row">
                          <span class="tip-term" [appTip]="{ kind: 'skill', id: s.id }">@if (universeAsset(s.icon); as i) { <img class="icon" [src]="i" alt="" /> }{{ s.name | t }}</span>
                          <span class="row stepper">
                            @if (m.tunable) {
                              <button type="button" class="btn small" [attr.aria-label]="('create.lower' | ui) + ' ' + (s.name | t)" (click)="moveSkill(m, s.id, -1)" [disabled]="!canMoveSkill(m, s.id, -1)">−</button>
                            }
                            <span class="value" [class.changed]="m.budget.skills[s.id] !== m.budget.baseSkills[s.id]">{{ m.budget.skills[s.id] }}</span>
                            @if (m.tunable) {
                              <button type="button" class="btn small" [attr.aria-label]="('create.raise' | ui) + ' ' + (s.name | t)" (click)="moveSkill(m, s.id, 1)" [disabled]="!canMoveSkill(m, s.id, 1)">+</button>
                            }
                          </span>
                        </div>
                      }
                    </div>
                  }
                </div>
              }
              @case ('kit') {
                <div class="row between">
                  <strong>{{ stepLabel('kit') }}</strong>
                  @if (m.carry.enabled) {
                    <span class="small" [class.error]="m.carry.overloaded">
                      {{ 'carry.load' | ui: { load: m.carry.load, capacity: m.carry.capacity, unit: m.carry.unit ?? '' } }}@if (m.carry.overloaded) { · {{ 'carry.overloaded' | ui }} }
                    </span>
                  }
                </div>
                <div class="kit-cards">
                  <button type="button" class="card selectable" [class.selected]="m.sheet.kit === undefined" [attr.aria-pressed]="m.sheet.kit === undefined" [disabled]="!m.editable" (click)="setKit(m.index, undefined)">
                    <strong>{{ 'create.asWritten' | ui }}</strong>
                    <span class="kit-items">
                      @for (it of kitItems(m.archetype.items); track it.id) {
                        <span class="tip-term" [appTip]="{ kind: 'item', id: it.id }">@if (it.icon) { <img class="icon" [src]="it.icon" alt="" /> }{{ it.name }}@if (it.count > 1) { ×{{ it.count }} }</span>
                      } @empty { <span class="muted small">{{ 'create.nothing' | ui }}</span> }
                    </span>
                    @if (m.carry.enabled) { <span class="muted small">{{ weightLine(m.archetype.items) }}</span> }
                  </button>
                  @for (k of m.editable ? m.archetype.kits : []; track k.id) {
                    <button type="button" class="card selectable" [class.selected]="m.sheet.kit === k.id" [attr.aria-pressed]="m.sheet.kit === k.id" (click)="setKit(m.index, k.id)">
                      <strong>{{ k.name | t }}</strong>
                      @if (k.description) { <span class="small">{{ k.description | t }}</span> }
                      <span class="kit-items">
                        @for (it of kitItems(k.items); track it.id) {
                          <span class="tip-term" [appTip]="{ kind: 'item', id: it.id }">@if (it.icon) { <img class="icon" [src]="it.icon" alt="" /> }{{ it.name }}@if (it.count > 1) { ×{{ it.count }} }</span>
                        } @empty { <span class="muted small">{{ 'create.nothing' | ui }}</span> }
                      </span>
                      @if (m.carry.enabled) { <span class="muted small">{{ weightLine(k.items) }}</span> }
                    </button>
                  }
                </div>
              }
            }
          }
          <div class="row between step-foot">
            <button type="button" class="btn subtle" (click)="moveStep(-1)" [disabled]="!shown() || activeStep() === steps()[0]">← {{ 'create.prevStep' | ui }}</button>
            <button type="button" class="btn subtle" (click)="moveStep(1)" [disabled]="!shown() || activeStep() === steps()[steps().length - 1]">{{ 'create.nextStep' | ui }} →</button>
          </div>
        </section>
      </div>
      <footer class="party-strip create-foot">
        @for (m of members(); track m.index) {
          <button type="button" class="strip-card" [class.selected]="shown()?.index === m.index" [class.flawed]="m.budget.issues.length > 0" [attr.aria-pressed]="shown()?.index === m.index" (click)="who.set(m.index)">
            <app-asset-image class="portrait strip-portrait" [src]="universeAsset(m.archetype.portrait)" alt="" />
            <span class="strip-body">
              <span class="strip-head">
                <strong class="strip-name">{{ m.typedName || (m.archetype.name | t) }}</strong>
                <span class="strip-tags">@if (m.index === 0) { <span class="tag">{{ 'common.main' | ui }}</span> } @if (m.locked && party().mode !== 'fixed') { <span class="tag">{{ 'create.given' | ui }}</span> }</span>
              </span>
              <span class="small" [class.muted]="m.budget.issues.length === 0" [class.error]="m.budget.issues.length > 0">{{ memberLine(m) }}</span>
            </span>
          </button>
        }
        @if (canAdd()) {
          <button type="button" class="strip-card add" [class.selected]="!shown()" [attr.aria-pressed]="!shown()" (click)="who.set(members().length); step.set('origin')">
            <span class="portrait strip-portrait add-mark" aria-hidden="true">+</span>
            <span class="strip-body">
              <strong class="strip-name">{{ 'create.add' | ui }}</strong>
              <span class="muted small">{{ 'create.freeSlots' | ui: { n: party().max - members().length } }}</span>
            </span>
          </button>
        }
        <span class="strip-hint muted small">
          <span><kbd class="key">1</kbd>–<kbd class="key">{{ steps().length }}</kbd> {{ 'create.keysSteps' | ui }}</span>
          @if (slots() > 1) { <span><kbd class="key">←</kbd> <kbd class="key">→</kbd> {{ 'create.keysMembers' | ui }}</span> }
        </span>
        <span class="create-begin">
          @if (session.error(); as e) { <span class="error small">{{ e }}</span> }
          <button class="btn primary" type="button" (click)="begin()" [disabled]="!canStart()">{{ beginLabel() }}</button>
        </span>
      </footer>
    </main>
  `,
})
export class CharacterCreation {
  protected readonly content = inject(ContentService);
  protected readonly session = inject(GameSessionService);
  protected readonly draft = inject(PartyDraftService);
  private readonly language = inject(LanguageService);
  private readonly ui = inject(UiTextService);
  private readonly router = inject(Router);

  /** Who may come and what may change: the campaign's `party` over the start scenario's size. */
  protected readonly party = computed<PartyRules>(() => {
    const u = this.content.universe();
    return u ? partyRules(u, this.content.campaign(), this.content.scenario()) : { min: 1, max: 4, mode: 'custom', locked: [], recommended: [] };
  });
  protected readonly steps = computed<readonly Step[]>(() => (this.party().mode === 'fixed' ? STEPS.filter((s) => s !== 'origin') : STEPS));
  protected readonly step = signal<Step>('origin');
  /** Index of the slot on the stage; one past the last member is the free slot being filled. */
  protected readonly who = signal(0);
  protected readonly archetypes = computed<Archetype[]>(() => this.content.universe()?.archetypes ?? []);
  /** The same painting the title stood on, dimmed behind the stage. */
  protected readonly scene = computed(() => {
    const u = this.content.universe();
    const dir = this.content.universeDir();
    const picked = u && dir ? pickScene(u.id, 'title', scenePool(u.scenes, 'title')) : undefined;
    return picked && dir ? sceneUrl(dir, picked) : undefined;
  });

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
        const locked = isLocked(this.party(), index);
        const editable = !locked && this.party().mode === 'custom';
        return { index, archetype, sheet, budget, carry, locked, editable, tunable: editable && universe.settings.creation.enabled, typedName: this.typedName(sheet) };
      })
      .filter((m): m is MemberView => m !== undefined);
  });
  protected readonly canAdd = computed(() => canAdd(this.party(), this.draft.value()));
  /** Slots Left and Right walk through: the members and, while there is room, the free one. */
  protected readonly slots = computed(() => this.members().length + (this.canAdd() ? 1 : 0));
  /** The member on the stage; none while a free slot is being filled. */
  protected readonly shown = computed(() => this.members()[Math.min(this.who(), this.slots() - 1)]);
  /** The step on the right: a free slot has only its origin to pick; a fixed party has none. */
  protected readonly activeStep = computed<Step>(() => (!this.shown() ? 'origin' : this.steps().includes(this.step()) ? this.step() : 'who'));
  protected readonly canRecommend = computed(() => this.canAdd() && this.party().recommended.some((id) => !this.draft.archetypes().includes(id)));
  protected readonly canStart = computed(() => this.content.ready() && sizeFits(this.party(), this.draft.value()) && this.members().every((m) => m.budget.issues.length === 0));

  constructor() {
    // Landing here without a draft (a reload, a typed URL) goes back to the menu.
    if (!this.draft.active()) void this.router.navigateByUrl('/menu');
  }

  protected stepLabel(step: Step): string {
    if (step === 'origin') return this.ui.t('create.stepOrigin');
    return this.ui.t(step === 'who' ? 'create.stepWho' : step === 'attributes' ? 'create.attributes' : step === 'skills' ? 'party.skills' : 'create.equipment');
  }

  protected moveStep(by: 1 | -1): void {
    const next = this.steps()[this.steps().indexOf(this.activeStep()) + by];
    if (next) this.step.set(next);
  }

  /** Digits jump to a step, left and right turn to the previous and the next member. */
  protected onKey(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || typing(event.target)) return;
    const step = this.steps()[Number(event.key) - 1];
    if (/^[1-9]$/.test(event.key) && step) {
      event.preventDefault();
      if (this.shown()) this.step.set(step);
      return;
    }
    const count = this.slots();
    if ((event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') || count < 2) return;
    event.preventDefault();
    this.who.update((i) => (Math.min(i, count - 1) + (event.key === 'ArrowRight' ? 1 : -1) + count) % count);
  }

  /** What a member's card in the strip says: the first problem, else what is still to spend, else ready. */
  protected memberLine(m: MemberView): string {
    const issue = m.budget.issues[0];
    if (issue) return issue.message;
    if (m.tunable && (m.budget.attributePointsLeft > 0 || m.budget.skillPointsLeft > 0)) {
      return this.ui.t('create.pointsLeft', { a: m.budget.attributePointsLeft, s: m.budget.skillPointsLeft });
    }
    return this.ui.t('create.ready');
  }

  protected beginLabel(): string {
    if (!sizeFits(this.party(), this.draft.value())) return this.ui.t('create.needMembers', { min: this.party().min });
    return this.ui.t(this.canStart() ? 'create.begin' : 'create.fixFirst');
  }

  protected inParty(id: string): boolean {
    return this.draft.archetypes().includes(id);
  }

  /** An archetype cannot be picked into a locked slot, twice, or into a full party. */
  protected originBlocked(id: string): boolean {
    const m = this.shown();
    if (m) return m.locked || (m.archetype.id !== id && this.inParty(id));
    return !this.canAdd() || this.inParty(id);
  }

  /** A card of the origin step: fills the free slot, or puts another archetype into the shown one. */
  protected pickOrigin(id: string): void {
    const m = this.shown();
    if (m?.archetype.id === id) return;
    const at = m ? m.index : this.members().length;
    this.draft.set(m ? replaceMember(this.party(), this.draft.value(), m.index, id) : addMember(this.party(), this.draft.value(), id));
    this.who.set(at);
  }

  protected remove(index: number): void {
    this.draft.set(removeMember(this.party(), this.draft.value(), index));
    this.who.set(Math.max(0, Math.min(index, this.members().length - 1)));
  }

  protected lead(index: number): void {
    this.draft.set(makeLead(this.party(), this.draft.value(), index));
    this.who.set(0);
  }

  protected recommend(): void {
    this.draft.set(fillRecommended(this.party(), this.draft.value()));
    this.who.set(0);
  }

  /** An archetype's three best skills by name. */
  protected topSkills(a: Archetype): string {
    const skills = this.content.universe()?.skills ?? [];
    return Object.entries(a.skills)
      .sort((x, y) => y[1] - x[1])
      .slice(0, 3)
      .map(([id, v]) => {
        const skill = skills.find((s) => s.id === id);
        return `${skill ? resolveText(skill.name, this.language.current(), this.language.fallback()) : id} ${v}`;
      })
      .join(' · ');
  }

  protected untouched(m: MemberView): boolean {
    return Object.keys(m.sheet).length === 0;
  }

  protected kitName(m: MemberView): string {
    const kit = m.archetype.kits.find((k) => k.id === m.sheet.kit);
    return kit ? resolveText(kit.name, this.language.current(), this.language.fallback()) : this.ui.t('create.asWritten');
  }

  protected perkName(id: string): LocalizedText {
    return this.content.universe()?.perks.find((p) => p.id === id)?.name ?? id;
  }

  protected perkText(id: string): LocalizedText | undefined {
    return this.content.universe()?.perks.find((p) => p.id === id)?.description;
  }

  /** A kit as its items with icons and counts. */
  protected kitItems(items: { item: string }[]): { id: string; name: string; icon: string | undefined; count: number }[] {
    const counts = new Map<string, number>();
    for (const i of items) counts.set(i.item, (counts.get(i.item) ?? 0) + 1);
    return [...counts].map(([id, count]) => ({
      id,
      count,
      name: this.itemName(id),
      icon: this.universeAsset(this.content.universe()?.items.find((i) => i.id === id)?.image),
    }));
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
