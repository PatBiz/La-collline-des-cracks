import { Injectable, signal } from '@angular/core';

import { Bet } from './bet';
import { Card, Rarity } from './cards';

export interface SummonOutcome {
  readonly bet: Bet;
  readonly stake: number; // tickets bet = number of cards received
  readonly pocketNumber: number;
  readonly won: boolean;
  readonly rarity: Rarity;
  /** The catalogue cards won (empty if the catalogue was unavailable). */
  readonly cards: readonly Card[];
}

/** The bet being prepared and the last result, shared by the summon screens. */
@Injectable({ providedIn: 'root' })
export class Summon {
  readonly bet = signal<Bet | null>({ kind: 'color', color: 'red' });
  /** How many tickets to bet on the next spin (one card per ticket). */
  readonly stake = signal(1);
  readonly lastOutcome = signal<SummonOutcome | null>(null);

  choose(bet: Bet): void {
    this.bet.set(bet);
  }

  setStake(value: number): void {
    this.stake.set(Math.max(1, Math.floor(value) || 1));
  }
}
