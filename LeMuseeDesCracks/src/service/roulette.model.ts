export type RouletteColor = 'red' | 'black' | 'green';

export interface RoulettePocket {
  readonly number: number;
  readonly color: RouletteColor;
}

// Roue du jeu : le 0 (vert) + les numéros 1 à 12, chacun présent 3 fois (37 cases).
// Chaque numéro garde une seule couleur (6 rouges, 6 noirs), et les cases alternent
// rouge / noir comme sur une vraie roulette. Probabilités par lancer :
//   couleur rouge ou noire : 18/37 — un numéro : 3/37 — vert (0) : 1/37
const reds = new Set([1, 3, 5, 7, 9, 12]);
// Un ordre différent pour chaque tiers de la roue, pour que les copies d'un même
// numéro soient bien réparties (jamais voisines).
const redThirds = [[1, 9, 5, 12, 3, 7], [5, 12, 1, 7, 9, 3], [9, 3, 7, 5, 1, 12]];
const blackThirds = [[10, 2, 11, 6, 8, 4], [8, 11, 4, 10, 2, 6], [2, 6, 10, 8, 4, 11]];
// Dans le sens horaire, en partant du 0.
const numbers = [0, ...redThirds.flatMap((redRow, t) => redRow.flatMap((red, k) => [red, blackThirds[t][k]]))];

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
