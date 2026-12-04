import { Component, computed, effect, inject, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';

import { RouletteComponent } from '../../../component/roulette/roulette.component';
import { RouletteService } from '../../../service/roulette.service';
import { Bet, MIN_STAKE, resolveBet } from '../../core/bet';
import { RARITIES } from '../../core/cards';
import { GameState } from '../../core/game-state';
import { Summon } from '../../core/summon';
import { Tickets, formatDuration } from '../../core/tickets';
import { GoldButton } from '../../shared/gold-button/gold-button';
import { TicketChip } from '../../shared/ticket-chip/ticket-chip';
import { BetBoard } from './bet-board/bet-board';

@Component({
  selector: 'app-summon',
  imports: [RouterLink, GoldButton, RouletteComponent, BetBoard, TicketChip],
  providers: [RouletteService],
  templateUrl: './summon.html',
  styleUrl: './summon.scss',
})
export class SummonPage {
  protected readonly summon = inject(Summon);
  protected readonly tickets = inject(Tickets);
  protected readonly roulette = inject(RouletteService);
  private readonly game = inject(GameState);

  protected readonly rarities = RARITIES;
  protected readonly format = formatDuration;

  /** The bet and stake locked in for the spin in progress. */
  private pending: { bet: Bet; stake: number } | null = null;

  /** Stake actually used: never more than the tickets owned. */
  protected readonly stake = computed(() => Math.min(this.summon.stake(), Math.max(MIN_STAKE, this.tickets.count())));

  protected readonly canLaunch = computed(
    () => !!this.summon.bet() && !this.roulette.spinning() && this.tickets.count() >= Math.max(MIN_STAKE, this.stake()),
  );

  constructor() {
    // The ball has landed: resolve the bet and give the card.
    effect(() => {
      const pocket = this.roulette.result();
      if (!pocket) return;
      untracked(() => {
        if (!this.pending) return;
        const { bet, stake } = this.pending;
        this.pending = null;
        const { won, rarity } = resolveBet(bet, pocket);
        this.game.addCards(rarity, stake); // one card per ticket bet, all the same rarity
        this.summon.lastOutcome.set({ bet, stake, pocketNumber: pocket.number, won, rarity });
      });
    });
  }

  protected launch(): void {
    const bet = this.summon.bet();
    const stake = this.stake();
    if (!bet || !this.canLaunch() || !this.tickets.spend(stake)) return;
    this.pending = { bet, stake };
    this.summon.lastOutcome.set(null);
    this.roulette.spin();
  }
}
