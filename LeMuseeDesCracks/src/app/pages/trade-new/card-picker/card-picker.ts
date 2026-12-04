import { Component, computed, inject, input, output, signal } from '@angular/core';

import { CardCatalog } from '../../../core/card-catalog';
import { RARITIES, RARITY_ORDER, Rarity } from '../../../core/cards';
import { CollectionEntry } from '../../../core/player-collection';

export type CardSelection = Readonly<Record<string, number>>;

/** Lowercase, without accents: "Épique" → "epique". */
const fold = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** A searchable list of owned cards with a − / + quantity picker on each. */
@Component({
  selector: 'app-card-picker',
  templateUrl: './card-picker.html',
  styleUrl: './card-picker.scss',
})
export class CardPicker {
  private readonly catalog = inject(CardCatalog);

  readonly heading = input.required<string>();
  readonly entries = input.required<readonly CollectionEntry[]>();
  readonly selection = input.required<CardSelection>();
  readonly emptyText = input('Aucune carte.');
  readonly selectionChange = output<CardSelection>();

  protected readonly search = signal('');

  protected readonly selectedCount = computed(() => Object.values(this.selection()).reduce((s, n) => s + n, 0));

  protected readonly rows = computed(() => {
    const byCode = this.catalog.byCode();
    const query = fold(this.search().trim());
    return this.entries()
      .map((entry) => {
        const card = byCode.get(entry.code);
        const rarity: Rarity = card?.rarity ?? 'common';
        return {
          code: entry.code,
          owned: entry.quantity,
          name: card?.name ?? entry.code,
          rarity,
          rarityLabel: RARITIES[rarity].label,
          color: RARITIES[rarity].color,
        };
      })
      .filter((row) => !query || fold(`${row.name} ${row.code} ${row.rarityLabel}`).includes(query))
      .sort((a, b) => RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity) || a.name.localeCompare(b.name, 'fr'));
  });

  protected picked(code: string): number {
    return this.selection()[code] ?? 0;
  }

  protected change(code: string, owned: number, delta: number): void {
    const next = Math.min(owned, Math.max(0, this.picked(code) + delta));
    const { [code]: _old, ...rest } = this.selection();
    this.selectionChange.emit(next > 0 ? { ...rest, [code]: next } : rest);
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }
}
