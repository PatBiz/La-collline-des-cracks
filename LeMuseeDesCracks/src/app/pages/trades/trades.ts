import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { apiErrorMessage } from '../../core/api-error';
import { CardCatalog } from '../../core/card-catalog';
import { MyTrade, TRADE_STATUS_LABELS, TradeLine, Trades, formatRemaining } from '../../core/trades';
import { GoldButton } from '../../shared/gold-button/gold-button';
import { ProfileMenu } from '../../shared/profile-menu/profile-menu';
import { TradeLines } from '../../shared/trade-lines/trade-lines';

@Component({
  selector: 'app-trades',
  imports: [RouterLink, DatePipe, GoldButton, ProfileMenu, TradeLines],
  templateUrl: './trades.html',
  styleUrl: './trades.scss',
})
export class TradesPage {
  protected readonly trades = inject(Trades);
  protected readonly statusLabels = TRADE_STATUS_LABELS;

  protected readonly message = signal<{ kind: 'error' | 'success'; text: string } | null>(null);
  /** Id of the trade an action is running on (disables its buttons). */
  protected readonly busyId = signal<number | null>(null);

  /** Refreshed every 30 s so countdowns stay up to date. */
  private readonly now = signal(Date.now());

  constructor() {
    this.trades.load();
    inject(CardCatalog).load();

    const timer = setInterval(() => {
      this.now.set(Date.now());
      // An offer just ran out: reload so it moves to the history as "Expiré"
      const pending = [...this.trades.incoming(), ...this.trades.outgoing()];
      if (pending.some((item) => this.isExpired(item))) void this.trades.load();
    }, 30_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected msLeft(item: MyTrade): number {
    return new Date(item.trade.expiresAt).getTime() - this.now();
  }

  protected isExpired(item: MyTrade): boolean {
    return this.msLeft(item) <= 0;
  }

  protected remaining(item: MyTrade): string {
    return formatRemaining(this.msLeft(item));
  }

  protected count(lines: readonly TradeLine[]): number {
    return lines.reduce((sum, l) => sum + l.quantity, 0);
  }

  protected async act(item: MyTrade, action: 'accept' | 'decline' | 'cancel'): Promise<void> {
    this.busyId.set(item.trade.id);
    this.message.set(null);
    try {
      await this.trades[action](item.trade.id);
      const done = {
        accept: `Échange avec ${item.partner.pseudo} effectué ! Les cartes sont dans votre collection.`,
        decline: `Offre de ${item.partner.pseudo} refusée.`,
        cancel: `Offre à ${item.partner.pseudo} annulée.`,
      };
      this.message.set({ kind: 'success', text: done[action] });
    } catch (err) {
      this.message.set({ kind: 'error', text: apiErrorMessage(err) });
    } finally {
      this.busyId.set(null);
    }
  }
}
