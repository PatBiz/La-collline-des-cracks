import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { RouletteComponent } from '../../../component/roulette/roulette.component';
import { RouletteService } from '../../../service/roulette.service';
import { GameState } from '../../core/game-state';
import { Tickets } from '../../core/tickets';
import { GoldButton } from '../../shared/gold-button/gold-button';
import { ProfileMenu } from '../../shared/profile-menu/profile-menu';
import { TicketChip } from '../../shared/ticket-chip/ticket-chip';
import { HubMenu } from './hub-menu/hub-menu';

@Component({
  selector: 'app-casino-interior',
  imports: [RouterLink, GoldButton, RouletteComponent, HubMenu, TicketChip, ProfileMenu],
  // The preview wheel gets its own RouletteService (it never spins here)
  providers: [RouletteService],
  templateUrl: './casino-interior.html',
  styleUrl: './casino-interior.scss',
})
export class CasinoInterior {
  protected readonly game = inject(GameState);
  protected readonly tickets = inject(Tickets);

  constructor() {
    this.game.visit('casino');
  }
}
