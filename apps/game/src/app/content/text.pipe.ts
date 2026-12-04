import { Pipe, PipeTransform, inject } from '@angular/core';
import { resolveText, type LocalizedText } from '@rpg-engine/content-schema';
import { LanguageService } from './language.service';

/** `{{ location.name | t }}`: picks the text in the current language. */
@Pipe({ name: 't', pure: false })
export class TextPipe implements PipeTransform {
  private readonly language = inject(LanguageService);

  transform(value: LocalizedText | undefined | null): string {
    if (value === undefined || value === null) return '';
    return resolveText(value, this.language.current(), this.language.fallback());
  }
}
