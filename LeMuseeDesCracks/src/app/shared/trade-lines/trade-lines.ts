import { Component, computed, inject, input } from '@angular/core';

import { CardCatalog } from '../../core/card-catalog';
import { RARITIES, RARITY_ORDER, Rarity } from '../../core/cards';
import { TradeLine } from '../../core/trades';

/** The cards of one side of an exchange: "2 × Vaccin universel contre la grippe (Rare)". */
@Component({
  selector: 'app-trade-lines',
  template: `
    @if (lines().length === 0) {
      <p class="nothing">Rien</p>
    } @else {
      <ul>
        @for (line of rows(); track line.code) {
          <li [style.--rarity]="line.color" [attr.title]="line.rarityLabel + ' · ' + line.code">
            <span class="qty">{{ line.quantity }}×</span>
            <span class="dot" aria-hidden="true"></span>
            <span class="name">{{ line.name }}</span>
          </li>
        }
      </ul>
      <p class="total">{{ total() }} carte{{ total() > 1 ? 's' : '' }}</p>
    }
  `,
  styleUrl: './trade-lines.scss',
})
export class TradeLines {
  private readonly catalog = inject(CardCatalog);
  readonly lines = input.required<readonly TradeLine[]>();

  protected readonly total = computed(() => this.lines().reduce((sum, l) => sum + l.quantity, 0));

  protected readonly rows = computed(() => {
    const byCode = this.catalog.byCode();
    return this.lines()
      .map((line) => {
        const card = byCode.get(line.code);
        const rarity: Rarity = card?.rarity ?? 'common';
        return {
          ...line,
          rarity,
          name: card?.name ?? line.code,
          color: RARITIES[rarity].color,
          rarityLabel: RARITIES[rarity].label,
        };
      })
      .sort((a, b) => RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity));
  });
}
