import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { apiErrorMessage } from '../../core/api-error';
import { CardCatalog } from '../../core/card-catalog';
import { Friend, Friends } from '../../core/friends';
import { CollectionEntry, PlayerCollection } from '../../core/player-collection';
import { TRADE_LIFETIME_TEXT, TradeLine, Trades } from '../../core/trades';
import { GoldButton } from '../../shared/gold-button/gold-button';
import { ProfileMenu } from '../../shared/profile-menu/profile-menu';
import { CardPicker, CardSelection } from './card-picker/card-picker';

const toLines = (selection: CardSelection): TradeLine[] =>
  Object.entries(selection).map(([code, quantity]) => ({ code, quantity }));
const countOf = (selection: CardSelection) => Object.values(selection).reduce((s, n) => s + n, 0);

@Component({
  selector: 'app-trade-new',
  imports: [RouterLink, GoldButton, ProfileMenu, CardPicker],
  templateUrl: './trade-new.html',
  styleUrl: './trade-new.scss',
})
export class TradeNew implements OnInit {
  private readonly trades = inject(Trades);
  private readonly router = inject(Router);
  protected readonly friends = inject(Friends);
  protected readonly collection = inject(PlayerCollection);

  /** ?ami=12 in the URL pre-selects a friend (link from the profile page). */
  readonly ami = input<string>();

  protected readonly friend = signal<Friend | null>(null);
  protected readonly friendCards = signal<readonly CollectionEntry[]>([]);
  protected readonly friendCardsStatus = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');

  protected readonly give = signal<CardSelection>({});
  protected readonly receive = signal<CardSelection>({});
  protected readonly giveCount = computed(() => countOf(this.give()));
  protected readonly receiveCount = computed(() => countOf(this.receive()));

  protected readonly lifetime = TRADE_LIFETIME_TEXT;
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly canSend = computed(
    () => !!this.friend() && this.giveCount() + this.receiveCount() > 0 && !this.busy(),
  );

  constructor() {
    this.collection.load();
    inject(CardCatalog).load();
  }

  async ngOnInit(): Promise<void> {
    await this.friends.load();
    const wanted = Number(this.ami());
    const preselected = this.friends.list().find((f) => f.id === wanted);
    if (preselected) await this.selectFriend(preselected);
  }

  protected async selectFriend(friend: Friend): Promise<void> {
    if (this.friend()?.id === friend.id) return;
    this.friend.set(friend);
    this.receive.set({}); // what we asked from the previous friend no longer applies
    this.error.set(null);
    this.friendCardsStatus.set('loading');
    try {
      const cards = await this.trades.friendCollection(friend.id);
      if (this.friend()?.id !== friend.id) return; // another friend was picked meanwhile
      this.friendCards.set(cards);
      this.friendCardsStatus.set('ready');
    } catch (err) {
      this.friendCardsStatus.set('error');
      this.error.set(apiErrorMessage(err));
    }
  }

  protected async send(): Promise<void> {
    const friend = this.friend();
    if (!friend || !this.canSend()) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.trades.create(friend.id, toLines(this.give()), toLines(this.receive()));
      await this.router.navigateByUrl('/echanges');
    } catch (err) {
      this.error.set(apiErrorMessage(err));
    } finally {
      this.busy.set(false);
    }
  }
}
