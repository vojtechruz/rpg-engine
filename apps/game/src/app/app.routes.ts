import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./screens/main-menu').then((m) => m.MainMenu) },
  { path: 'create', loadComponent: () => import('./screens/character-creation').then((m) => m.CharacterCreation) },
  {
    path: 'play',
    loadComponent: () => import('./shell/game-shell').then((m) => m.GameShell),
    children: [
      { path: '', loadComponent: () => import('./screens/location-view').then((m) => m.LocationView) },
      { path: 'map', loadComponent: () => import('./screens/map-view').then((m) => m.MapView) },
      { path: 'party', loadComponent: () => import('./screens/party-view').then((m) => m.PartyView) },
    ],
  },
  { path: 'settings', loadComponent: () => import('./screens/settings-view').then((m) => m.SettingsView) },
  { path: '**', redirectTo: '' },
];
