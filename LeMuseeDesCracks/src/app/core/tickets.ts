import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';

import { loadJson, saveJson } from './storage';

export const TICKET_MAX = 5; // time regeneration stops at this amount
export const TICKET_START = TICKET_MAX; // new players start full
export const TICKET_REGEN_MS = 2 * 60 * 60 * 1000; // one ticket every 2 hours

interface TicketSave {
  tickets: number;
  /** When the current regeneration period started. */
  since: number;
}

const STORAGE_KEY = 'musee-des-cracks.tickets';

/** Summon tickets: regenerate over time, can also be granted (e.g. battle rewards). */
@Injectable({ providedIn: 'root' })
export class Tickets {
  private readonly state = signal<TicketSave>(loadJson(STORAGE_KEY, { tickets: TICKET_START, since: Date.now() }));
  /** Ticks every second so the countdown stays live. */
  private readonly now = signal(Date.now());

  readonly count = computed(() => this.state().tickets);
  readonly max = TICKET_MAX;
  readonly isFull = computed(() => this.count() >= TICKET_MAX);
  /** Milliseconds until the next free ticket, or null when full. */
  readonly nextIn = computed(() =>
    this.isFull() ? null : Math.max(0, this.state().since + TICKET_REGEN_MS - this.now()),
  );

  constructor() {
    this.regenerate();
    const timer = setInterval(() => {
      this.now.set(Date.now());
      this.regenerate();
    }, 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  /** Spend tickets; returns false if there aren't enough. */
  spend(amount = 1): boolean {
    const { tickets, since } = this.state();
    if (tickets < amount) return false;
    // If we were full, the 2h countdown starts now.
    this.save({ tickets: tickets - amount, since: tickets >= TICKET_MAX ? Date.now() : since });
    return true;
  }

  /** Give tickets (battle rewards…). Can go above the regeneration cap. */
  grant(amount: number): void {
    this.save({ ...this.state(), tickets: this.state().tickets + amount });
  }

  private regenerate(): void {
    const now = Date.now();
    const { tickets, since } = this.state();
    if (tickets >= TICKET_MAX) return; // full: the countdown restarts when a ticket is spent
    const gained = Math.floor((now - since) / TICKET_REGEN_MS);
    if (gained <= 0) return;
    const next = Math.min(TICKET_MAX, tickets + gained);
    this.save({ tickets: next, since: next >= TICKET_MAX ? now : since + gained * TICKET_REGEN_MS });
  }

  private save(value: TicketSave): void {
    this.state.set(value);
    saveJson(STORAGE_KEY, value);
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
