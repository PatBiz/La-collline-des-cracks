import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { RARITIES, RARITY_ORDER } from '../../core/cards';
import { GameState } from '../../core/game-state';
import { GoldButton } from '../../shared/gold-button/gold-button';

@Component({
  selector: 'app-collection',
  imports: [RouterLink, GoldButton],
  templateUrl: './collection.html',
  styleUrl: './collection.scss',
})
export class Collection {
  protected readonly game = inject(GameState);
  protected readonly rarities = RARITIES;
  // Empty frames shown while the collection is empty
  protected readonly emptySlots = Array.from({ length: 10 }, (_, i) => i);

  /** How many cards of each rarity, rarest first. */
  protected readonly counts = computed(() =>
    RARITY_ORDER.map((rarity) => ({
      rarity,
      count: this.game.collection().filter((c) => c.rarity === rarity).length,
    })),
  );
}
