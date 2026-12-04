import { Component, input } from '@angular/core';

/**
 * Brushed-steel sign with a small engraved line and a big neon line.
 *   <app-marquee-title top="Le Musée" main="des Cracks" />
 */
@Component({
  selector: 'app-marquee-title',
  templateUrl: './marquee-title.html',
  styleUrl: './marquee-title.scss',
})
export class MarqueeTitle {
  readonly top = input<string>();
  readonly main = input.required<string>();
}
