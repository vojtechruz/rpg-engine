import { TestBed } from '@angular/core/testing';
import { LanguageService } from '../content/language.service';
import { SettingsService } from '../settings/settings.service';
import { CS, EN, type UiKey } from './ui-strings';
import { UiTextService } from './ui-text.service';

// The interface dictionaries: English is the key set, every other language has
// to cover it with the same placeholders, and the service picks the language
// from the settings or follows the content language.
describe('UiTextService', () => {
  const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

  it('Czech keeps every placeholder of the English line', () => {
    for (const key of Object.keys(EN) as UiKey[]) {
      expect(placeholders(CS[key]), key).toEqual(placeholders(EN[key]));
      expect(CS[key].trim(), key).not.toBe('');
    }
  });

  it('follows the content language unless the interface language is set', () => {
    const ui = TestBed.inject(UiTextService);
    const settings = TestBed.inject(SettingsService);
    const content = TestBed.inject(LanguageService);
    content.current.set('cs');
    expect(ui.language()).toBe('cs');
    expect(ui.t('menu.partyOf', { n: 2 })).toBe(CS['menu.partyOf'].replace('{n}', '2'));
    settings.update({ uiLanguage: 'en' });
    expect(ui.language()).toBe('en');
    expect(ui.t('menu.partyOf', { n: 2 })).toBe('party of 2');
    settings.update({ uiLanguage: undefined });
    content.current.set('de'); // a content language the interface does not speak
    expect(ui.language()).toBe('en');
  });

  it('leaves an unknown placeholder in place', () => {
    const ui = TestBed.inject(UiTextService);
    expect(ui.t('common.min', {})).toBe('{n} min');
  });
});
