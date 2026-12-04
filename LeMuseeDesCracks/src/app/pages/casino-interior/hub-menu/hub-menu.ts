import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

interface HubEntry {
  readonly label: string;
  readonly description: string;
  readonly icon: string;
  readonly route?: string; // no route = not available yet
}

@Component({
  selector: 'app-hub-menu',
  imports: [RouterLink],
  templateUrl: './hub-menu.html',
  styleUrl: './hub-menu.scss',
})
export class HubMenu {
  // Add new features here; give them a `route` once their page exists.
  protected readonly entries: readonly HubEntry[] = [
    { label: 'Invocation', description: 'Misez un ticket sur la roue pour gagner une carte', icon: '✦', route: '/casino/invocation' },
    { label: 'Collection', description: 'Voir toutes vos cartes', icon: '▤', route: '/collection' },
    { label: 'Échange', description: 'Échanger des cartes avec d’autres joueurs', icon: '⇄' },
    { label: 'Combat', description: 'Affronter d’autres decks', icon: '⚔' },
  ];
}
