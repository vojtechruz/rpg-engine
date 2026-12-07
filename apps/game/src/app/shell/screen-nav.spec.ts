import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { ScreenNav } from './screen-nav';

@Component({
  imports: [ScreenNav],
  template: `<app-screen-nav backLabel="title.changeWorld" backTo="/" /><input type="text" />`,
})
class Host {}

function escape(target: EventTarget): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
}

describe('ScreenNav', () => {
  function setup() {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    return { el: fixture.nativeElement as HTMLElement, navigate };
  }

  it('shows the arrow named after its destination and goes there on Escape', () => {
    const { el, navigate } = setup();
    expect(el.querySelector('.screen-back')?.getAttribute('aria-label')).toBeTruthy();
    expect(escape(document.body).defaultPrevented).toBe(true);
    expect(navigate).toHaveBeenCalledWith('/');
  });

  it('leaves Escape alone when something used it first or focus is in a text field', () => {
    const { el, navigate } = setup();
    const used = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    used.preventDefault();
    document.body.dispatchEvent(used);
    escape(el.querySelector('input')!);
    expect(navigate).not.toHaveBeenCalled();
  });
});
