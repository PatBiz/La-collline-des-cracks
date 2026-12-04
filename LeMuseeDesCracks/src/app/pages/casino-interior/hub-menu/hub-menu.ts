import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Trades } from '../../../core/trades';

interface HubEntry {
  readonly label: string;
  readonly description: string;
  readonly icon: string;
  readonly route?: string; // no route = not available yet
  readonly badge?: () => number; // small counter (e.g. offers waiting)
}

@Component({
  selector: 'app-hub-menu',
  imports: [RouterLink],
  templateUrl: './hub-menu.html',
  styleUrl: './hub-menu.scss',
})
export class HubMenu {
  private readonly trades = inject(Trades);

  constructor() {
    this.trades.load();
  }

  // Add new features here; give them a `route` once their page exists.
  protected readonly entries: readonly HubEntry[] = [
    { label: 'Invocation', description: 'Misez un ticket sur la roue pour gagner une carte', icon: '✦', route: '/casino/invocation' },
    { label: 'Collection', description: 'Voir toutes vos cartes', icon: '▤', route: '/collection' },
    {
      label: 'Échange',
      description: 'Échanger des cartes avec vos amis',
      icon: '⇄',
      route: '/echanges',
      badge: () => this.trades.incoming().length,
    },
    { label: 'Combat', description: 'Affronter d’autres decks', icon: '⚔' },
  ];
}
