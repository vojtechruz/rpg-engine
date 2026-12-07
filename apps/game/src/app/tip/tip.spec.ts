import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { Universe } from '@rpg-engine/content-schema';
import { ContentService } from '../content/content.service';
import { resolveTip, type TipTopic } from './tip';
import { TipDirective } from './tip.directive';
import { TIP_ID, TIP_OPEN_MS, TipService } from './tip.service';

const UNIVERSE = {
  id: 'u',
  conditions: [{ id: 'wounded', name: { en: 'Wounded', cs: 'Zraněný' }, description: { en: 'Bleeding.', cs: 'Krvácí.' }, icon: 'images/icons/icon-status-wounded.png' }],
  items: [{ id: 'lamp', name: 'Lamp', image: 'images/items/item-lamp.png' }],
  perks: [],
  skills: [],
  attributes: [],
  enemies: [],
} as unknown as Universe;

describe('resolveTip', () => {
  const ctx = { universe: UNIVERSE, universeDir: 'universes/u', language: 'cs', fallback: 'en' };

  it('resolves an entity topic to its name, kind, description and icon in the current language', () => {
    expect(resolveTip({ kind: 'condition', id: 'wounded' }, ctx)).toEqual({
      title: 'Zraněný',
      kindKey: 'tip.kind.condition',
      body: 'Krvácí.',
      icon: 'content/universes/u/images/icons/icon-status-wounded.png',
    });
  });

  it('uses an item image as its icon and leaves the body out without a description', () => {
    const v = resolveTip({ kind: 'item', id: 'lamp' }, ctx);
    expect(v.icon).toBe('content/universes/u/images/items/item-lamp.png');
    expect(v.body).toBeUndefined();
  });

  it('shows the id of an unknown entity rather than nothing', () => {
    expect(resolveTip({ kind: 'perk', id: 'ghost' }, ctx).title).toBe('ghost');
  });

  it('passes a text topic through', () => {
    expect(resolveTip({ kind: 'text', title: 'Settings' }, ctx)).toEqual({ title: 'Settings', body: undefined, icon: undefined });
  });
});

@Component({
  imports: [TipDirective],
  template: `<span id="term" [appTip]="topic()">Wounded</span><button id="named" [appTip]="topic()" [appTipNamesOnly]="true">x</button>`,
})
class Host {
  readonly topic = signal<TipTopic>({ kind: 'condition', id: 'wounded' });
}

describe('TipService and TipDirective', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({});
    TestBed.inject(ContentService).universe.set(UNIVERSE);
  });
  afterEach(() => vi.useRealTimers());

  it('opens after the delay on hover, describes the trigger, and closes after leaving', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const tips = TestBed.inject(TipService);
    const term: HTMLElement = fixture.nativeElement.querySelector('#term');
    expect(term.tabIndex).toBe(0);
    term.dispatchEvent(new MouseEvent('mouseenter'));
    vi.advanceTimersByTime(TIP_OPEN_MS - 1);
    expect(tips.current()).toBeUndefined();
    vi.advanceTimersByTime(1);
    expect(tips.view()?.title).toBe('Zraněný');
    TestBed.tick();
    expect(term.getAttribute('aria-describedby')).toBe(TIP_ID);
    term.dispatchEvent(new MouseEvent('mouseleave'));
    tips.hold();
    vi.advanceTimersByTime(500);
    expect(tips.current()).toBeDefined();
    tips.leave();
    vi.advanceTimersByTime(500);
    expect(tips.current()).toBeUndefined();
    TestBed.tick();
    expect(term.hasAttribute('aria-describedby')).toBe(false);
  });

  it('closes at once on Escape and does not describe a trigger whose tip only repeats its name', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const tips = TestBed.inject(TipService);
    const named: HTMLElement = fixture.nativeElement.querySelector('#named');
    named.dispatchEvent(new FocusEvent('focusin'));
    vi.advanceTimersByTime(TIP_OPEN_MS);
    TestBed.tick();
    expect(tips.current()?.anchor).toBe(named);
    expect(named.hasAttribute('aria-describedby')).toBe(false);
    named.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(tips.current()).toBeUndefined();
  });
});
