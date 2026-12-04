import { Component, inject } from '@angular/core';
import { RouletteService } from '../../service/roulette.service';

@Component({
  selector: 'app-roulette-result',
  standalone: true,
  templateUrl: './roulette-result.component.html',
  styleUrl: './roulette-result.component.scss',
})
export class RouletteResultComponent {
  protected readonly roulette = inject(RouletteService);
  protected readonly colorLabels = { red: 'Rouge', black: 'Noir', green: 'Vert' };
}
