import { Component, inject } from '@angular/core';
import { RouletteService } from '../../service/roulette.service';

@Component({
  selector: 'app-spin-button',
  standalone: true,
  templateUrl: './spin-button.component.html',
  styleUrl: './spin-button.component.scss',
})
export class SpinButtonComponent {
  protected readonly roulette = inject(RouletteService);
}
