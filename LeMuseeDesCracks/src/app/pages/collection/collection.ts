import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CardCatalog } from '../../core/card-catalog';
import { Card, RARITIES, RARITY_ORDER, Rarity } from '../../core/cards';
import { PlayerCollection } from '../../core/player-collection';
import { CardTile } from '../../shared/card-tile/card-tile';
import { GoldButton } from '../../shared/gold-button/gold-button';
import { ProfileMenu } from '../../shared/profile-menu/profile-menu';

interface CollectionItem {
  readonly code: string;
  readonly card?: Card;
  readonly rarity: Rarity;
  readonly copies: number;
}

@Component({
  selector: 'app-collection',
  imports: [RouterLink, GoldButton, CardTile, ProfileMenu],
  templateUrl: './collection.html',
  styleUrl: './collection.scss',
})
export class Collection {
  protected readonly collection = inject(PlayerCollection);
  protected readonly catalog = inject(CardCatalog);
  protected readonly rarities = RARITIES;
  // Empty frames shown while the collection is empty
  protected readonly emptySlots = Array.from({ length: 10 }, (_, i) => i);

  constructor() {
    this.collection.load();
    this.catalog.load();
  }

  /** The player's cards with their catalogue details, rarest first then by code. */
  protected readonly items = computed<CollectionItem[]>(() => {
    const byCode = this.catalog.byCode();
    return this.collection
      .entries()
      .map((entry) => {
        const card = byCode.get(entry.code);
        return { code: entry.code, card, rarity: card?.rarity ?? 'common', copies: entry.quantity };
      })
      .sort((a, b) => RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity) || a.code.localeCompare(b.code));
  });

  /** How many cards (copies included) of each rarity, rarest first. */
  protected readonly counts = computed(() =>
    RARITY_ORDER.map((rarity) => ({
      rarity,
      count: this.items()
        .filter((item) => item.rarity === rarity)
        .reduce((sum, item) => sum + item.copies, 0),
    })),
  );
}
