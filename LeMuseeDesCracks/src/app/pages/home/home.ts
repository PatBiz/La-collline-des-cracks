import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { GameState } from '../../core/game-state';
import { MarqueeTitle } from '../../shared/marquee-title/marquee-title';
import { NeonButton } from '../../shared/neon-button/neon-button';

@Component({
  selector: 'app-home',
  imports: [RouterLink, MarqueeTitle, NeonButton],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  protected readonly game = inject(GameState);
}
