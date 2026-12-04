import { Injectable, OnDestroy, signal } from '@angular/core';
import { nextRotation, POCKETS, RoulettePocket, SPIN_DURATION } from './roulette.model';

@Injectable()
export class RouletteService implements OnDestroy {
  readonly pockets = POCKETS;
  readonly duration = SPIN_DURATION;

  private readonly rotationState = signal(0);
  private readonly spinningState = signal(false);
  private readonly resultState = signal<RoulettePocket | null>(null);

  readonly rotation = this.rotationState.asReadonly();
  readonly spinning = this.spinningState.asReadonly();
  readonly result = this.resultState.asReadonly();

  private pending: RoulettePocket | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;

  spin(): void {
    if (this.spinningState()) return;

    const index = Math.floor(Math.random() * this.pockets.length);
    this.pending = this.pockets[index];
    this.resultState.set(null);
    this.spinningState.set(true);
    this.rotationState.update(current => nextRotation(current, index));

    // Secours si l'événement transitionend n'est pas émis.
    this.timer = setTimeout(() => this.finishSpin(), this.duration + 150);
  }

  finishSpin(): void {
    if (!this.spinningState()) return;
    if (this.timer !== undefined) clearTimeout(this.timer);
    this.timer = undefined;
    this.resultState.set(this.pending);
    this.pending = null;
    this.spinningState.set(false);
  }

  ngOnDestroy(): void {
    if (this.timer !== undefined) clearTimeout(this.timer);
  }
}
