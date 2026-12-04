import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { Card, Rarity } from './cards';

type CatalogStatus = 'idle' | 'loading' | 'ready' | 'error';

/**
 * The whole card catalogue, loaded once from the backend (GET /api/cards)
 * and kept in memory: it's small (a few hundred cards).
 */
@Injectable({ providedIn: 'root' })
export class CardCatalog {
  private readonly http = inject(HttpClient);

  readonly cards = signal<readonly Card[]>([]);
  readonly status = signal<CatalogStatus>('idle');

  readonly byCode = computed(() => new Map(this.cards().map((c) => [c.code, c])));
  readonly byRarity = computed(() => {
    const groups = new Map<Rarity, Card[]>();
    for (const card of this.cards()) groups.set(card.rarity, [...(groups.get(card.rarity) ?? []), card]);
    return groups;
  });

  private pending: Promise<void> | null = null;

  /** Loads the catalogue (only once; call it as often as you like). */
  load(): Promise<void> {
    if (this.status() === 'ready') return Promise.resolve();
    if (this.pending) return this.pending;
    this.status.set('loading');
    this.pending = firstValueFrom(this.http.get<Card[]>('/api/cards'))
      .then((cards) => {
        this.cards.set(cards);
        this.status.set('ready');
      })
      .catch((err) => {
        console.error('Card catalogue unavailable', err);
        this.status.set('error');
      })
      .finally(() => (this.pending = null));
    return this.pending;
  }

  /** `count` random cards of a rarity (duplicates possible). Empty if the catalogue isn't loaded. */
  draw(rarity: Rarity, count: number): Card[] {
    const pool = this.byRarity().get(rarity) ?? [];
    if (pool.length === 0) return [];
    return Array.from({ length: count }, () => pool[Math.floor(Math.random() * pool.length)]);
  }
}
