export type RouletteColor = 'red' | 'black' | 'green';

export interface RoulettePocket {
  readonly number: number;
  readonly color: RouletteColor;
}

// Ordre réel des cases d'une roulette européenne, dans le sens horaire.
const numbers = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23,
  10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const reds = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

export const POCKETS: readonly RoulettePocket[] = numbers.map(number => ({
  number,
  color: number === 0 ? 'green' : reds.has(number) ? 'red' : 'black',
}));
export const POCKET_ANGLE = 360 / POCKETS.length;
export const SPIN_DURATION = 4500;

export function nextRotation(current: number, index: number, turns = 5): number {
  // Le centre de la case 0 est initialement à midi, sous le pointeur.
  const target = (360 - index * POCKET_ANGLE) % 360;
  const normalized = ((current % 360) + 360) % 360;
  const delta = (target - normalized + 360) % 360;
  return current + turns * 360 + delta;
}
