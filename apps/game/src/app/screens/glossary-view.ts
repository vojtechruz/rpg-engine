import { Component, ElementRef, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { type LinkKind, type LocalizedText } from '@rpg-engine/content-schema';
import { map } from 'rxjs';
import { assetUrl } from '../content/assets';
import { ContentService } from '../content/content.service';
import { TextPipe } from '../content/text.pipe';
import { UiPipe } from '../i18n/ui.pipe';
import type { UiKey } from '../i18n/ui-strings';
import { GameSessionService } from '../session/game-session.service';
import { RichText } from '../tip/rich-text';
import { textIn } from '../tip/tip';
import { TipDirective } from '../tip/tip.directive';
import { TipService } from '../tip/tip.service';

/** One entry of the glossary: a topic with what the reader needs to know about it. */
interface Entry {
  kind: LinkKind;
  id: string;
  name: LocalizedText;
  description?: LocalizedText;
  icon?: string;
  /** Short facts from the data (group, base attribute, duration, weight), already in words. */
  meta: { key: UiKey; params?: Record<string, string | number> }[];
  /** A topic the meta line links to (a skill's base attribute). */
  base?: { kind: LinkKind; id: string; name: LocalizedText };
  /** Lower-cased text without diacritics, for the search. */
  haystack: string;
}

interface Section {
  key: UiKey;
  /** Sub-groups (skills by group); one untitled group otherwise. */
  groups: { title?: LocalizedText; description?: LocalizedText; entries: Entry[] }[];
}

/** For the search: lower case, no diacritics, so "panac" finds "páčení". */
export const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * Glossary (design bible 07, tooltips phase 3): every topic a tooltip can explain, for the loaded
 * universe: attributes, skills by group, conditions, perks, items. Clue items and enemies stay
 * out (they would spoil the story). A search filters by name and description; links in the
 * descriptions show their tooltip and jump to their entry; `?topic=skill:spot` opens at an entry.
 */
@Component({
  selector: 'app-glossary-view',
  imports: [TextPipe, UiPipe, RouterLink, RichText, TipDirective],
  template: `
    <main class="glossary-screen">
      <header class="stack">
        <span class="muted eyebrow">{{ 'common.universe' | ui }}: {{ content.universe()?.name | t }}</span>
        <h1 class="wordmark">{{ 'glossary.title' | ui }}</h1>
        <div class="row gap wrap">
          @if (session.running()) {
            <a routerLink="/play" class="btn primary">{{ 'menu.backToGame' | ui }}</a>
          }
          <a routerLink="/menu" class="btn" [class.primary]="!session.running()">{{ 'menu.backToMenu' | ui }}</a>
        </div>
        <label class="field">
          <span>{{ 'glossary.search' | ui }}</span>
          <input type="search" [value]="query()" (input)="query.set($any($event.target).value)" />
        </label>
        <nav class="row gap wrap glossary-nav" [attr.aria-label]="'glossary.sections' | ui">
          @for (s of sections(); track s.key) {
            <a class="btn small subtle" [href]="'#section-' + s.key" (click)="jump($event, 'section-' + s.key)">{{ s.key | ui }}</a>
          }
        </nav>
      </header>
      @if (!content.universe()) {
        <p class="muted">{{ 'glossary.noUniverse' | ui }}</p>
      }
      @for (s of sections(); track s.key) {
        <section class="glossary-section" [id]="'section-' + s.key">
          <h2>{{ s.key | ui }}</h2>
          @for (g of s.groups; track $index) {
            @if (g.title) {
              <h3 class="glossary-group">{{ g.title | t }}</h3>
              @if (g.description) { <p class="muted small">{{ g.description | t }}</p> }
            }
            @for (e of g.entries; track e.id) {
              <article class="glossary-entry" [id]="e.kind + '-' + e.id" [class.highlight]="e.kind + ':' + e.id === highlighted()" tabindex="-1">
                <div class="row gap">
                  @if (e.icon) { <img class="glossary-icon" [src]="e.icon" alt="" /> }
                  <div class="stack">
                    <strong class="glossary-name">{{ e.name | t }}</strong>
                    @if (e.meta.length || e.base) {
                      <span class="muted small">
                        @for (m of e.meta; track $index) { @if ($index) { · } {{ m.key | ui: m.params }} }
                        @if (e.base; as b) {
                          @if (e.meta.length) { · }
                          {{ 'glossary.base' | ui }}
                          <a class="tip-term rich-link" routerLink="/glossary" [queryParams]="{ topic: b.kind + ':' + b.id }" [appTip]="{ kind: b.kind, id: b.id }">{{ b.name | t }}</a>
                        }
                      </span>
                    }
                  </div>
                </div>
                @if (e.description) {
                  <p><app-rich-text [text]="e.description" /></p>
                } @else {
                  <p class="muted small">{{ 'glossary.noDescription' | ui }}</p>
                }
              </article>
            }
          }
        </section>
      } @empty {
        @if (content.universe()) { <p class="muted">{{ 'glossary.noMatch' | ui }}</p> }
      }
    </main>
  `,
})
export class GlossaryView {
  protected readonly content = inject(ContentService);
  protected readonly session = inject(GameSessionService);
  private readonly tips = inject(TipService);
  private readonly host: HTMLElement = inject(ElementRef<HTMLElement>).nativeElement;
  protected readonly query = signal('');
  /** The entry the route asked for (`?topic=kind:id`). */
  protected readonly highlighted = toSignal(inject(ActivatedRoute).queryParamMap.pipe(map((q) => q.get('topic') ?? undefined)));

  private readonly all = computed<Section[]>(() => {
    const u = this.content.universe();
    if (!u) return [];
    const ctx = this.tips.context();
    const dir = this.content.universeDir();
    const words = (...texts: (LocalizedText | undefined)[]) => fold(texts.map((t) => textIn(t, ctx) ?? '').join(' '));
    const entry = (kind: LinkKind, e: { id: string; name: LocalizedText; description?: LocalizedText }, icon?: string, meta: Entry['meta'] = [], base?: Entry['base']): Entry => ({
      kind,
      id: e.id,
      name: e.name,
      description: e.description,
      icon: assetUrl(dir, icon),
      meta,
      base,
      haystack: words(e.name, e.description),
    });
    const unit = u.settings.carry.unit ?? '';
    const groups = u.skillGroups.length > 0 ? [...u.skillGroups].sort((a, b) => a.order - b.order) : [undefined];
    return [
      { key: 'glossary.attributes', groups: [{ entries: u.attributes.map((a) => entry('attribute', a, a.icon)) }] },
      {
        key: 'glossary.skills',
        groups: groups.map((g) => ({
          title: g?.name,
          description: g?.description,
          entries: u.skills
            .filter((s) => g === undefined || s.group === g.id)
            .map((s) => {
              const attr = u.attributes.find((a) => a.id === s.baseAttribute);
              return entry('skill', s, s.icon, [], attr ? { kind: 'attribute', id: attr.id, name: attr.name } : undefined);
            }),
        })),
      },
      {
        key: 'glossary.conditions',
        groups: [{ entries: u.conditions.map((c) => entry('condition', c, c.icon, [{ key: c.kind === 'trauma' ? 'glossary.trauma' : 'glossary.condition' }, { key: `glossary.duration.${c.duration}` as UiKey }])) }],
      },
      { key: 'glossary.perks', groups: [{ entries: u.perks.map((p) => entry('perk', p)) }] },
      {
        key: 'glossary.items',
        groups: [
          {
            entries: u.items
              .filter((i) => i.kind !== 'clue')
              .map((i) => entry('item', i, i.image, [{ key: `glossary.item.${i.kind}` as UiKey }, ...(i.weight ? [{ key: 'glossary.weight' as UiKey, params: { n: i.weight, unit } }] : [])])),
          },
        ],
      },
    ] satisfies Section[];
  });

  /** The sections with the search applied; empty groups and sections drop out. */
  protected readonly sections = computed(() => {
    const q = fold(this.query().trim());
    if (!q) return this.all();
    return this.all()
      .map((s) => ({ ...s, groups: s.groups.map((g) => ({ ...g, entries: g.entries.filter((e) => e.haystack.includes(q)) })).filter((g) => g.entries.length) }))
      .filter((s) => s.groups.length);
  });

  constructor() {
    // Opening at an entry (from a tooltip or a link): scroll it into view and give it focus.
    effect(() => {
      const topic = this.highlighted();
      this.sections();
      if (!topic) return;
      queueMicrotask(() => {
        const el = this.host.querySelector<HTMLElement>(`#${CSS.escape(topic.replace(':', '-'))}`);
        el?.scrollIntoView({ block: 'center' });
        el?.focus({ preventScroll: true });
      });
    });
  }

  protected jump(event: Event, id: string): void {
    event.preventDefault();
    this.host.querySelector(`#${CSS.escape(id)}`)?.scrollIntoView({ block: 'start' });
  }
}
