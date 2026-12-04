import { Routes } from '@angular/router';

// One entry per screen. loadComponent = the screen's code is only downloaded when needed.
export const routes: Routes = [
  {
    path: '',
    title: 'Le Musée des Cracks',
    loadComponent: () => import('./pages/home/home').then((m) => m.Home),
  },
  {
    path: 'casino',
    title: 'Le Musée des Cracks — Casino',
    loadComponent: () =>
      import('./pages/casino-interior/casino-interior').then((m) => m.CasinoInterior),
  },
  {
    path: 'casino/invocation',
    title: 'Le Musée des Cracks — Invocation',
    loadComponent: () => import('./pages/summon/summon').then((m) => m.SummonPage),
  },
  {
    path: 'collection',
    title: 'Le Musée des Cracks — Collection',
    loadComponent: () => import('./pages/collection/collection').then((m) => m.Collection),
  },
  { path: '**', redirectTo: '' },
];
