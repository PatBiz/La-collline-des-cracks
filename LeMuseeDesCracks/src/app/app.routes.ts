import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: 'casino', pathMatch: 'full' },
  { path: 'casino', loadComponent: () => import('../pages/roulette/roulette.component').then(m => m.RouletteComponent) },
];
