import { Routes } from '@angular/router';

import { authGuard, guestGuard } from './core/auth.guard';

// One entry per screen. loadComponent = the screen's code is only downloaded when needed.
// canActivate: [authGuard] = only for logged-in players (others are sent to /connexion).
export const routes: Routes = [
  {
    path: '',
    title: 'Le Musée des Cracks',
    loadComponent: () => import('./pages/home/home').then((m) => m.Home),
  },
  {
    path: 'casino',
    canActivate: [authGuard],
    title: 'Le Musée des Cracks — Casino',
    loadComponent: () =>
      import('./pages/casino-interior/casino-interior').then((m) => m.CasinoInterior),
  },
  {
    path: 'casino/invocation',
    canActivate: [authGuard],
    title: 'Le Musée des Cracks — Invocation',
    loadComponent: () => import('./pages/summon/summon').then((m) => m.SummonPage),
  },
  {
    path: 'collection',
    canActivate: [authGuard],
    title: 'Le Musée des Cracks — Collection',
    loadComponent: () => import('./pages/collection/collection').then((m) => m.Collection),
  },
  {
    path: 'connexion',
    title: 'Le Musée des Cracks — Connexion',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/login/login').then((m) => m.Login),
  },
  {
    path: 'profil',
    title: 'Le Musée des Cracks — Profil',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/profile/profile').then((m) => m.Profile),
  },
  {
    path: 'echanges',
    title: 'Le Musée des Cracks — Échanges',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/trades/trades').then((m) => m.TradesPage),
  },
  {
    path: 'echanges/nouveau',
    title: 'Le Musée des Cracks — Nouvel échange',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/trade-new/trade-new').then((m) => m.TradeNew),
  },
  { path: '**', redirectTo: '' },
];
