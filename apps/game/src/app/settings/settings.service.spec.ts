import { TestBed } from '@angular/core/testing';
import { LanguageService } from '../content/language.service';
import { DEFAULT_SETTINGS, SETTINGS_KEY, SettingsService } from './settings.service';

describe('SettingsService', () => {
  beforeEach(() => localStorage.clear());

  it('starts from defaults and persists changes', () => {
    const service = TestBed.inject(SettingsService);
    expect(service.settings()).toEqual(DEFAULT_SETTINGS);
    service.updateNarrator({ audio: false, rate: 1.2 });
    service.setVoice('cs', 'voice-1');
    service.update({ language: 'en' });
    TestBed.tick();
    const stored = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}');
    expect(stored.narrator).toEqual({ audio: false, voices: { cs: 'voice-1' }, rate: 1.2, volume: 1 });
    expect(stored.language).toBe('en');
    expect(TestBed.inject(LanguageService).current()).toBe('en');
  });

  it('ignores garbage and clamps values when reading', () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ version: 1, narrator: { rate: 9, volume: -1, audio: 'yes' }, language: 3 }));
    const service = TestBed.inject(SettingsService);
    expect(service.settings().narrator).toEqual({ audio: true, voices: {}, rate: 1.5, volume: 0 });
    expect(service.settings().language).toBeUndefined();
  });

  it('applies a fixed interface size to the root and drops it again for automatic', () => {
    const service = TestBed.inject(SettingsService);
    service.update({ uiScale: 150 });
    TestBed.tick();
    expect(document.documentElement.style.fontSize).toBe('150%');
    service.update({ uiScale: undefined });
    TestBed.tick();
    expect(document.documentElement.style.fontSize).toBe('');
  });

  it('keeps only an offered interface size when reading', () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ version: 1, narrator: {}, uiScale: 333 }));
    expect(TestBed.inject(SettingsService).settings().uiScale).toBeUndefined();
  });

  it('falls back to defaults on an unknown version or invalid JSON', () => {
    localStorage.setItem(SETTINGS_KEY, '{not json');
    expect(TestBed.inject(SettingsService).settings()).toEqual(DEFAULT_SETTINGS);
  });
});
