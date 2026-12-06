import { Pipe, PipeTransform, inject } from '@angular/core';
import { UiTextService, type UiParams } from './ui-text.service';
import type { UiKey } from './ui-strings';

/** `{{ 'menu.continue' | ui }}` or `{{ 'menu.partyOf' | ui: { n: 2 } }}`: an interface string in the interface language. */
@Pipe({ name: 'ui', pure: false })
export class UiPipe implements PipeTransform {
  private readonly text = inject(UiTextService);

  transform(key: UiKey, params?: UiParams): string {
    return this.text.t(key, params);
  }
}
