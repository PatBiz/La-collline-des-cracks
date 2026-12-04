export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface RarityInfo {
  readonly label: string;
  readonly color: string;
}

export const RARITIES: Record<Rarity, RarityInfo> = {
  common: { label: 'Commune', color: '#9aa3a0' },
  rare: { label: 'Rare', color: '#4f9be8' },
  epic: { label: 'Épique', color: '#a66cf0' },
  legendary: { label: 'Légendaire', color: '#e8b94a' },
};

export const RARITY_ORDER: readonly Rarity[] = ['legendary', 'epic', 'rare', 'common'];

/** A card owned by the player. TODO: link to real card data (name, art, stats). */
export interface OwnedCard {
  readonly uid: string;
  readonly rarity: Rarity;
  readonly obtainedAt: number;
}
