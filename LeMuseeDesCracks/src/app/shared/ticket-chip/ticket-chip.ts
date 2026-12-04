import { Component, inject } from '@angular/core';

import { Tickets, formatDuration } from '../../core/tickets';

/** "Tickets 3/5 · +1 dans 1 h 42 min" badge for the top bars. */
@Component({
  selector: 'app-ticket-chip',
  template: `
    <div class="chip" [attr.aria-label]="label()">
      <span class="chip-label">Tickets</span>
      <span class="chip-value">{{ tickets.count() }}<small>/{{ tickets.max() }}</small></span>
      @if (tickets.nextIn(); as ms) {
        <span class="next">+1 dans {{ format(ms) }}</span>
      }
    </div>
  `,
  styles: `
    small { font-size: 0.7em; color: var(--text-muted); }
    .next { font-size: 0.75rem; color: var(--text-muted); font-variant-numeric: tabular-nums; }
  `,
})
export class TicketChip {
  protected readonly tickets = inject(Tickets);
  protected readonly format = formatDuration;

  protected label(): string {
    const next = this.tickets.nextIn();
    return `${this.tickets.count()} tickets sur ${this.tickets.max()}` + (next ? `, prochain dans ${formatDuration(next)}` : '');
  }
}
