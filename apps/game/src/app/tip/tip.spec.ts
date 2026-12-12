import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { Universe } from '@rpg-engine/content-schema';
import { ContentService } from '../content/content.service';
import { resolveTip, type TipTopic } from './tip';
import { TipDirective } from './tip.directive';
import { TipHost } from './tip-host';
import { TIP_CLOSE_MS, TIP_ID, TIP_LOCK_GRACE_MS, TIP_LOCK_MS, TIP_OPEN_MS, TipService } from './tip.service';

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
      parts: [{ text: 'Krvácí.' }],
      icon: 'content/universes/u/images/icons/icon-status-wounded.png',
    });
  });

  it('carries the scene of a skill or an attribute that has one', () => {
    const u = { ...UNIVERSE, skills: [{ id: 'spot', name: 'Spot', scene: 'images/skills/scene-skill-spot.webp' }, { id: 'dodge', name: 'Dodge' }] } as unknown as Universe;
    expect(resolveTip({ kind: 'skill', id: 'spot' }, { ...ctx, universe: u }).scene).toBe('content/universes/u/images/skills/scene-skill-spot.webp');
    expect(resolveTip({ kind: 'skill', id: 'dodge' }, { ...ctx, universe: u }).scene).toBeUndefined();
    expect(resolveTip({ kind: 'skill', id: 'spot', scene: false }, { ...ctx, universe: u }).scene).toBeUndefined();
    expect(resolveTip({ kind: 'condition', id: 'wounded' }, ctx).scene).toBeUndefined();
  });

  it('uses an item image as its icon and leaves the body out without a description', () => {
    const v = resolveTip({ kind: 'item', id: 'lamp' }, ctx);
    expect(v.icon).toBe('content/universes/u/images/items/item-lamp.png');
    expect(v.parts).toEqual([]);
  });

  it('turns links in a description into topics labelled with the linked name or the written label', () => {
    const u = {
      ...UNIVERSE,
      skills: [{ id: 'spot', name: { cs: 'Postřeh', en: 'Spot' } }],
      perks: [{ id: 'keen', name: 'Keen', description: { cs: '{skill:spot} +5, jinak {condition:wounded|zraněn}.' } }],
    } as unknown as Universe;
    expect(resolveTip({ kind: 'perk', id: 'keen' }, { ...ctx, universe: u }).parts).toEqual([
      { topic: { kind: 'skill', id: 'spot' }, label: 'Postřeh' },
      { text: ' +5, jinak ' },
      { topic: { kind: 'condition', id: 'wounded' }, label: 'zraněn' },
      { text: '.' },
    ]);
  });

  it('shows the id of an unknown entity rather than nothing', () => {
    expect(resolveTip({ kind: 'perk', id: 'ghost' }, ctx).title).toBe('ghost');
  });

  it('passes a text topic through', () => {
    expect(resolveTip({ kind: 'text', title: 'Settings' }, ctx)).toEqual({ title: 'Settings', parts: [], icon: undefined });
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
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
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
    tips.hold(0);
    vi.advanceTimersByTime(500);
    expect(tips.current()).toBeDefined();
    tips.leave(0);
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

  it('pins a term on click, keeps it on leaving, stacks a linked topic and closes from a level', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const tips = TestBed.inject(TipService);
    const term: HTMLElement = fixture.nativeElement.querySelector('#term');
    term.click();
    expect(tips.current()?.pinned).toBe(true);
    term.dispatchEvent(new MouseEvent('mouseleave'));
    vi.advanceTimersByTime(500);
    expect(tips.stack().length).toBe(1);
    const link = document.createElement('button');
    tips.request(link, { kind: 'item', id: 'lamp' }, 1);
    vi.advanceTimersByTime(TIP_OPEN_MS);
    expect(tips.views()[1]?.title).toBe('Lamp');
    tips.release(link);
    vi.advanceTimersByTime(500);
    expect(tips.stack().length).toBe(1);
    tips.pin(link, { kind: 'item', id: 'lamp' }, 1);
    tips.request(document.createElement('span'), { kind: 'condition', id: 'wounded' }, 3);
    expect(tips.stack().length).toBe(2);
    expect(tips.closeTop()).toBe(link);
    term.click();
    expect(tips.stack()).toEqual([]);
  });

  it('does not replace a pinned tooltip when the pointer passes over another trigger', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const tips = TestBed.inject(TipService);
    const term: HTMLElement = fixture.nativeElement.querySelector('#term');
    const named: HTMLElement = fixture.nativeElement.querySelector('#named');
    term.click();
    named.dispatchEvent(new MouseEvent('mouseenter'));
    vi.advanceTimersByTime(TIP_OPEN_MS);
    expect(tips.current()?.anchor).toBe(term);
  });

  it('locks a tooltip rested on: other triggers do not replace it, and it still closes on leaving, after a longer grace', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const tips = TestBed.inject(TipService);
    const term: HTMLElement = fixture.nativeElement.querySelector('#term');
    const named: HTMLElement = fixture.nativeElement.querySelector('#named');
    term.dispatchEvent(new MouseEvent('mouseenter'));
    vi.advanceTimersByTime(TIP_OPEN_MS);
    expect(tips.current()?.locked).toBe(false);
    vi.advanceTimersByTime(TIP_LOCK_MS);
    expect(tips.current()?.locked).toBe(true);
    expect(tips.current()?.pinned).toBe(false);
    named.dispatchEvent(new MouseEvent('mouseenter'));
    expect(tips.current()?.anchor).toBe(term);
    term.dispatchEvent(new MouseEvent('mouseleave'));
    vi.advanceTimersByTime(TIP_CLOSE_MS + 1);
    expect(tips.current()).toBeDefined();
    vi.advanceTimersByTime(TIP_LOCK_GRACE_MS);
    expect(tips.current()).toBeUndefined();
  });

  it('pins from the pin in the tooltip, which then turns into the close button', () => {
    const host = TestBed.createComponent(TipHost);
    const tips = TestBed.inject(TipService);
    const anchor = document.body.appendChild(document.createElement('span'));
    tips.request(anchor, { kind: 'condition', id: 'wounded' });
    vi.advanceTimersByTime(TIP_OPEN_MS);
    host.detectChanges();
    const el = host.nativeElement as HTMLElement;
    const pin = el.querySelector('.tip-pin') as HTMLButtonElement;
    expect(pin).not.toBeNull();
    pin.click();
    host.detectChanges();
    expect(tips.current()?.pinned).toBe(true);
    expect(el.querySelector('.tip-pin')).toBeNull();
    expect(el.querySelector('.tip-close')).not.toBeNull();
    anchor.remove();
  });

  it('gives a plain hint no pin: it does not lock on rest and a click does not pin it, unless its text has a link', () => {
    const host = TestBed.createComponent(TipHost);
    const tips = TestBed.inject(TipService);
    const anchor = document.body.appendChild(document.createElement('span'));
    const hint: TipTopic = { kind: 'text', title: 'Settings', body: 'Opens the settings.' };
    expect(tips.canPin(hint)).toBe(false);
    expect(tips.canPin({ kind: 'condition', id: 'wounded' })).toBe(true);
    tips.request(anchor, hint);
    vi.advanceTimersByTime(TIP_OPEN_MS);
    host.detectChanges();
    const el = host.nativeElement as HTMLElement;
    expect(el.querySelector('.tip-pin')).toBeNull();
    vi.advanceTimersByTime(TIP_LOCK_MS);
    expect(tips.current()?.locked).toBe(false);
    (el.querySelector('.tip') as HTMLElement).click();
    expect(tips.current()?.pinned).toBe(false);
    tips.pin(anchor, hint);
    expect(tips.current()?.pinned).toBe(false);
    tips.release(anchor);
    vi.advanceTimersByTime(TIP_CLOSE_MS + 1);
    expect(tips.current()).toBeUndefined();
    anchor.remove();
  });
});
