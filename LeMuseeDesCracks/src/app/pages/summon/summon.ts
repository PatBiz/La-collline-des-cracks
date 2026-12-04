import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';

import { RouletteComponent } from '../../../component/roulette/roulette.component';
import { RouletteService } from '../../../service/roulette.service';
import { apiErrorMessage } from '../../core/api-error';
import { Bet, MIN_STAKE, resolveBet } from '../../core/bet';
import { RARITIES, Rarity } from '../../core/cards';
import { PlayerCollection } from '../../core/player-collection';
import { Summon } from '../../core/summon';
import { Tickets, formatDuration } from '../../core/tickets';
import { GoldButton } from '../../shared/gold-button/gold-button';
import { ProfileMenu } from '../../shared/profile-menu/profile-menu';
import { TicketChip } from '../../shared/ticket-chip/ticket-chip';
import { BetBoard } from './bet-board/bet-board';

@Component({
  selector: 'app-summon',
  imports: [RouterLink, GoldButton, RouletteComponent, BetBoard, TicketChip, ProfileMenu],
  providers: [RouletteService],
  templateUrl: './summon.html',
  styleUrl: './summon.scss',
})
export class SummonPage {
  protected readonly summon = inject(Summon);
  protected readonly tickets = inject(Tickets);
  protected readonly roulette = inject(RouletteService);
  private readonly collection = inject(PlayerCollection);

  protected readonly rarities = RARITIES;
  protected readonly format = formatDuration;

  /** The bet and stake locked in for the spin in progress. */
  private pending: { bet: Bet; stake: number } | null = null;

  /** True while the won cards are being saved in the database. */
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);

  /** Stake actually used: never more than the tickets owned. */
  protected readonly stake = computed(() => Math.min(this.summon.stake(), Math.max(MIN_STAKE, this.tickets.count())));

  protected readonly canLaunch = computed(
    () =>
      !!this.summon.bet() &&
      !this.roulette.spinning() &&
      !this.saving() &&
      this.tickets.count() >= Math.max(MIN_STAKE, this.stake()),
  );

  constructor() {
    // The ball has landed: resolve the bet and give the cards.
    effect(() => {
      const pocket = this.roulette.result();
      if (!pocket) return;
      untracked(() => {
        if (!this.pending) return;
        const { bet, stake } = this.pending;
        this.pending = null;
        const { won, rarity } = resolveBet(bet, pocket);
        void this.saveCards(bet, stake, pocket.number, won, rarity);
      });
    });
  }

  /** One card per ticket bet, all of the same rarity: drawn and saved by the backend. */
  private async saveCards(bet: Bet, stake: number, pocketNumber: number, won: boolean, rarity: Rarity): Promise<void> {
    this.saving.set(true);
    try {
      const { cards, tickets } = await this.collection.draw(rarity, stake);
      this.tickets.apply(tickets);
      this.summon.lastOutcome.set({ bet, stake, pocketNumber, won, rarity, cards });
    } catch (err) {
      // The server spends tickets and gives cards together: on error, neither happened
      this.tickets.release();
      this.saveError.set(`${apiErrorMessage(err)} Aucun ticket n’a été dépensé.`);
    } finally {
      this.saving.set(false);
    }
  }

  protected launch(): void {
    const bet = this.summon.bet();
    const stake = this.stake();
    if (!bet || !this.canLaunch() || !this.tickets.reserve(stake)) return;
    this.pending = { bet, stake };
    this.summon.lastOutcome.set(null);
    this.saveError.set(null);
    this.roulette.spin();
  }
}
