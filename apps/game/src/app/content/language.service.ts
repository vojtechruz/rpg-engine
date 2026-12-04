import { Injectable, signal } from '@angular/core';

/** Current content language. Defaults to Czech until a universe is loaded. */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  readonly current = signal('cs');
  readonly fallback = signal('cs');
}
