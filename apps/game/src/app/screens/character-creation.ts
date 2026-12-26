import { Component, ElementRef, computed, effect, inject, signal } from '@angular/core';
import { creationKey } from './creation-keys';
import { misfits, randomName } from '../session/party-names';
import { Router } from '@angular/router';
import { EQUIP_SLOTS, itemSlot, resolveText, type Archetype, type Attribute, type EquipSlot, type LocalizedText } from '@rpg-engine/content-schema';
import { CUSTOM_ARCHETYPE, archetypeLook, archetypePortraits, buyableTwice, carryBudget, carryLoad, creationRules, customArchetype, isBuilt, sheetBudget, sheetItems, type CarryState, type CharacterSheet, type SheetBudget, type SheetIssue } from '@rpg-engine/core';
import { AssetImage } from '../content/asset-image';
import { assetUrl } from '../content/assets';
import { ContentService } from '../content/content.service';
import { LanguageService } from '../content/language.service';
import { skillGroups } from '../content/skill-groups';
import { TextPipe } from '../content/text.pipe';
import { UiPipe } from '../i18n/ui.pipe';
import { UiTextService } from '../i18n/ui-text.service';
import { ConfirmService } from '../confirm/confirm.service';
import { GameSessionService } from '../session/game-session.service';
import { AUTOSAVE_ID, SaveService } from '../session/save.service';
import { PartyDraftService } from '../session/party-draft.service';
import { addMember, canAdd, fillRecommended, isLocked, makeLead, partyRules, removeMember, replaceMember, sizeFits, taken, type PartyRules } from '../session/party-rules';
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
  /** A custom character: built from the universe's template, with its own portrait, perks and bought items. */
  custom: boolean;
  /**
   * Built by the custom character's rules: the custom character itself, or an archetype with a
   * background, which is such a sheet filled in. It picks a background and perks and buys its kit.
   */
  built: boolean;
  /** The archetype's or the background's perks and the picked ones. */
  perks: string[];
  /** The campaign put this member here: not removable, not changeable. */
  locked: boolean;
  /** Name and kit may be chosen. */
  editable: boolean;
  /** Attributes and skills may be moved. */
  tunable: boolean;
  /** The name as typed, empty when the archetype's name stands. */
  typedName: string;
}

/** What the showcase can put on its stage: the row or card under the pointer. */
type Focus = 'attribute' | 'skill' | 'item' | 'background' | 'perk';
const FOCUS_STEP: Record<Focus, Step> = { attribute: 'attributes', skill: 'skills', item: 'kit', background: 'background', perk: 'perk' };

/** The steps of one member's creation, in order; digits jump to them. A fixed party has no origin to pick. */
const STEPS = ['origin', 'who', 'background', 'attributes', 'skills', 'perk', 'kit'] as const;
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
            @if (stage(); as st) {
              <div class="stage-scene">
                <app-asset-image class="portrait" [src]="st.image" [alt]="st.name | t" />
                <app-asset-image class="portrait medallion" [src]="portraitOf(m)" alt="" />
              </div>
            } @else {
              <app-asset-image class="portrait" [src]="portraitOf(m)" [alt]="m.archetype.name | t" />
            }
            <div class="row between">
              <strong class="title">{{ m.typedName || (m.archetype.name | t) }} @if (m.index === 0) { <span class="tag">{{ 'common.main' | ui }}</span> } @if (m.locked && party().mode !== 'fixed') { <span class="tag">{{ 'create.given' | ui }}</span> }</strong>
              <span class="muted small">{{ m.archetype.name | t }}</span>
            </div>
            @if (stage(); as st) {
              <div class="stack stage-caption" aria-live="polite">
                <strong>@if (st.icon) { <img class="icon" [src]="st.icon" alt="" /> }{{ st.name | t }} @if (st.kind === 'attribute' || st.kind === 'skill') { <span class="value">{{ st.kind === 'attribute' ? m.budget.attributes[st.id] : m.budget.skills[st.id] }}</span> }</strong>
                @if (st.description) { <span class="small">{{ st.description | t }}</span> }
                @if (st.related) { <span class="muted small">{{ st.related }}</span> }
              </div>
            } @else if (m.archetype.description) { <p class="muted small showcase-text">{{ m.archetype.description | t }}</p> }
            @if (m.perks.length) {
              <div class="row gap wrap">
                @for (id of m.perks; track id) { <span class="tag perk" [appTip]="{ kind: 'perk', id }">{{ perkName(id) | t }}</span> }
              </div>
            }
            <div class="stack showcase-facts">
              @if (m.tunable) {
                <div class="row between small"><span>{{ 'create.attributes' | ui }}</span><span [class.todo]="m.budget.attributePointsLeft > 0">{{ 'create.left' | ui: { n: m.budget.attributePointsLeft } }}</span></div>
                <div class="row between small"><span>{{ 'party.skills' | ui }}</span><span [class.todo]="m.budget.skillPointsLeft > 0">{{ 'create.left' | ui: { n: m.budget.skillPointsLeft } }}</span></div>
              }
              @if (m.built) {
                @if (backgrounds().length) { <div class="row between small"><span>{{ 'create.stepBackground' | ui }}</span><span [class.todo]="!m.budget.background">{{ m.budget.background ? (backgroundName(m.budget.background) | t) : ('create.notPicked' | ui) }}</span></div> }
                <div class="row between small"><span>{{ stepLabel('perk') }}</span><span [class.todo]="m.budget.perkPicksLeft > 0">{{ m.budget.perkPicksLeft > 0 ? ('create.notPicked' | ui) : perkNames(m) }}</span></div>
                <div class="row between small"><span>{{ 'create.money' | ui }}</span><span [class.error]="m.budget.moneyLeft < 0">{{ 'create.moneyLeft' | ui: { left: money(m.budget.moneyLeft), all: money(m.budget.money) } }}</span></div>
              }
              <div class="row between small"><span>{{ 'create.equipment' | ui }}</span><span [class.todo]="kitUnseen(m)">{{ kitUnseen(m) ? ('create.notSeen' | ui) : kitName(m) }}</span></div>
              @if (m.carry.enabled) {
                <div class="row between small"><span>{{ 'create.load' | ui }}</span><span [class.error]="m.carry.overloaded">{{ m.carry.load }} / {{ m.carry.capacity }} {{ m.carry.unit ?? '' }}</span></div>
              }
            </div>
            @if (m.budget.issues.length > 0) {
              <ul class="issues">
                @for (issue of m.budget.issues; track $index) { <li class="error">{{ issueText(issue) }}</li> }
              </ul>
            }
            @if (!m.locked) {
              <div class="row gap wrap showcase-actions">
                @if (m.editable) { <button type="button" class="btn small subtle" [title]="'create.resetHint' | ui" (click)="reset(m)" [disabled]="untouched(m)">{{ 'create.reset' | ui }}</button> }
                @if (m.index > 0 && party().locked.length === 0) { <button type="button" class="btn small subtle" (click)="lead(m.index)">{{ 'create.makeLead' | ui }}</button> }
                <button type="button" class="btn small danger" (click)="remove(m.index)">{{ 'create.remove' | ui }}</button>
              </div>
            }
          </section>
        } @else {
          <section class="panel showcase empty">
            @if (newMemberImage(); as img) {
              <div class="portrait empty-portrait pictured" aria-hidden="true"><img [src]="img" alt="" /></div>
            } @else {
              <div class="portrait empty-portrait" aria-hidden="true">+</div>
            }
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
                  <span class="origin-face">
                    <app-asset-image class="portrait" [src]="universeAsset(a.portrait)" alt="" />
                    @for (look of a.looks; track look.portrait) { <app-asset-image class="other-face" [src]="universeAsset(look.portrait)" alt="" /> }
                  </span>
                  <span class="stack">
                    <strong>{{ a.name | t }} @if (inParty(a.id) && shown()?.archetype?.id !== a.id) { <span class="tag">{{ 'create.inParty' | ui }}</span> }</strong>
                    @if (a.description) { <span class="small">{{ a.description | t }}</span> }
                    <span class="muted small">{{ topSkills(a) }}</span>
                  </span>
                </button>
              }
              @if (customTemplate(); as tpl) {
                <button type="button" class="card selectable origin-card custom" [class.selected]="shown()?.custom" [attr.aria-pressed]="shown()?.custom === true" [disabled]="originBlocked(customId)" (click)="pickOrigin(customId)">
                  @if (universeAsset(tpl.image); as img) {
                    <app-asset-image class="portrait" [src]="img" alt="" />
                  } @else {
                  <span class="portrait custom-mark" aria-hidden="true">
                    <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <circle cx="21" cy="17" r="8" />
                      <path d="M6 43c0-9 6.5-15 15-15 3 0 5.700 0.700 8 2" />
                      <path d="M37 30v12M31 36h12" />
                    </svg>
                  </span>
                  }
                  <span class="stack">
                    <strong>{{ tpl.name | t }}</strong>
                    <span class="small">{{ tpl.description | t }}</span>
                    <span class="muted small">{{ 'create.customPoints' | ui: { a: tpl.attributePoints, s: tpl.skillPoints, money: money(tpl.money) } }}</span>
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
                    <span class="row gap name-field">
                      <input type="text" maxlength="40" [value]="m.typedName" [placeholder]="m.archetype.name | t" (input)="setName(m.index, $event)" />
                      @if (nameLists()) {
                        <button type="button" class="btn icon-btn" [attr.aria-label]="'create.rollName' | ui" [title]="'create.rollName' | ui" (click)="rollName(m)">
                          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="3" /><circle cx="8.500" cy="8.500" r="1.200" fill="currentColor" /><circle cx="15.500" cy="15.500" r="1.200" fill="currentColor" /><circle cx="12" cy="12" r="1.200" fill="currentColor" /><circle cx="15.500" cy="8.500" r="1.200" fill="currentColor" /><circle cx="8.500" cy="15.500" r="1.200" fill="currentColor" /></svg>
                        </button>
                      }
                    </span>
                  </label>
                }
                @if (!m.custom && m.archetype.description) { <p>{{ m.archetype.description | t }}</p> }
                @if (portraitChoices(m); as faces) {
                  <div class="row between"><span>{{ 'create.portrait' | ui }}</span>@if (m.custom && !m.sheet.portrait) { <span class="small todo">{{ 'create.notPicked' | ui }}</span> }</div>
                  <div class="portrait-grid">
                    @for (p of faces; track p) {
                      <button type="button" class="portrait-pick" [class.selected]="worn(m) === p" [attr.aria-pressed]="worn(m) === p" [attr.aria-label]="('create.portrait' | ui) + ' ' + ($index + 1)" [disabled]="portraitTaken(m, p)" (click)="setPortrait(m.index, p)">
                        <app-asset-image class="portrait" [src]="universeAsset(p)" alt="" />
                      </button>
                    }
                  </div>
                }
                @for (id of m.built ? [] : m.perks; track id) {
                  <div class="card">
                    <strong><span class="tag perk">{{ perkName(id) | t }}</span></strong>
                    @if (perkText(id); as d) { <span class="small">{{ d | t }}</span> }
                  </div>
                }
                @if (!m.editable) {
                  <p class="muted small">{{ (m.locked ? 'create.lockedHint' : 'create.originHintAsWritten') | ui }}</p>
                } @else if (m.built) {
                  <p class="muted small">{{ (backgrounds().length ? 'create.builtRules' : 'create.customRules') | ui: { a: template()?.attributePoints ?? 0, s: template()?.skillPoints ?? 0, base: template()?.attributes ?? 0 } }}</p>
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
              @case ('background') {
                <div class="row between">
                  <strong>{{ stepLabel('background') }}</strong>
                  @if (!m.budget.background) { <span class="small todo">{{ 'create.notPicked' | ui }}</span> }
                </div>
                <p class="muted small">{{ 'create.backgroundHint' | ui }}</p>
                <div class="kit-cards">
                  @for (b of backgrounds(); track b.id) {
                    <button type="button" class="card selectable" [class.selected]="m.budget.background === b.id" [attr.aria-pressed]="m.budget.background === b.id" [disabled]="!m.editable" (click)="setBackground(m, b.id)" (mouseenter)="focusOn('background', b.id)" (focusin)="focusOn('background', b.id)">
                      <strong>@if (universeAsset(b.icon); as i) { <img class="icon" [src]="i" alt="" /> }{{ b.name | t }}</strong>
                      @if (b.flavor) { <span class="small">{{ b.flavor | t }}</span> }
                      @if (b.description) { <span class="muted small">{{ b.description | t }}</span> }
                    </button>
                  }
                </div>
              }
              @case ('attributes') {
                <div class="row between">
                  <strong>{{ stepLabel('attributes') }}</strong>
                  @if (m.tunable) { <span class="small" [class.todo]="m.budget.attributePointsLeft > 0">{{ 'create.left' | ui: { n: m.budget.attributePointsLeft } }}</span> }
                </div>
                <div class="stat-list">
                  @for (a of attributes(); track a.id) {
                    <div class="stat-row" [class.focused]="isFocus('attribute', a.id)" [attr.tabindex]="m.tunable ? -1 : 0" (mouseenter)="focusOn('attribute', a.id)" (focusin)="focusOn('attribute', a.id)">
                      <span>@if (universeAsset(a.icon); as i) { <img class="icon" [src]="i" alt="" /> }{{ a.name | t }}</span>
                      <span class="row stepper">
                        @if (m.tunable) {
                          <button type="button" class="btn small" [attr.aria-label]="('create.lower' | ui) + ' ' + (a.name | t)" (click)="moveAttribute(m, a.id, -1)" [disabled]="!canMoveAttribute(m, a.id, -1)">−</button>
                        }
                        <span class="value" [class.raised]="delta(m.budget.attributes[a.id], m.budget.baseAttributes[a.id]) > 0" [class.lowered]="delta(m.budget.attributes[a.id], m.budget.baseAttributes[a.id]) < 0">{{ m.budget.attributes[a.id] }}</span>
                        @if (m.tunable) {
                          <button type="button" class="btn small" [attr.aria-label]="('create.raise' | ui) + ' ' + (a.name | t)" (click)="moveAttribute(m, a.id, 1)" [disabled]="!canMoveAttribute(m, a.id, 1)">+</button>
                        }
                        <span class="delta small" [class.raised]="delta(m.budget.attributes[a.id], m.budget.baseAttributes[a.id]) > 0" [class.lowered]="delta(m.budget.attributes[a.id], m.budget.baseAttributes[a.id]) < 0">{{ deltaText(delta(m.budget.attributes[a.id], m.budget.baseAttributes[a.id])) }}</span>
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
                        <div class="stat-row" [class.focused]="isFocus('skill', s.id)" [attr.tabindex]="m.tunable ? -1 : 0" (mouseenter)="focusOn('skill', s.id)" (focusin)="focusOn('skill', s.id)">
                          <span>@if (universeAsset(s.icon); as i) { <img class="icon" [src]="i" alt="" /> }{{ s.name | t }}</span>
                          <span class="row stepper">
                            @if (m.tunable) {
                              <button type="button" class="btn small" [attr.aria-label]="('create.lower' | ui) + ' ' + (s.name | t)" (click)="moveSkill(m, s.id, -1)" [disabled]="!canMoveSkill(m, s.id, -1)">−</button>
                            }
                            <span class="value" [class.raised]="delta(m.budget.skills[s.id], m.budget.baseSkills[s.id]) > 0" [class.lowered]="delta(m.budget.skills[s.id], m.budget.baseSkills[s.id]) < 0">{{ m.budget.skills[s.id] }}</span>
                            @if (m.tunable) {
                              <button type="button" class="btn small" [attr.aria-label]="('create.raise' | ui) + ' ' + (s.name | t)" (click)="moveSkill(m, s.id, 1)" [disabled]="!canMoveSkill(m, s.id, 1)">+</button>
                            }
                            <span class="delta small" [class.raised]="delta(m.budget.skills[s.id], m.budget.baseSkills[s.id]) > 0" [class.lowered]="delta(m.budget.skills[s.id], m.budget.baseSkills[s.id]) < 0">{{ deltaText(delta(m.budget.skills[s.id], m.budget.baseSkills[s.id])) }}</span>
                          </span>
                        </div>
                      }
                    </div>
                  }
                </div>
              }
              @case ('perk') {
                <div class="row between">
                  <strong>{{ stepLabel('perk') }}</strong>
                  <span class="small" [class.todo]="m.budget.perkPicksLeft > 0">{{ 'create.perkPicks' | ui: { n: perkPicks() } }}</span>
                </div>
                <div class="kit-cards">
                  @for (k of perkChoices(); track k.id) {
                    <button type="button" class="card selectable" [class.selected]="m.budget.picks.includes(k.id)" [attr.aria-pressed]="m.budget.picks.includes(k.id)" [disabled]="!m.editable" (click)="togglePerk(m, k.id)" (mouseenter)="focusOn('perk', k.id)" (focusin)="focusOn('perk', k.id)">
                      <span class="perk-head">
                        @if (universeAsset(k.scene); as i) { <span class="perk-crop"><img [src]="i" alt="" /></span> }
                        <span class="stack">
                          <strong>{{ k.name | t }}</strong>
                          @if (k.description) { <span class="muted small">{{ k.description | t }}</span> }
                        </span>
                      </span>
                      @if (k.flavor) { <span class="small">{{ k.flavor | t }}</span> }
                    </button>
                  }
                </div>
              }
              @case ('kit') {
                @let lo = loadout(m);
                <div class="row between">
                  <strong>{{ stepLabel('kit') }}</strong>
                  <span class="small">
                    @if (m.built) { <span [class.error]="m.budget.moneyLeft < 0">{{ 'create.moneyLeft' | ui: { left: money(m.budget.moneyLeft), all: money(m.budget.money) } }}</span>@if (m.carry.enabled) { · } }
                    @if (m.carry.enabled) { <span [class.error]="m.carry.overloaded">{{ 'carry.load' | ui: { load: m.carry.load, capacity: m.carry.capacity, unit: m.carry.unit ?? '' } }}@if (m.carry.overloaded) { · {{ 'carry.overloaded' | ui }} }</span> }
                  </span>
                </div>
                <div class="loadout">
                  <div class="slot-tiles">
                    @for (s of lo.slots; track s.slot) {
                      @if (s.item; as it) {
                        <div class="ware slot-tile" (mouseenter)="focusOn('item', it.id)">
                          @if (it.icon) { <img class="ware-icon" [src]="it.icon" alt="" /> } @else { <span class="ware-icon"></span> }
                          <span class="ware-body">
                            <strong class="tip-term" [appTip]="{ kind: 'item', id: it.id, scene: false }">{{ it.name }}</strong>
                            <span class="muted small">{{ slotLabel(s.slot) }}</span>
                          </span>
                          @if (shops(m)) { <button type="button" class="tile-x" [attr.aria-label]="('create.sell' | ui) + ' ' + it.name" [title]="'create.sell' | ui" (click)="sell(m, it.id)">×</button> }
                        </div>
                      } @else {
                        <div class="ware slot-tile empty">
                          @if (slotIcon(s.slot); as g) { <img class="ware-icon ghost" [src]="g" alt="" /> } @else { <span class="ware-icon"></span> }
                          <span class="ware-body"><strong>{{ slotLabel(s.slot) }}</strong><span class="muted small">{{ 'slot.empty' | ui }}</span></span>
                        </div>
                      }
                    }
                  </div>
                  @if (lo.pack.length) {
                    <span class="muted small">{{ 'create.pack' | ui }}@if (shops(m) && lo.wearable) { · {{ 'create.wearHint' | ui }} }</span>
                    <div class="item-tiles">
                      @for (p of lo.pack; track p.id) {
                        <button type="button" class="ware item-tile" [class.static]="!shops(m) || !p.slot" [attr.aria-disabled]="!shops(m) || !p.slot" (click)="wear(m, p.id, p.slot)" (mouseenter)="focusOn('item', p.id)" (focusin)="focusOn('item', p.id)">
                          @if (p.icon) { <img class="ware-icon" [src]="p.icon" alt="" /> } @else { <span class="ware-icon"></span> }
                          <span class="ware-body"><strong>{{ p.name }}@if (p.count > 1) { ×{{ p.count }} }</strong>@if (p.slot) { <span class="muted small">{{ slotLabel(p.slot) }}</span> }</span>
                        </button>
                      }
                    </div>
                  }
                </div>
                @for (w of lo.dry; track w) { <p class="small error">{{ 'create.noRounds' | ui: { weapon: w } }}</p> }
                @if (shops(m)) {
                  <p class="muted small">{{ (content.universe()?.settings?.money?.enabled ? 'create.shopHintKept' : 'create.shopHint') | ui }}</p>
                  @for (g of wareGroups(m); track g.key) {
                  <span class="muted small shop-group">{{ g.key | ui }}</span>
                  <div class="shop">
                    @for (w of g.wares; track w.id) {
                      <div class="ware" [class.bought]="w.count > 0" [class.off]="w.count === 0 && w.reason" (mouseenter)="focusOn('item', w.id)" (focusin)="focusOn('item', w.id)">
                        @if (w.icon) { <img class="ware-icon" [src]="w.icon" alt="" /> } @else { <span class="ware-icon"></span> }
                        <span class="ware-body">
                          <strong class="tip-term" [appTip]="{ kind: 'item', id: w.id, scene: false }">{{ w.name }}@if (w.pieces > 1) { ×{{ w.pieces }} }</strong>
                          <span class="muted small">{{ w.weight }}@if (w.reason) { · {{ w.reason }} }</span>
                        </span>
                        <span class="ware-price">{{ money(w.price) }}</span>
                        <span class="row stepper">
                          <button type="button" class="btn small" [attr.aria-label]="('create.sell' | ui) + ' ' + w.name" (click)="sell(m, w.id)" [disabled]="w.count === 0">−</button>
                          <button type="button" class="btn small" [attr.aria-label]="('create.buy' | ui) + ' ' + w.name" (click)="buy(m, w.id)" [disabled]="!!w.reason">+</button>
                        </span>
                      </div>
                    }
                  </div>
                  } @empty { <span class="muted small">{{ 'create.nothing' | ui }}</span> }
                } @else if (!m.built) {
                <div class="kit-cards">
                  <button type="button" class="card selectable" [class.selected]="m.sheet.kit === undefined" [attr.aria-pressed]="m.sheet.kit === undefined" [disabled]="!m.editable" (click)="setKit(m.index, undefined)">
                    <strong>{{ 'create.asWritten' | ui }}</strong>
                    <span class="kit-items">
                      @for (it of kitItems(m.archetype.items); track it.id) {
                        <span class="tip-term" [appTip]="{ kind: 'item', id: it.id, scene: false }" (mouseenter)="focusOn('item', it.id)">@if (it.icon) { <img class="icon" [src]="it.icon" alt="" /> }{{ it.name }}@if (it.count > 1) { ×{{ it.count }} }</span>
                      } @empty { <span class="muted small">{{ 'create.nothing' | ui }}</span> }
                    </span>
                    @if (m.carry.enabled) { <span class="muted small">{{ weightLine(m.archetype.items) }}</span> }
                  </button>
                  @for (k of m.editable ? m.archetype.kits : []; track k.id) {
                    <button type="button" class="card selectable" [class.selected]="m.sheet.kit === k.id" [attr.aria-pressed]="m.sheet.kit === k.id" (click)="setKit(m.index, k.id)">
                      <strong>{{ k.name | t }}</strong>
                      @if (k.description) { <span class="muted small">{{ k.description | t }}</span> }
                      <span class="kit-items">
                        @for (it of kitItems(k.items); track it.id) {
                          <span class="tip-term" [appTip]="{ kind: 'item', id: it.id, scene: false }" (mouseenter)="focusOn('item', it.id)">@if (it.icon) { <img class="icon" [src]="it.icon" alt="" /> }{{ it.name }}@if (it.count > 1) { ×{{ it.count }} }</span>
                        } @empty { <span class="muted small">{{ 'create.nothing' | ui }}</span> }
                      </span>
                      @if (m.carry.enabled) { <span class="muted small">{{ weightLine(k.items) }}</span> }
                    </button>
                  }
                </div>
                }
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
            <app-asset-image class="portrait strip-portrait" [src]="portraitOf(m)" alt="" />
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
          @if (activeStep() === 'attributes' || activeStep() === 'skills') { <span><kbd class="key">↑</kbd> <kbd class="key">↓</kbd> {{ 'create.keysRows' | ui }}@if (shown()?.tunable) { · <kbd class="key">+</kbd> <kbd class="key">−</kbd> }</span> }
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
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly content = inject(ContentService);
  protected readonly session = inject(GameSessionService);
  private readonly saves = inject(SaveService);
  private readonly confirm = inject(ConfirmService);
  protected readonly draft = inject(PartyDraftService);
  private readonly language = inject(LanguageService);
  private readonly ui = inject(UiTextService);
  private readonly router = inject(Router);

  /** Who may come and what may change: the campaign's `party` over the start scenario's size. */
  protected readonly party = computed<PartyRules>(() => {
    const u = this.content.universe();
    return u ? partyRules(u, this.content.campaign(), this.content.scenario()) : { min: 1, max: 4, mode: 'custom', locked: [], recommended: [], custom: false };
  });
  /** The steps of the shown slot: a fixed party has no origin to pick, only a built character has a background and picks perks. */
  protected readonly steps = computed<readonly Step[]>(() => {
    const built = this.shown()?.built ?? false;
    return STEPS.filter((s) => (s !== 'origin' || this.party().mode !== 'fixed') && (s !== 'perk' || built) && (s !== 'background' || (built && this.backgrounds().length > 0)));
  });
  /** The attribute or skill row the player last pointed at or tabbed into. */
  private readonly focus = signal<{ kind: Focus; id: string } | undefined>(undefined);
  /**
   * The showcase as a stage: on the Attributes and Skills steps the focused row's scene takes
   * the portrait's place (the portrait shrinks to a medallion) and its description the
   * archetype's. On the Kit step the item under the pointer shows its scene (the item in use, as
   * in drd-game's shop). A row without a scene, or no row yet, leaves the showcase as it is.
   */
  protected readonly stage = computed(() => {
    const f = this.focus();
    const u = this.content.universe();
    const step = this.activeStep();
    if (!f || !u || step !== FOCUS_STEP[f.kind]) return undefined;
    if (f.kind === 'background' || f.kind === 'perk') {
      // A background or a perk with a picture of its own: its story stands under it.
      const card = f.kind === 'background' ? u.backgrounds.find((b) => b.id === f.id) : u.perks.find((p) => p.id === f.id);
      const image = this.universeAsset(card?.scene);
      if (!card || !image) return undefined;
      return { kind: f.kind, id: f.id, name: card.name, description: card.flavor ?? card.description, icon: 'icon' in card ? this.universeAsset(card.icon) : undefined, image, related: '' };
    }
    if (f.kind === 'item') {
      const item = u.items.find((i) => i.id === f.id);
      const image = this.universeAsset(item?.scene);
      if (!item || !image) return undefined;
      const slot = itemSlot(item);
      return { kind: f.kind, id: f.id, name: item.name, description: item.description, icon: this.universeAsset(item.image), image, related: slot ? this.slotLabel(slot) : '' };
    }
    const entity = f.kind === 'attribute' ? u.attributes.find((a) => a.id === f.id) : u.skills.find((s) => s.id === f.id);
    const image = this.universeAsset(entity?.scene);
    if (!entity || !image) return undefined;
    const lang = (t: Parameters<typeof resolveText>[0]) => resolveText(t, this.language.current(), this.language.fallback());
    const names = f.kind === 'attribute' ? u.skills.filter((s) => s.baseAttribute === f.id).map((s) => lang(s.name)) : [];
    const base = f.kind === 'skill' ? u.attributes.find((a) => a.id === u.skills.find((s) => s.id === f.id)?.baseAttribute) : undefined;
    const related = names.length ? this.ui.t('create.stageSkills', { list: names.join(', ') }) : base ? this.ui.t('create.stageBase', { name: lang(base.name) }) : '';
    return { kind: f.kind, id: f.id, name: entity.name, description: entity.description, icon: this.universeAsset(entity.icon), image, related };
  });
  protected readonly customId = CUSTOM_ARCHETYPE;
  /** The custom character's template, while this party may hold one. */
  protected readonly customTemplate = computed(() => (this.party().custom ? this.content.universe()?.settings.creation.custom : undefined));
  /** The template every built character follows, whether or not this party takes a custom one. */
  protected readonly template = computed(() => this.content.universe()?.settings.creation.custom);
  protected readonly perkPicks = computed(() => {
    const t = this.template();
    return t ? Math.min(t.perkPicks, t.perks.length) : 0;
  });
  /** The backgrounds a built character picks one of, in the template's order. */
  protected readonly backgrounds = computed(() => {
    const u = this.content.universe();
    return (this.template()?.backgrounds ?? []).flatMap((id) => u?.backgrounds.find((b) => b.id === id) ?? []);
  });
  /** The perks a built character picks from. */
  protected readonly perkChoices = computed(() => {
    const u = this.content.universe();
    return (this.template()?.perks ?? []).flatMap((id) => u?.perks.find((p) => p.id === id) ?? []);
  });
  protected readonly step = signal<Step>('origin');
  /** Index of the slot on the stage; one past the last member is the free slot being filled. */
  protected readonly who = signal(0);
  protected readonly archetypes = computed<Archetype[]>(() => this.content.universe()?.archetypes ?? []);
  /** The picture of the New character card (06): the universe's `scenes.newMember`, or nothing and a plus stands in. */
  protected readonly newMemberImage = computed(() => {
    const u = this.content.universe();
    const dir = this.content.universeDir();
    const picture = u?.scenes?.newMember;
    return picture && dir ? sceneUrl(dir, picture) : undefined;
  });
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
        const custom = id === CUSTOM_ARCHETYPE;
        const archetype = custom ? customArchetype(universe) : universe.archetypes.find((a) => a.id === id);
        if (!archetype) return undefined;
        const sheet = sheets[index] ?? {};
        const budget = sheetBudget(universe, archetype, sheet);
        const carry = carryBudget(universe, budget.attributes, sheetItems(archetype, sheet, universe));
        const locked = isLocked(this.party(), index);
        const editable = !locked && this.party().mode === 'custom';
        const built = isBuilt(universe, archetype);
        // The name and description follow the face picked for the archetype (its looks).
        const look = archetypeLook(archetype, sheet.portrait);
        const worn: Archetype = { ...archetype, name: look.name, ...(look.description !== undefined ? { description: look.description } : {}) };
        return { index, archetype: worn, sheet, budget, carry, custom, built, perks: budget.perks, locked, editable, tunable: editable && (built || universe.settings.creation.enabled), typedName: this.typedName(sheet) };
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
  /**
   * Slots whose Kit step has been opened. A custom character arrives with its money unspent and
   * nothing bought, so Begin waits until its shop has been seen; leaving it empty is then a choice.
   */
  private readonly kitSeen = signal<readonly number[]>([]);
  protected readonly kitPending = computed(() => this.members().some((m) => this.kitUnseen(m)));
  /** Points left at Begin are lost, so it waits while any member has a point that still fits somewhere. */
  protected readonly pointsPending = computed(() => this.members().some((m) => this.pointsOpen(m)));
  protected readonly canStart = computed(() => this.content.ready() && sizeFits(this.party(), this.draft.value()) && this.members().every((m) => m.budget.issues.length === 0) && !this.pointsPending() && !this.kitPending());

  constructor() {
    // Landing here without a draft (a reload, a typed URL) goes back to the menu.
    if (!this.draft.active()) void this.router.navigateByUrl('/menu');
    effect(() => {
      const m = this.shown();
      if (m && this.activeStep() === 'kit') this.kitSeen.update((seen) => (seen.includes(m.index) ? seen : [...seen, m.index]));
    });
  }

  /** A member whose numbers may change and who can still raise an attribute or a skill; points no row can take hold nothing up. */
  protected pointsOpen(m: MemberView): boolean {
    if (!m.tunable) return false;
    const u = this.content.universe();
    return this.attributes().some((a) => this.canMoveAttribute(m, a.id, 1)) || (u?.skills ?? []).some((s) => this.canMoveSkill(m, s.id, 1));
  }

  /** A custom character the player may still change, whose Kit step has not been opened yet. */
  protected kitUnseen(m: MemberView): boolean {
    return m.custom && m.editable && !this.kitSeen().includes(m.index);
  }

  protected stepLabel(step: Step): string {
    if (step === 'origin') return this.ui.t('create.stepOrigin');
    if (step === 'perk') return this.ui.t(this.perkPicks() > 1 ? 'create.stepPerks' : 'create.stepPerk');
    if (step === 'background') return this.ui.t('create.stepBackground');
    if (step === 'who' && this.shown()?.custom) return this.ui.t('create.stepLooks');
    return this.ui.t(step === 'who' ? 'create.stepWho' : step === 'attributes' ? 'create.attributes' : step === 'skills' ? 'party.skills' : 'create.equipment');
  }

  protected moveStep(by: 1 | -1): void {
    const next = this.steps()[this.steps().indexOf(this.activeStep()) + by];
    if (next) this.step.set(next);
  }

  /** Digits jump to a step, left and right turn to the previous and the next member. */
  protected onKey(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || typing(event.target)) return;
    const rows = [...this.host.nativeElement.querySelectorAll<HTMLElement>('.create-step .stat-row')];
    const row = rows.findIndex((r) => r.classList.contains('focused') || r.contains(document.activeElement));
    const steps = this.steps();
    const action = creationKey(event.key, { steps: steps.length, slots: this.slots(), slot: this.who(), shown: this.shown() !== undefined, rows: rows.length, row });
    if (!action) return;
    event.preventDefault();
    if (action.kind === 'step') this.step.set(steps[action.index]!);
    else if (action.kind === 'slot') this.who.set(action.index);
    else if (action.kind === 'row') rows[action.index]?.focus();
    else rows[row]?.querySelectorAll<HTMLButtonElement>('button')[action.by > 0 ? 1 : 0]?.click();
  }

  /** What a member's card in the strip says: the first problem, else what is still to spend, else ready. */
  protected memberLine(m: MemberView): string {
    const issue = m.budget.issues[0];
    if (issue) return this.issueText(issue);
    if (m.tunable && (m.budget.attributePointsLeft > 0 || m.budget.skillPointsLeft > 0)) {
      return this.ui.t('create.pointsLeft', { a: m.budget.attributePointsLeft, s: m.budget.skillPointsLeft });
    }
    if (this.kitUnseen(m)) return this.ui.t('create.todoKit');
    return this.ui.t('create.ready');
  }

  protected beginLabel(): string {
    if (!sizeFits(this.party(), this.draft.value())) return this.ui.t('create.needMembers', { min: this.party().min });
    if (this.canStart()) return this.ui.t('create.begin');
    if (this.members().some((m) => m.budget.issues.length > 0)) return this.ui.t('create.fixFirst');
    return this.ui.t(this.pointsPending() ? 'create.pointsFirst' : this.kitPending() ? 'create.kitFirst' : 'create.fixFirst');
  }

  protected inParty(id: string): boolean {
    return taken(this.draft.value(), id);
  }

  protected focusOn(kind: Focus, id: string): void {
    const f = this.focus();
    if (f?.kind !== kind || f.id !== id) this.focus.set({ kind, id });
  }

  protected isFocus(kind: 'attribute' | 'skill', id: string): boolean {
    const f = this.focus();
    return f?.kind === kind && f.id === id;
  }

  /** A problem of a sheet in the player's language where the interface has the words, else the engine's own. */
  protected issueText(issue: SheetIssue): string {
    if (issue.kind === 'portrait' && issue.id === undefined) return this.ui.t('create.todoPortrait');
    if (issue.kind === 'perk' && issue.id === undefined) return this.ui.t('create.todoPerk');
    if (issue.kind === 'background' && issue.id === undefined) return this.ui.t('create.todoBackground');
    if (issue.kind === 'money') return this.ui.t('create.todoMoney');
    return issue.message;
  }

  protected portraitOf(m: MemberView): string | undefined {
    return this.universeAsset(m.sheet.portrait ?? m.archetype.portrait);
  }

  /**
   * The faces the member may pick from: the custom template's portraits, or an archetype's own
   * portrait with its looks when it has any and the campaign did not fix the member.
   */
  protected portraitChoices(m: MemberView): string[] | undefined {
    if (m.custom) return this.customTemplate()?.portraits ?? [];
    const faces = archetypePortraits(m.archetype);
    return !m.locked && faces.length > 1 ? faces : undefined;
  }

  /** The face the member wears now; a custom character has none until one is picked. */
  protected worn(m: MemberView): string | undefined {
    return m.sheet.portrait ?? (m.custom ? undefined : m.archetype.portrait);
  }

  /** A portrait another member of the party wears. */
  protected portraitTaken(m: MemberView, portrait: string): boolean {
    return this.members().some((o) => o.index !== m.index && (o.sheet.portrait ?? o.archetype.portrait) === portrait);
  }

  protected setPortrait(index: number, portrait: string): void {
    this.draft.update(index, (s) => ({ ...s, portrait }));
    // A name drawn for another kind of face follows the new portrait; a typed name stays.
    const names = this.nameLists();
    const name = this.draft.sheets()[index]?.name;
    if (names && typeof name === 'string' && misfits(names, name, portrait)) this.nameFromLists(index, portrait);
  }

  protected perkNames(m: MemberView): string {
    return m.budget.picks.map((id) => resolveText(this.perkName(id), this.language.current(), this.language.fallback())).join(', ');
  }

  protected backgroundName(id: string): LocalizedText {
    return this.content.universe()?.backgrounds.find((b) => b.id === id)?.name ?? id;
  }

  /** Another background: the starting numbers move with it, what was set by hand stays. */
  protected setBackground(m: MemberView, background: string): void {
    this.draft.update(m.index, (s) => ({ ...s, background }));
  }

  /** Whether the member buys its kit in the starting shop: a built character the campaign lets change. */
  protected shops(m: MemberView): boolean {
    return m.built && m.editable;
  }

  /** A perk card: with one pick another card replaces it, with more a picked one is dropped and a new one joins while there is room. */
  protected togglePerk(m: MemberView, id: string): void {
    const picked = m.budget.picks;
    const picks = this.perkPicks();
    const next = picked.includes(id) ? picked.filter((p) => p !== id) : picks <= 1 ? [id] : picked.length < picks ? [...picked, id] : picked;
    this.draft.update(m.index, (s) => ({ ...s, perks: next }));
  }

  /** An amount of money with the universe's sign. */
  protected money(amount: number): string {
    const sign = this.content.universe()?.settings.money.currency ?? '';
    return sign ? `${sign} ${amount}` : String(amount);
  }

  /** The starting shop: every item flagged `buyableAtStart`, cheapest first, with what the member bought and why one more cannot be. */
  protected wares(m: MemberView): { id: string; name: string; icon: string | undefined; price: number; weight: string; count: number; pieces: number; reason: string }[] {
    const u = this.content.universe();
    if (!u) return [];
    const bought = m.budget.purchases;
    return u.items
      .filter((i) => i.buyableAtStart && i.price !== undefined)
      .map((i) => {
        const price = i.price ?? 0;
        const count = bought.filter((b) => b === i.id).length;
        const reason = count > 0 && !buyableTwice(i) ? this.ui.t('create.shopOwned') : price > m.budget.moneyLeft ? this.ui.t('create.shopShort', { n: this.money(price - m.budget.moneyLeft) }) : '';
        // A pack (a box of cartridges) is priced and weighed whole.
        const weight = u.settings.carry.enabled ? `${Math.round(i.weight * i.packOf * 100) / 100} ${u.settings.carry.unit ?? ''}`.trim() : '';
        const pack = i.packOf > 1 ? this.ui.t('shop.packOf', { n: i.packOf }) : '';
        return { id: i.id, name: this.itemName(i.id), icon: this.universeAsset(i.image), price, weight: [pack, weight].filter(Boolean).join(' · '), count, pieces: count * i.packOf, reason };
      })
      .sort((a, b) => a.price - b.price);
  }

  /** The shop in groups: weapons, armour, gear, consumables; an empty group is left out. */
  protected wareGroups(m: MemberView) {
    const u = this.content.universe();
    const kindOf = (id: string) => u?.items.find((i) => i.id === id)?.kind;
    const groups = [
      { key: 'shop.weapons' as const, kinds: ['weapon', 'ammo'] },
      { key: 'shop.armor' as const, kinds: ['armor'] },
      { key: 'shop.gear' as const, kinds: ['tool', 'misc', 'clue'] },
      { key: 'shop.consumables' as const, kinds: ['consumable'] },
    ];
    const wares = this.wares(m);
    return groups.map((g) => ({ key: g.key, wares: wares.filter((w) => g.kinds.includes(kindOf(w.id) ?? 'misc')) })).filter((g) => g.wares.length > 0);
  }

  /**
   * What the member starts with, as drd-game's inventory: one tile per slot (worn or empty) and
   * the pack. Worn is the first item of each slot, so wearing another moves it to the front.
   */
  protected loadout(m: MemberView) {
    const u = this.content.universe();
    const items = u ? sheetItems(m.archetype, m.sheet, u) : [];
    const find = (id: string) => u?.items.find((i) => i.id === id);
    const tile = (id: string) => ({ id, name: this.itemName(id), icon: this.universeAsset(find(id)?.image) });
    const worn = new Map<EquipSlot, string>();
    const pack = new Map<string, number>();
    for (const i of items) {
      const item = find(i.item);
      const slot = item ? itemSlot(item) : undefined;
      if (i.equipped && slot && !worn.has(slot)) worn.set(slot, i.item);
      else pack.set(i.item, (pack.get(i.item) ?? 0) + (i.quantity ?? 1));
    }
    const packTiles = [...pack].map(([id, count]) => {
      const item = find(id);
      return { ...tile(id), count, slot: item ? itemSlot(item) : undefined };
    });
    return {
      slots: EQUIP_SLOTS.map((slot) => {
        const id = worn.get(slot);
        return { slot, item: id === undefined ? undefined : tile(id) };
      }),
      pack: packTiles,
      wearable: packTiles.some((p) => p.slot !== undefined),
      // weapons that would start the game with nothing to fire (drd-game warns at creation too)
      dry: [...new Set(items.map((i) => i.item))]
        .filter((id) => {
          const type = find(id)?.weapon?.ammo;
          return type !== undefined && !items.some((i) => find(i.item)?.ammo?.type === type);
        })
        .map((id) => this.itemName(id)),
    };
  }

  /** Wears a bought item from the pack: it moves before the others, and what held its slot goes to the pack. */
  protected wear(m: MemberView, id: string, slot: EquipSlot | undefined): void {
    if (!this.shops(m) || !slot) return;
    this.draft.update(m.index, (s) => {
      const items = [...(s.items ?? m.budget.purchases)];
      const at = items.indexOf(id);
      if (at < 0) return s;
      items.splice(at, 1);
      return { ...s, items: [id, ...items] };
    });
  }

  /** The universe's ghost icon of an empty slot (04 family `slot`), if it has one. */
  protected slotIcon(slot: EquipSlot): string | undefined {
    return this.universeAsset(this.content.universe()?.slotIcons?.[slot]);
  }

  protected slotLabel(slot: EquipSlot): string {
    return this.ui.t(`slot.${slot}` as const);
  }

  protected buy(m: MemberView, id: string): void {
    this.draft.update(m.index, (s) => ({ ...s, items: [...(s.items ?? m.budget.purchases), id] }));
  }

  /** Returns one piece of a bought item for its full price. */
  protected sell(m: MemberView, id: string): void {
    this.draft.update(m.index, (s) => {
      const items = [...(s.items ?? m.budget.purchases)];
      const at = items.lastIndexOf(id);
      if (at >= 0) items.splice(at, 1);
      return { ...s, items };
    });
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
    const before = this.draft.value();
    const after = m ? replaceMember(this.party(), before, m.index, id) : addMember(this.party(), before, id);
    this.draft.set(after);
    // Whoever stands in the slot now has a Kit step nobody has opened.
    if (after !== before) this.kitSeen.update((seen) => seen.filter((i) => i !== at));
    this.who.set(at);
    // A custom character has no name of its own to fall back on: it starts with one from the lists.
    if (id === CUSTOM_ARCHETYPE && this.draft.archetypes()[at] === id && this.draft.sheets()[at]?.name === undefined) this.nameFromLists(at, undefined);
  }

  /** The universe's name lists, when it has any first names. */
  protected readonly nameLists = computed(() => {
    const names = this.content.universe()?.settings.creation.names;
    return names && Object.keys(names.given).length ? names : undefined;
  });

  /** The dice beside the name: another name from the lists that fits the member's portrait. */
  protected rollName(m: MemberView): void {
    this.nameFromLists(m.index, m.sheet.portrait ?? (m.custom ? undefined : m.archetype.portrait));
  }

  private nameFromLists(index: number, portrait: string | undefined): void {
    const names = this.nameLists();
    if (!names) return;
    const taken = this.draft.sheets().map((s) => (typeof s.name === 'string' ? s.name : '')).filter((n) => n !== '');
    const name = randomName(names, portrait, taken);
    if (name !== undefined) this.draft.update(index, (s) => ({ ...s, name }));
  }

  protected remove(index: number): void {
    const before = this.draft.value();
    const after = removeMember(this.party(), before, index);
    this.draft.set(after);
    if (after !== before) this.kitSeen.update((seen) => seen.filter((i) => i !== index).map((i) => (i > index ? i - 1 : i)));
    this.who.set(Math.max(0, Math.min(index, this.members().length - 1)));
  }

  protected lead(index: number): void {
    const before = this.draft.value();
    const after = makeLead(this.party(), before, index);
    this.draft.set(after);
    if (after !== before) this.kitSeen.update((seen) => seen.map((i) => (i === index ? 0 : i < index ? i + 1 : i)));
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
    if (m.built) return this.ui.t('create.itemsCount', { n: m.budget.purchases.length });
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
  protected kitItems(items: { item: string; quantity?: number }[]): { id: string; name: string; icon: string | undefined; count: number }[] {
    const counts = new Map<string, number>();
    for (const i of items) counts.set(i.item, (counts.get(i.item) ?? 0) + (i.quantity ?? 1));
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
    const r = this.rulesOf(m);
    if (!r?.enabled) return false;
    const next = (m.budget.attributes[id] ?? 0) + direction * r.step;
    const base = m.budget.baseAttributes[id] ?? 0;
    if (next < r.attributeRange.min || next > r.attributeRange.max || Math.abs(next - base) > r.attributeShift) return false;
    return direction < 0 || m.budget.attributePointsLeft >= r.step;
  }

  protected moveAttribute(m: MemberView, id: string, direction: 1 | -1): void {
    const r = this.rulesOf(m);
    if (!r || !this.canMoveAttribute(m, id, direction)) return;
    const next = (m.budget.attributes[id] ?? 0) + direction * r.step;
    this.draft.update(m.index, (s) => ({ ...s, attributes: { ...s.attributes, [id]: next } }));
  }

  protected canMoveSkill(m: MemberView, id: string, direction: 1 | -1): boolean {
    const r = this.rulesOf(m);
    if (!r?.enabled) return false;
    const next = (m.budget.skills[id] ?? 0) + direction * r.step;
    const base = m.budget.baseSkills[id] ?? 0;
    if (next < r.skillRange.min || next > r.skillRange.max || Math.abs(next - base) > r.skillShift) return false;
    return direction < 0 || m.budget.skillPointsLeft >= r.step;
  }

  protected moveSkill(m: MemberView, id: string, direction: 1 | -1): void {
    const r = this.rulesOf(m);
    if (!r || !this.canMoveSkill(m, id, direction)) return;
    const next = (m.budget.skills[id] ?? 0) + direction * r.step;
    this.draft.update(m.index, (s) => ({ ...s, skills: { ...s.skills, [id]: next } }));
  }

  /** The rules the member's numbers move by: a built character's are the template's. */
  private rulesOf(m: MemberView) {
    const u = this.content.universe();
    return u ? creationRules(u, m.archetype) : undefined;
  }

  /** Throws away what the player changed on a member, after asking: the points are gone with it. */
  protected async reset(m: MemberView): Promise<void> {
    if (await this.confirm.ask({ title: 'confirm.resetTitle', text: 'confirm.resetText', confirm: 'confirm.reset', danger: true })) this.draft.reset(m.index);
  }

  /** How far a value stands from what the archetype gives. */
  protected delta(now: number | undefined, base: number | undefined): number {
    return (now ?? 0) - (base ?? 0);
  }

  /** The change as text beside the value ("+5", "−10"), so the colour is not the only sign. */
  protected deltaText(d: number): string {
    return d === 0 ? '' : d > 0 ? `+${d}` : `−${-d}`;
  }

  protected async begin(): Promise<void> {
    if (this.saves.get(AUTOSAVE_ID) && !(await this.confirm.ask({ title: 'confirm.newGameTitle', text: 'confirm.newGameText', confirm: 'confirm.newGame' }))) return;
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
