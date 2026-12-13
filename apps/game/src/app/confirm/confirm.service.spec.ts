import { describe, expect, it } from 'vitest';
import { ConfirmService } from './confirm.service';

describe('ConfirmService', () => {
  it('holds the question until it is answered', async () => {
    const service = new ConfirmService();
    const asked = service.ask({ title: 'confirm.deleteTitle', confirm: 'menu.delete', danger: true });
    expect(service.request()?.title).toBe('confirm.deleteTitle');
    service.answer(true);
    expect(await asked).toBe(true);
    expect(service.request()).toBeUndefined();
  });

  it('answers an open question "no" when another one is asked', async () => {
    const service = new ConfirmService();
    const first = service.ask({ title: 'confirm.deleteTitle', confirm: 'menu.delete' });
    const second = service.ask({ title: 'confirm.loadTitle', confirm: 'menu.load' });
    expect(await first).toBe(false);
    expect(service.request()?.title).toBe('confirm.loadTitle');
    service.answer(false);
    expect(await second).toBe(false);
  });

  it('ignores an answer when nothing is asked', () => {
    const service = new ConfirmService();
    expect(() => service.answer(true)).not.toThrow();
  });
});
