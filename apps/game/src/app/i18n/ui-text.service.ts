import { Injectable, computed, inject } from '@angular/core';
import { LanguageService } from '../content/language.service';
import { SettingsService } from '../settings/settings.service';
import { EN, UI_LANGUAGES, type UiKey } from './ui-strings';

export type UiParams = Record<string, string | number | undefined>;

/**
 * Interface strings in the interface language: the one the settings name, else
 * the content language when the interface speaks it, else English.
 */
@Injectable({ providedIn: 'root' })
export class UiTextService {
  private readonly settings = inject(SettingsService);
  private readonly content = inject(LanguageService);

  readonly language = computed(() => {
    const wanted = this.settings.settings().uiLanguage ?? this.content.current();
    return wanted in UI_LANGUAGES ? wanted : 'en';
  });

  /** Languages the interface can be shown in. */
  readonly available: readonly string[] = Object.keys(UI_LANGUAGES);

  t(key: UiKey, params?: UiParams): string {
    const table = UI_LANGUAGES[this.language()] ?? EN;
    const text = table[key] ?? EN[key] ?? key;
    if (!params) return text;
    return text.replace(/\{(\w+)\}/g, (match, name: string) => {
      const value = params[name];
      return value === undefined ? match : String(value);
    });
  }
}
