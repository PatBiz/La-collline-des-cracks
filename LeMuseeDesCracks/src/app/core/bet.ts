import { RouletteColor, RoulettePocket } from '../../service/roulette.model';
import { Rarity } from './cards';

export type Bet =
  | { readonly kind: 'color'; readonly color: RouletteColor }
  | { readonly kind: 'number'; readonly number: number };

export const MIN_STAKE = 1; // minimum tickets per spin; each ticket bet gives one card

/** Reward when the bet wins (a lost bet always gives a common card). */
export function rewardIfWon(bet: Bet): Rarity {
  if (bet.kind === 'number') return 'epic';
  return bet.color === 'green' ? 'legendary' : 'rare';
}

export function isWinning(bet: Bet, pocket: RoulettePocket): boolean {
  return bet.kind === 'number' ? pocket.number === bet.number : pocket.color === bet.color;
}

/**
 * Game rules:
 *  - lost bet               → common
 *  - won red / black bet    → rare
 *  - won number bet         → epic
 *  - won green bet          → legendary
 */
export function resolveBet(bet: Bet, pocket: RoulettePocket): { won: boolean; rarity: Rarity } {
  const won = isWinning(bet, pocket);
  return { won, rarity: won ? rewardIfWon(bet) : 'common' };
}

export function sameBet(a: Bet | null, b: Bet): boolean {
  if (!a || a.kind !== b.kind) return false;
  return a.kind === 'number' ? a.number === (b as { number: number }).number : a.color === (b as { color: RouletteColor }).color;
}
