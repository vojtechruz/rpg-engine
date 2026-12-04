import { Component, computed, inject } from '@angular/core';
import type { Skill, SkillGroup } from '@rpg-engine/content-schema';
import type { CharacterState } from '@rpg-engine/core';
import { TextPipe } from '../content/text.pipe';
import { GameSessionService } from '../session/game-session.service';

/** Character sheets: resources, conditions, perks, skills by group and inventory. */
@Component({
  selector: 'app-party-view',
  imports: [TextPipe],
  template: `
    <div class="cards party">
      @for (c of session.party(); track c.id) {
        <div class="card" [class.down]="c.down">
          <div class="row between">
            <strong class="title">{{ c.name | t }} @if (c.main) { <span class="tag">main</span> } @if (c.down) { <span class="tag">down</span> }</strong>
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
            <span class="muted small">Inventory</span>
            @for (e of c.inventory; track $index) {
              <div class="row between small">
                <span>{{ session.itemName(e.item) | t }} @if (e.quantity > 1) { ×{{ e.quantity }} } @if (e.equipped) { <span class="muted">· equipped</span> }</span>
                <span class="row">
                  @if (isConsumable(e.item)) {
                    <button type="button" class="btn small" (click)="session.useItem(c.id, e.item)">Use</button>
                  }
                  @if (isEquippable(e.item)) {
                    <button type="button" class="btn small subtle" (click)="session.equip(c.id, e.item, !e.equipped)">{{ e.equipped ? 'Unequip' : 'Equip' }}</button>
                  }
                </span>
              </div>
            }
            @if (c.inventory.length === 0) { <span class="muted small">empty</span> }
          </div>
        </div>
      }
    </div>
  `,
})
export class PartyView {
  protected readonly session = inject(GameSessionService);
  protected readonly resources = computed(() => [...(this.session.universe()?.resources ?? [])].sort((a, b) => a.order - b.order));
  protected readonly groups = computed<{ group: SkillGroup; skills: Skill[] }[]>(() => {
    const u = this.session.universe();
    if (!u) return [];
    const groups: SkillGroup[] = [...u.skillGroups].sort((a, b) => a.order - b.order);
    const known = new Set(groups.map((g) => g.id));
    for (const s of u.skills) {
      if (!known.has(s.group)) {
        known.add(s.group);
        groups.push({ id: s.group, name: s.group, order: 99 });
      }
    }
    return groups.map((group) => ({ group, skills: u.skills.filter((s) => s.group === group.id) })).filter((g) => g.skills.length > 0);
  });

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
