import { Pipe, PipeTransform, inject } from '@angular/core';
import { plainLinks, resolveText, type LocalizedText } from '@rpg-engine/content-schema';
import { entityOf } from '../tip/tip';
import { ContentService } from './content.service';
import { LanguageService } from './language.service';

/**
 * `{{ location.name | t }}`: picks the text in the current language. Links to topics
 * (`{skill:spot}`, design bible 07) become the linked entity's name or the written label, so
 * plain places never show the markup; the tooltip renders them as links.
 */
@Pipe({ name: 't', pure: false })
export class TextPipe implements PipeTransform {
  private readonly language = inject(LanguageService);
  private readonly content = inject(ContentService);

  transform(value: LocalizedText | undefined | null): string {
    if (value === undefined || value === null) return '';
    const lang = this.language.current();
    const fallback = this.language.fallback();
    const text = resolveText(value, lang, fallback);
    return plainLinks(text, (link) => {
      const name = entityOf(link, this.content.universe())?.name;
      return name === undefined ? undefined : resolveText(name, lang, fallback);
    });
  }
}
