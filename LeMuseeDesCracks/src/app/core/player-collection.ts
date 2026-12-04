import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { Auth } from './auth';
import { Card, Rarity } from './cards';
import { TicketState } from './tickets';

/** One line of the `collection` table: a card and how many copies the player owns. */
export interface CollectionEntry {
  readonly code: string;
  readonly quantity: number;
  readonly obtainedAt: string;
}

/** The logged-in player's cards, stored in the database (GET /api/me/collection). */
@Injectable({ providedIn: 'root' })
export class PlayerCollection {
  private readonly http = inject(HttpClient);

  readonly entries = signal<readonly CollectionEntry[]>([]);
  readonly status = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');

  /** Total number of cards, copies included. */
  readonly total = computed(() => this.entries().reduce((sum, e) => sum + e.quantity, 0));

  constructor() {
    inject(Auth).onLogout(() => {
      this.entries.set([]);
      this.status.set('idle');
    });
  }

  /** (Re)loads the collection from the backend. */
  async load(): Promise<void> {
    this.status.set('loading');
    try {
      this.entries.set(await firstValueFrom(this.http.get<CollectionEntry[]>('/api/me/collection')));
      this.status.set('ready');
    } catch (err) {
      console.error('Collection unavailable', err);
      this.status.set('error');
    }
  }

  /**
   * Spends `count` tickets, draws `count` random cards of a rarity and adds them to the player's
   * collection — all on the server, in one go. Throws if the backend refuses (e.g. not enough
   * tickets) or can't be reached; then nothing was spent nor given.
   */
  async draw(rarity: Rarity, count: number): Promise<{ cards: Card[]; tickets: TicketState }> {
    const result = await firstValueFrom(
      this.http.post<{ cards: Card[]; tickets: TicketState }>('/api/me/cards/draw', { rarity, count }),
    );
    void this.load();
    return result;
  }
}
