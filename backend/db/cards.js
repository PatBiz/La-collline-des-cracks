// How the `cartes` table of the database maps to the cards sent to the front-end.
//
// Table cartes:  code, nom, annee, description, theme, nature, archetype, rarete, attaque, defense
// API (JSON):    code, name, year, description, theme, nature, archetype, rarity, attack, defense

/** Rarity label stored in `cartes.rarete` → key used by the API and the front-end. */
export const RARITY_FROM_LABEL = {
  'Commune': 'common',
  'Peu commune': 'uncommon',
  'Rare': 'rare',
  'Épique': 'epic',
  'Légendaire': 'legendary',
};

/** Key used by the API → label stored in the database (for WHERE clauses). */
export const LABEL_FROM_RARITY = Object.fromEntries(
  Object.entries(RARITY_FROM_LABEL).map(([label, key]) => [key, label]),
);

export const RARITIES = Object.values(RARITY_FROM_LABEL);

/** SELECT list renaming the French columns to the API names. */
export const CARD_SELECT = `
  code,
  nom         AS name,
  annee       AS year,
  description,
  theme,
  nature,
  archetype,
  rarete      AS rarity,
  attaque     AS attack,
  defense
`;

/** Database row (already renamed by CARD_SELECT) → API card. */
export function toApiCard(row) {
  return { ...row, rarity: RARITY_FROM_LABEL[row.rarity] ?? 'common' };
}
