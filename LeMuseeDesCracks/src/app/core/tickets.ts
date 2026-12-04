import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, computed, effect, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { Auth } from './auth';

/** Ticket state as sent by the backend (GET /api/me/tickets, see backend/tickets.js). */
export interface TicketState {
  readonly count: number;
  readonly max: number;
  /** Milliseconds until the next free ticket, null when full. */
  readonly nextInMs: number | null;
  readonly regenMinutes: number;
}

/**
 * Summon tickets of the logged-in account. The server owns the count and the regeneration
 * (one counter per account, the same on every browser); this service shows it and runs the
 * countdown locally between two server answers.
 */
@Injectable({ providedIn: 'root' })
export class Tickets {
  private readonly http = inject(HttpClient);

  private readonly serverCount = signal(0);
  /** Tickets set aside for a spin in progress (shown as spent before the server confirms). */
  private readonly reserved = signal(0);
  /** Date.now() at which the next ticket arrives, null when full. */
  private readonly nextAt = signal<number | null>(null);
  /** Ticks every second for the countdown. */
  private readonly now = signal(Date.now());

  readonly max = signal(5);
  readonly status = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly count = computed(() => Math.max(0, this.serverCount() - this.reserved()));
  readonly isFull = computed(() => this.count() >= this.max());
  /** Milliseconds until the next free ticket, or null when full. */
  readonly nextIn = computed(() => {
    const at = this.nextAt();
    return at === null ? null : Math.max(0, at - this.now());
  });

  private loading: Promise<void> | null = null;

  constructor() {
    // Each account has its own tickets: reload whenever the logged-in player changes
    const auth = inject(Auth);
    effect(() => {
      const userId = auth.user()?.id;
      if (userId === undefined) this.reset();
      else void this.load();
    });

    const timer = setInterval(() => {
      this.now.set(Date.now());
      // A ticket just regenerated: ask the server for the new count
      const at = this.nextAt();
      if (at !== null && at <= Date.now() && this.status() === 'ready' && auth.user()) void this.load();
    }, 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));

    // Tickets used to be stored in the browser: forget that old shared counter
    try {
      localStorage.removeItem('musee-des-cracks.tickets');
    } catch {
      /* storage unavailable */
    }
  }

  /** (Re)loads the account's tickets from the backend. */
  load(): Promise<void> {
    this.loading ??= firstValueFrom(this.http.get<TicketState>('/api/me/tickets'))
      .then((state) => this.apply(state))
      .catch((err) => {
        console.error('Tickets unavailable', err);
        this.status.set('error');
      })
      .finally(() => (this.loading = null));
    return this.loading;
  }

  /** Uses a state returned by the backend (e.g. after a summon). */
  apply(state: TicketState): void {
    this.serverCount.set(state.count);
    this.max.set(state.max);
    this.nextAt.set(state.nextInMs === null ? null : Date.now() + state.nextInMs);
    this.reserved.set(0);
    this.status.set('ready');
  }

  /**
   * Sets tickets aside for a spin (the server really spends them when the cards are drawn).
   * Returns false if there aren't enough.
   */
  reserve(amount: number): boolean {
    if (this.count() < amount) return false;
    this.reserved.update((r) => r + amount);
    return true;
  }

  /** The spin couldn't be saved: nothing was spent, show the server's count again. */
  release(): void {
    this.reserved.set(0);
    void this.load();
  }

  private reset(): void {
    this.serverCount.set(0);
    this.reserved.set(0);
    this.nextAt.set(null);
    this.status.set('idle');
  }
}

/** 5 400 000 ms → "1 h 30 min", 95 000 → "1 min 35 s". */
export function formatDuration(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h} h ${String(m).padStart(2, '0')} min`;
  if (m > 0) return `${m} min ${String(s).padStart(2, '0')} s`;
  return `${s} s`;
}
