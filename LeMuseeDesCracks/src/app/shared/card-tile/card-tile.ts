import { Component, computed, input } from '@angular/core';

import { Card, RARITIES, Rarity } from '../../core/cards';

/**
 * A trading card. Pass the catalogue `card`; without it (catalogue unavailable)
 * a face-down card of the given `rarity` is shown.
 *   <app-card-tile [card]="card" [copies]="3" />
 */
@Component({
  selector: 'app-card-tile',
  templateUrl: './card-tile.html',
  styleUrl: './card-tile.scss',
  host: {
    '[style.--rarity]': 'rarityInfo().color',
    '[attr.title]': 'card()?.description ?? null',
  },
})
export class CardTile {
  readonly card = input<Card | undefined>();
  readonly rarity = input<Rarity>('common');
  /** How many copies the player owns (badge shown when > 1). */
  readonly copies = input(1);

  protected readonly rarityInfo = computed(() => RARITIES[this.card()?.rarity ?? this.rarity()]);
}
