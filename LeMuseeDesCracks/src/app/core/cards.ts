export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export interface RarityInfo {
  readonly label: string;
  readonly color: string;
}

export const RARITIES: Record<Rarity, RarityInfo> = {
  common: { label: 'Commune', color: '#9aa3a0' },
  uncommon: { label: 'Peu commune', color: '#5cc98a' },
  rare: { label: 'Rare', color: '#4f9be8' },
  epic: { label: 'Épique', color: '#a66cf0' },
  legendary: { label: 'Légendaire', color: '#e8b94a' },
};

/** Rarest first. */
export const RARITY_ORDER: readonly Rarity[] = ['legendary', 'epic', 'rare', 'uncommon', 'common'];

/** A card of the catalogue, as returned by GET /api/cards (see backend/db/schema.sql). */
export interface Card {
  readonly code: string; // e.g. "RH-0001"
  readonly name: string;
  readonly year: number;
  readonly description: string;
  readonly theme: string; // e.g. "Santé"
  readonly nature: string; // e.g. "Machine"
  readonly archetype: string; // e.g. "Réussite"
  readonly rarity: Rarity;
  readonly attack: number;
  readonly defense: number;
}
