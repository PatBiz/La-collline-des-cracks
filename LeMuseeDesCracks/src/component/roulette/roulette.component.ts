import { Component, inject } from '@angular/core';
import { POCKET_ANGLE } from '../../service/roulette.model';
import { RouletteService } from '../../service/roulette.service';

@Component({
  selector: 'app-roulette',
  standalone: true,
  templateUrl: './roulette.component.html',
  styleUrl: './roulette.component.scss',
})
export class RouletteComponent {
  protected readonly roulette = inject(RouletteService);
  protected readonly angle = POCKET_ANGLE;
  private readonly fills = { red: '#b52731', black: '#202124', green: '#178348' };

  protected readonly gradient = `conic-gradient(from ${-this.angle / 2}deg, ${
    this.roulette.pockets.map((pocket, index) =>
      `${this.fills[pocket.color]} ${index * this.angle}deg ${(index + 1) * this.angle}deg`
    ).join(', ')
  })`;

  protected onTransitionEnd(event: TransitionEvent): void {
    if (event.target === event.currentTarget && event.propertyName === 'transform') {
      this.roulette.finishSpin();
    }
  }
}
