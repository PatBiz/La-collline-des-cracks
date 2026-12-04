import { Component } from '@angular/core';

/**
 * Steel plate button with a neon label and a blue LED trim.
 * It's an attribute component, so it stays a real <button> or <a>:
 *   <button appNeonButton (click)="...">Play</button>
 *   <a appNeonButton routerLink="/casino">Play</a>
 */
@Component({
  selector: 'button[appNeonButton], a[appNeonButton]',
  template: '<span class="label"><ng-content /></span>',
  styleUrl: './neon-button.scss',
})
export class NeonButton {}
