import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ThemeService } from './theme/theme.service';
import { TipHost } from './tip/tip-host';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, TipHost],
  template: '<router-outlet /><app-tip-host />',
})
export class App {
  /** Created with the app so the loaded universe's skin is on the page whatever the route. */
  protected readonly theme = inject(ThemeService);
}
