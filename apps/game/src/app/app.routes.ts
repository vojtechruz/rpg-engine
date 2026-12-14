import { Routes } from '@angular/router';
import { storedUniverse } from './content/content.service';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./screens/universe-select').then((m) => m.UniverseSelect) },
  { path: 'u/:universe', loadComponent: () => import('./screens/title-screen').then((m) => m.TitleScreen) },
  // "Back to the menu" from anywhere: the title of the universe played last, else the world picker.
  { path: 'menu', redirectTo: () => (storedUniverse() ? `/u/${storedUniverse()}` : '/') },
  { path: 'create', loadComponent: () => import('./screens/character-creation').then((m) => m.CharacterCreation) },
  {
    path: 'play',
    loadComponent: () => import('./shell/game-shell').then((m) => m.GameShell),
    children: [
      { path: '', loadComponent: () => import('./screens/location-view').then((m) => m.LocationView) },
      { path: 'map', loadComponent: () => import('./screens/map-view').then((m) => m.MapView) },
      { path: 'case', loadComponent: () => import('./screens/casebook-view').then((m) => m.CasebookView) },
      { path: 'party', loadComponent: () => import('./screens/party-view').then((m) => m.PartyView) },
    ],
  },
  { path: 'settings', loadComponent: () => import('./screens/settings-view').then((m) => m.SettingsView) },
  { path: 'glossary', loadComponent: () => import('./screens/glossary-view').then((m) => m.GlossaryView) },
  // Quick start of the developer console: a game with the default party, no menu and no creation screen.
  { path: 'dev', loadComponent: () => import('./dev/dev-start').then((m) => m.DevStart) },
  { path: 'dev/:universe', loadComponent: () => import('./dev/dev-start').then((m) => m.DevStart) },
  { path: '**', redirectTo: '' },
];
