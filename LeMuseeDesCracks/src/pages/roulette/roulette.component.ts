import { Component } from '@angular/core';
import { RouletteComponent as RouletteWheelComponent } from '../../component/roulette/roulette.component';
import { SpinButtonComponent } from '../../component/spin-button/spin-button.component';
import { RouletteResultComponent } from '../../component/roulette-result/roulette-result.component';
import { RouletteService } from '../../service/roulette.service';

@Component({
  selector: 'app-roulette-page',
  standalone: true,
  imports: [RouletteWheelComponent, SpinButtonComponent, RouletteResultComponent],
  providers: [RouletteService],
  templateUrl: './roulette.component.html',
  styleUrl: './roulette.component.scss',
})
export class RouletteComponent {}
