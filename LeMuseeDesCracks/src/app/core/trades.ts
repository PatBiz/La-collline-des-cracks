import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { Auth } from './auth';
import { Friend } from './friends';
import { CollectionEntry, PlayerCollection } from './player-collection';

export type TradeStatus = 'pending' | 'accepted' | 'declined' | 'cancelled' | 'expired';

export interface TradeLine {
  readonly code: string;
  readonly quantity: number;
}

/** An exchange offer, as returned by GET /api/me/trades (see backend/trades.js). */
export interface Trade {
  readonly id: number;
  readonly status: TradeStatus;
  readonly createdAt: string;
  readonly respondedAt: string | null;
  /** When a pending offer expires on its own (backend: TRADE_LIFETIME_HOURS, 48 h by default). */
  readonly expiresAt: string;
  readonly from: Friend; // who made the offer
  readonly to: Friend; // who receives it
  readonly offered: readonly TradeLine[]; // cards `from` gives
  readonly requested: readonly TradeLine[]; // cards `from` wants from `to`
}

/** A trade seen from the logged-in player's side. */
export interface MyTrade {
  readonly trade: Trade;
  readonly sentByMe: boolean;
  readonly partner: Friend;
  readonly give: readonly TradeLine[];
  readonly receive: readonly TradeLine[];
}

/** Shown to players; keep in sync with TRADE_LIFETIME_HOURS on the backend. */
export const TRADE_LIFETIME_TEXT = '2 jours';

/** Time left before a deadline: "1 j 05 h", "5 h 12 min", "12 min", "moins d’une minute". */
export function formatRemaining(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  if (days > 0) return `${days} j ${String(hours).padStart(2, '0')} h`;
  if (hours > 0) return `${hours} h ${String(minutes % 60).padStart(2, '0')} min`;
  if (minutes > 0) return `${minutes} min`;
  return 'moins d’une minute';
}

export const TRADE_STATUS_LABELS: Record<TradeStatus, string> = {
  pending: 'En attente',
  accepted: 'Accepté',
  declined: 'Refusé',
  cancelled: 'Annulé',
  expired: 'Expiré',
};

/** Card exchanges between friends: offer → accept / decline / cancel. */
@Injectable({ providedIn: 'root' })
export class Trades {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(Auth);
  private readonly collection = inject(PlayerCollection);

  readonly list = signal<readonly Trade[]>([]);
  readonly status = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');

  /** All trades from my point of view (what I give / what I receive). */
  readonly mine = computed<MyTrade[]>(() => {
    const me = this.auth.user()?.id;
    return this.list().map((trade) => {
      const sentByMe = trade.from.id === me;
      return {
        trade,
        sentByMe,
        partner: sentByMe ? trade.to : trade.from,
        give: sentByMe ? trade.offered : trade.requested,
        receive: sentByMe ? trade.requested : trade.offered,
      };
    });
  });

  readonly incoming = computed(() => this.mine().filter((t) => t.trade.status === 'pending' && !t.sentByMe));
  readonly outgoing = computed(() => this.mine().filter((t) => t.trade.status === 'pending' && t.sentByMe));
  readonly history = computed(() => this.mine().filter((t) => t.trade.status !== 'pending'));

  constructor() {
    this.auth.onLogout(() => {
      this.list.set([]);
      this.status.set('idle');
    });
  }

  async load(): Promise<void> {
    if (this.status() !== 'ready') this.status.set('loading');
    try {
      this.list.set(await firstValueFrom(this.http.get<Trade[]>('/api/me/trades')));
      this.status.set('ready');
    } catch (err) {
      console.error('Trades unavailable', err);
      this.status.set('error');
    }
  }

  /** A friend's cards, to choose what to ask for. */
  friendCollection(friendId: number): Promise<CollectionEntry[]> {
    return firstValueFrom(this.http.get<CollectionEntry[]>(`/api/me/friends/${friendId}/collection`));
  }

  async create(friendId: number, offered: TradeLine[], requested: TradeLine[]): Promise<void> {
    await firstValueFrom(this.http.post('/api/me/trades', { friendId, offered, requested }));
    await this.load();
  }

  /** Accepting moves the cards: the collection is reloaded too. Reloads even on error (e.g. expired). */
  async accept(id: number): Promise<void> {
    try {
      await firstValueFrom(this.http.post(`/api/me/trades/${id}/accept`, {}));
    } finally {
      await Promise.all([this.load(), this.collection.load()]);
    }
  }

  async decline(id: number): Promise<void> {
    await this.respond(id, 'decline');
  }

  async cancel(id: number): Promise<void> {
    await this.respond(id, 'cancel');
  }

  private async respond(id: number, action: 'decline' | 'cancel'): Promise<void> {
    try {
      await firstValueFrom(this.http.post(`/api/me/trades/${id}/${action}`, {}));
    } finally {
      await this.load();
    }
  }
}
