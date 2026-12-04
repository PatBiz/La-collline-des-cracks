import { Component, input } from '@angular/core';

/**
 * Flat golden button for the interior screens.
 *   <button appGoldButton>Miser</button>                 ← solid gold
 *   <a appGoldButton variant="ghost" routerLink="/">…</a> ← outlined
 */
@Component({
  selector: 'button[appGoldButton], a[appGoldButton]',
  template: '<ng-content />',
  styleUrl: './gold-button.scss',
  host: { '[class.ghost]': 'variant() === "ghost"' },
})
export class GoldButton {
  readonly variant = input<'solid' | 'ghost'>('solid');
}
