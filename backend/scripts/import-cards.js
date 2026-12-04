// Imports every CSV of db/cards/ into the `cards` table.
//
//   npm run db:import            → creates the table if needed, then inserts / updates every card
//   npm run db:import -- --dry   → only checks the CSV files, without touching the database
//
// CSV header (French, as exported by the design team):
//   code,nom,annee,description,theme,nature,archetype,rarete,attaque,defense

import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

import { RARITY_FROM_LABEL } from '../db/cards.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const cardsDir = path.join(root, '..', 'db', 'cards');
const schemaFile = path.join(root, '..', 'db', 'schema.sql');
const dryRun = process.argv.includes('--dry');

const HEADER = ['code', 'nom', 'annee', 'description', 'theme', 'nature', 'archetype', 'rarete', 'attaque', 'defense'];

/** Minimal RFC 4180 CSV parser (handles "quoted, fields" and "" escapes). */
function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((v) => v !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((v) => v !== '')) rows.push(row);
  return rows;
}

function toCard(values, where) {
  const r = Object.fromEntries(HEADER.map((h, i) => [h, (values[i] ?? '').trim()]));
  const errors = [];
  const int = (v, name) => {
    const n = Number(v);
    if (!Number.isInteger(n)) errors.push(`${name} "${v}" is not an integer`);
    return n;
  };
  const card = {
    code: r.code,
    name: r.nom,
    year: int(r.annee, 'annee'),
    description: r.description,
    theme: r.theme,
    nature: r.nature,
    archetype: r.archetype,
    rarity: RARITY_FROM_LABEL[r.rarete],
    attack: int(r.attaque, 'attaque'),
    defense: int(r.defense, 'defense'),
  };
  if (!/^[A-Z]{2}-\d{4}$/.test(card.code)) errors.push(`bad code "${card.code}"`);
  if (!card.name) errors.push('empty nom');
  if (!card.rarity) errors.push(`unknown rarete "${r.rarete}" (expected ${Object.keys(RARITY_FROM_LABEL).join(' / ')})`);
  for (const k of ['theme', 'nature', 'archetype', 'description']) if (!card[k]) errors.push(`empty ${k}`);
  if (values.length !== HEADER.length) errors.push(`${values.length} columns instead of ${HEADER.length}`);
  if (errors.length) throw new Error(`${where}: ${errors.join(', ')}`);
  return card;
}

async function loadCards() {
  const files = (await readdir(cardsDir)).filter((f) => f.endsWith('.csv')).sort();
  const cards = new Map();
  for (const file of files) {
    const [header, ...rows] = parseCsv(await readFile(path.join(cardsDir, file), 'utf8'));
    if (header.join(',') !== HEADER.join(',')) throw new Error(`${file}: unexpected header "${header.join(',')}"`);
    rows.forEach((values, i) => {
      const card = toCard(values, `${file} line ${i + 2}`);
      if (cards.has(card.code)) throw new Error(`${file} line ${i + 2}: duplicate code ${card.code}`);
      cards.set(card.code, card);
    });
    console.log(`${file}: ${rows.length} cards`);
  }
  return [...cards.values()];
}

const cards = await loadCards();
const perRarity = {};
for (const c of cards) perRarity[c.rarity] = (perRarity[c.rarity] ?? 0) + 1;
console.log(`${cards.length} cards OK →`, perRarity);

if (dryRun) process.exit(0);
if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is missing (see backend/.env)');
  process.exit(1);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  await client.query('BEGIN');
  await client.query(await readFile(schemaFile, 'utf8'));
  for (const c of cards) {
    await client.query(
      `INSERT INTO cards (code, name, year, description, theme, nature, archetype, rarity, attack, defense)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (code) DO UPDATE SET
         name = EXCLUDED.name, year = EXCLUDED.year, description = EXCLUDED.description,
         theme = EXCLUDED.theme, nature = EXCLUDED.nature, archetype = EXCLUDED.archetype,
         rarity = EXCLUDED.rarity, attack = EXCLUDED.attack, defense = EXCLUDED.defense`,
      [c.code, c.name, c.year, c.description, c.theme, c.nature, c.archetype, c.rarity, c.attack, c.defense],
    );
  }
  await client.query('COMMIT');
  console.log(`Imported ${cards.length} cards into the database.`);
} catch (err) {
  await client.query('ROLLBACK');
  throw err;
} finally {
  await client.end();
}
