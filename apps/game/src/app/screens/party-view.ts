import { Component, computed, inject } from '@angular/core';
import type { CharacterState } from '@rpg-engine/core';
import { skillGroups } from '../content/skill-groups';
import { TextPipe } from '../content/text.pipe';
import { UiPipe } from '../i18n/ui.pipe';
import { GameSessionService } from '../session/game-session.service';

/** Character sheets: resources, conditions, perks, skills by group and inventory. */
@Component({
  selector: 'app-party-view',
  imports: [TextPipe, UiPipe],
  template: `
    <div class="cards party">
      @for (c of session.party(); track c.id) {
        <div class="card" [class.down]="c.down">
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
              <div class="bar"><div class="fill" [style.width.%]="((c.resources[r.id]?.current ?? 0) / (c.resources[r.id]?.max || 1)) * 100"></div></div>
            }
          </div>
          @if (c.conditions.length || c.perks.length) {
            <div class="row gap wrap">
              @for (id of c.conditions; track id) { <span class="tag">{{ conditionName(id) | t }}</span> }
              @for (id of c.perks; track id) { <span class="tag perk">{{ perkName(id) | t }}</span> }
            </div>
          }
          <div class="skills">
            @for (g of groups(); track g.group.id) {
              <div class="stack">
                <span class="muted small">{{ g.group.name | t }}</span>
                @for (s of g.skills; track s.id) {
                  <div class="row between small">
                    <span>{{ s.name | t }}</span>
                    <span>{{ c.skills[s.id] ?? 0 }}</span>
                  </div>
                }
              </div>
            }
          </div>
          <div class="stack">
            <span class="muted small">{{ 'party.inventory' | ui }}</span>
            @for (e of c.inventory; track $index) {
              <div class="row between small">
                <span>{{ session.itemName(e.item) | t }} @if (e.quantity > 1) { ×{{ e.quantity }} } @if (e.equipped) { <span class="muted">· {{ 'party.equipped' | ui }}</span> }</span>
                <span class="row">
                  @if (isConsumable(e.item)) {
                    <button type="button" class="btn small" (click)="session.useItem(c.id, e.item)">{{ 'party.use' | ui }}</button>
                  }
                  @if (isEquippable(e.item)) {
                    <button type="button" class="btn small subtle" (click)="session.equip(c.id, e.item, !e.equipped)">{{ (e.equipped ? 'party.unequip' : 'party.equip') | ui }}</button>
                  }
                </span>
              </div>
            }
            @if (c.inventory.length === 0) { <span class="muted small">{{ 'party.empty' | ui }}</span> }
          </div>
        </div>
      }
    </div>
  `,
})
export class PartyView {
  protected readonly session = inject(GameSessionService);
  protected readonly resources = computed(() => [...(this.session.universe()?.resources ?? [])].sort((a, b) => a.order - b.order));
  protected readonly groups = computed(() => skillGroups(this.session.universe()));

  protected archetypeName(c: CharacterState) {
    return c.archetype !== undefined ? (this.session.ctx()?.archetypes.get(c.archetype)?.name ?? c.archetype) : '';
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
