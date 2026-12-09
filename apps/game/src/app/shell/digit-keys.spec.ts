import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DigitKeys } from './digit-keys';

@Component({
  imports: [DigitKeys],
  template: `
    <div appDigitKeys>
      <button class="opt" (click)="taken.push('a')">A</button>
      <button class="opt" disabled (click)="taken.push('b')">B</button>
      <button class="opt" (click)="taken.push('c')">C</button>
      <button (click)="taken.push('exit')">Exit</button>
    </div>
    <input type="text" />
  `,
})
class Host {
  taken: string[] = [];
}

function press(key: string, target: EventTarget = document.body, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
}

describe('DigitKeys', () => {
  function setup() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    return { el: fixture.nativeElement as HTMLElement, taken: fixture.componentInstance.taken };
  }

  it('presses the option with that number, counting only options', () => {
    const { taken } = setup();
    expect(press('1').defaultPrevented).toBe(true);
    press('3');
    expect(taken).toEqual(['a', 'c']);
  });

  it('keeps the number of a disabled option and does nothing for it', () => {
    const { taken } = setup();
    expect(press('2').defaultPrevented).toBe(true);
    expect(taken).toEqual([]);
  });

  it('ignores a digit without an option, a digit typed into a field and a digit with a modifier', () => {
    const { el, taken } = setup();
    expect(press('4').defaultPrevented).toBe(false);
    press('1', el.querySelector('input')!);
    press('1', document.body, { ctrlKey: true });
    expect(taken).toEqual([]);
  });

  it('leaves a key something else already used', () => {
    const { taken } = setup();
    const used = new KeyboardEvent('keydown', { key: '1', bubbles: true, cancelable: true });
    used.preventDefault();
    document.body.dispatchEvent(used);
    expect(taken).toEqual([]);
  });
});
