import { Component, computed, inject } from '@angular/core';

import { POCKETS, RouletteColor } from '../../../../service/roulette.model';
import { RouletteService } from '../../../../service/roulette.service';
import { Bet, rewardIfWon, sameBet } from '../../../core/bet';
import { RARITIES } from '../../../core/cards';
import { Summon } from '../../../core/summon';
import { Tickets } from '../../../core/tickets';

const COLOR_OF = new Map(POCKETS.map((p) => [p.number, p.color]));
const MAX_NUMBER = Math.max(...POCKETS.map((p) => p.number));

@Component({
  selector: 'app-bet-board',
  templateUrl: './bet-board.html',
  styleUrl: './bet-board.scss',
})
export class BetBoard {
  protected readonly summon = inject(Summon);
  // Same wheel instance as the summon page: lock the board while it spins
  protected readonly roulette = inject(RouletteService);
  protected readonly rarities = RARITIES;
  protected readonly tickets = inject(Tickets);

  /** Stake shown/used: between 1 and the tickets owned. */
  protected readonly stake = computed(() => Math.min(this.summon.stake(), Math.max(1, this.tickets.count())));
  protected readonly maxStake = computed(() => Math.max(1, this.tickets.count()));

  protected changeStake(delta: number): void {
    this.summon.setStake(Math.min(this.maxStake(), this.stake() + delta));
  }

  protected onStakeInput(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    this.summon.setStake(Math.min(this.maxStake(), value));
  }

  protected readonly colors: readonly { color: RouletteColor; label: string }[] = [
    { color: 'red', label: 'Rouge' },
    { color: 'black', label: 'Noir' },
    { color: 'green', label: 'Vert' },
  ];

  /** Numbers on the wheel (without 0), in roulette-table order: rows 3·6·9·12 / 2·5·8·11 / 1·4·7·10 */
  protected readonly tableNumbers = [0, 1, 2].flatMap((row) =>
    Array.from({ length: MAX_NUMBER / 3 }, (_, col) => 3 * (col + 1) - row),
  );

  protected colorOf(n: number): RouletteColor {
    return COLOR_OF.get(n) ?? 'green';
  }

  protected colorBet(color: RouletteColor): Bet {
    return { kind: 'color', color };
  }

  protected numberBet(number: number): Bet {
    return { kind: 'number', number };
  }

  protected isSelected(bet: Bet): boolean {
    return sameBet(this.summon.bet(), bet);
  }

  protected reward(bet: Bet) {
    return RARITIES[rewardIfWon(bet)];
  }

  protected betLabel(bet: Bet): string {
    return bet.kind === 'number' ? `Numéro ${bet.number}` : this.colors.find((c) => c.color === bet.color)!.label;
  }
}
