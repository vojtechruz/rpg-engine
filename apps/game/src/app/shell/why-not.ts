import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { LocalizedText } from '@rpg-engine/content-schema';
import type { Shortfall } from '@rpg-engine/core';
import { ContentService } from '../content/content.service';
import { TextPipe } from '../content/text.pipe';
import { UiPipe } from '../i18n/ui.pipe';
import { GameSessionService } from '../session/game-session.service';

/** What the reason line needs from a shortfall: the entity's name, and money written with its sign. */
export interface ShortfallLine {
  kind: Shortfall['kind'];
  name?: LocalizedText | undefined;
  need?: string | undefined;
  have?: string | undefined;
}

/** Pure part of the reason line: finds the name of what is missing among the universe's entities. */
export function shortfallLine(
  s: Shortfall,
  names: { items: readonly { id: string; name: LocalizedText }[]; skills: readonly { id: string; name: LocalizedText }[]; attributes: readonly { id: string; name: LocalizedText }[]; resources: readonly { id: string; name: LocalizedText }[] },
  money: (amount: number) => string,
): ShortfallLine {
  if (s.kind === 'money') return { kind: 'money', need: money(s.need), have: money(s.have) };
  if (s.kind === 'item') return { kind: 'item', name: names.items.find((i) => i.id === s.item)?.name ?? s.item };
  const pool = s.kind === 'skill' ? names.skills : s.kind === 'attribute' ? names.attributes : names.resources;
  return { kind: s.kind, name: pool.find((e) => e.id === s.id)?.name ?? s.id, need: String(s.need), have: String(s.have) };
}

/**
 * The reason under a choice the player cannot take (design bible 06, "A choice that is closed"):
 * the author's own words when the content has them, else what the party is short of (money, an
 * item, a skill, attribute or resource), else one general line. A greyed button never stands
 * without a reason.
 */
@Component({
  selector: 'app-why-not',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextPipe, UiPipe],
  host: { class: 'why-not small' },
  template: `
    @if (text(); as authored) {
      {{ authored | t }}
    } @else if (line(); as l) {
      @switch (l.kind) {
        @case ('money') { {{ 'why.money' | ui: { need: l.need ?? '', have: l.have ?? '' } }} }
        @case ('item') { {{ 'why.item' | ui: { name: l.name | t } }} }
        @default { {{ 'why.stat' | ui: { name: l.name | t, need: l.need ?? '', have: l.have ?? '' } }} }
      }
    } @else {
      {{ 'why.notNow' | ui }}
    }
  `,
})
export class WhyNot {
  readonly text = input<LocalizedText | undefined>();
  readonly shortfall = input<Shortfall | undefined>();

  private readonly content = inject(ContentService);
  private readonly session = inject(GameSessionService);

  protected readonly line = computed(() => {
    const s = this.shortfall();
    const u = this.session.universe() ?? this.content.universe();
    return s && u ? shortfallLine(s, u, (n) => this.session.moneyText(n)) : undefined;
  });
}
