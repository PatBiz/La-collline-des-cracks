import express from 'express';
import pg from 'pg';

import {
  DUMMY_HASH,
  PSEUDO_RULE,
  checkCredentials,
  clearSessionCookie,
  hashPassword,
  rateLimit,
  requireUser,
  setSessionCookie,
  verifyPassword,
} from './auth.js';
import { CARD_SELECT, LABEL_FROM_RARITY, RARITIES, toApiCard } from './db/cards.js';
import { NotEnoughTickets, refreshTickets, spendTickets } from './tickets.js';
import { tradeRoutes } from './trades.js';

const app = express();
// Number of reverse proxies in front of the API (the nginx front = 1). If another proxy sits in
// front of nginx on the host (Caddy, Traefik, nginx…), set TRUST_PROXY=2 in .env so the real
// player IP is used for the login rate limit.
app.set('trust proxy', process.env.TRUST_PROXY === undefined ? 1 : Number(process.env.TRUST_PROXY));
app.use(express.json({ limit: '100kb' }));

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
});

const MAX_LIMIT = 500;
const MAX_DRAW = 50;

/** Integer query parameter within [min, max], or the default value. */
function intParam(value, fallback, min, max) {
  if (value === undefined) return fallback;
  const n = Number.parseInt(value, 10);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
}

/** Public user fields, as sent to the front-end. */
const USER_SELECT = 'id, pseudo, cree_le AS "createdAt"';

// Route de test : le backend est vivant et la base répond
app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true });
  } catch {
    res.status(503).json({ ok: false });
  }
});

// =====================================================================
// Cartes (catalogue public)
// =====================================================================

// Catalogue des cartes, avec filtres optionnels :
//   GET /api/cards?rarity=epic&theme=Santé&nature=Machine&limit=50&offset=0
app.get('/api/cards', async (req, res, next) => {
  const { rarity, theme, nature } = req.query;
  const limit = intParam(req.query.limit, MAX_LIMIT, 1, MAX_LIMIT);
  const offset = intParam(req.query.offset, 0, 0, 1_000_000);
  if (limit === null || offset === null) return res.status(400).json({ error: 'limit/offset invalide' });
  if (rarity !== undefined && !RARITIES.includes(rarity)) return res.status(400).json({ error: 'rareté invalide' });

  const where = [];
  const params = [];
  // rarity arrives as a key ("epic") but is stored as a label ("Épique")
  for (const [column, value] of [['rarete', LABEL_FROM_RARITY[rarity]], ['theme', theme], ['nature', nature]]) {
    if (typeof value === 'string' && value.length > 0 && value.length <= 100) {
      params.push(value);
      where.push(`${column} = $${params.length}`);
    }
  }
  params.push(limit, offset);
  try {
    const { rows } = await pool.query(
      `SELECT ${CARD_SELECT} FROM cartes
       ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
       ORDER BY code
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    );
    res.json(rows.map(toApiCard));
  } catch (err) { next(err); }
});

// Tirage au hasard de cartes d'une rareté, sans les donner à personne (doublons possibles) :
//   GET /api/cards/random?rarity=rare&count=3
// Déclarée avant /api/cards/:code pour que "random" ne soit pas pris pour un code.
app.get('/api/cards/random', async (req, res, next) => {
  const { rarity } = req.query;
  const count = intParam(req.query.count, 1, 1, MAX_DRAW);
  if (!RARITIES.includes(rarity)) return res.status(400).json({ error: 'rareté invalide' });
  if (count === null) return res.status(400).json({ error: `count doit être entre 1 et ${MAX_DRAW}` });
  try {
    const cards = await drawCards(pool, rarity, count);
    if (cards.length === 0) return res.status(404).json({ error: 'aucune carte de cette rareté' });
    res.json(cards);
  } catch (err) { next(err); }
});

// Une carte par son code : GET /api/cards/RH-0001
app.get('/api/cards/:code', async (req, res, next) => {
  const code = req.params.code.toUpperCase();
  if (!/^[A-Z]{2}-\d{4}$/.test(code)) return res.status(400).json({ error: 'code invalide' });
  try {
    const { rows } = await pool.query(`SELECT ${CARD_SELECT} FROM cartes WHERE code = $1`, [code]);
    if (rows.length === 0) return res.status(404).json({ error: 'introuvable' });
    res.json(toApiCard(rows[0]));
  } catch (err) { next(err); }
});

/** `count` random cards of a rarity (duplicates possible). */
async function drawCards(db, rarity, count) {
  const { rows } = await db.query(`SELECT ${CARD_SELECT} FROM cartes WHERE rarete = $1`, [LABEL_FROM_RARITY[rarity]]);
  if (rows.length === 0) return [];
  return Array.from({ length: count }, () => toApiCard(rows[Math.floor(Math.random() * rows.length)]));
}

// =====================================================================
// Comptes : inscription, connexion, déconnexion
// =====================================================================

// 10 tentatives par IP toutes les 15 minutes
const authLimiter = rateLimit({ max: 10, windowMs: 15 * 60 * 1000 });

// POST /api/auth/register  { pseudo, password }
app.post('/api/auth/register', authLimiter, async (req, res, next) => {
  const { pseudo, password } = req.body ?? {};
  const invalid = checkCredentials(pseudo, password);
  if (invalid) return res.status(400).json({ error: invalid });
  try {
    const taken = await pool.query('SELECT 1 FROM utilisateurs WHERE lower(pseudo) = lower($1)', [pseudo]);
    if (taken.rows.length > 0) return res.status(409).json({ error: 'ce pseudo est déjà pris' });

    const { rows } = await pool.query(
      `INSERT INTO utilisateurs (pseudo, mot_de_passe, cree_le) VALUES ($1, $2, now()) RETURNING ${USER_SELECT}`,
      [pseudo, await hashPassword(password)],
    );
    setSessionCookie(req, res, rows[0].id);
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'ce pseudo est déjà pris' });
    next(err);
  }
});

// POST /api/auth/login  { pseudo, password }
app.post('/api/auth/login', authLimiter, async (req, res, next) => {
  const { pseudo, password } = req.body ?? {};
  if (typeof pseudo !== 'string' || typeof password !== 'string' || password.length > 128) {
    return res.status(400).json({ error: 'pseudo et mot de passe requis' });
  }
  try {
    const { rows } = await pool.query(
      `SELECT ${USER_SELECT}, mot_de_passe FROM utilisateurs WHERE lower(pseudo) = lower($1) LIMIT 1`,
      [pseudo],
    );
    const user = rows[0];
    // Always verify a hash, so an unknown pseudo can't be detected by timing
    const ok = await verifyPassword(password, user?.mot_de_passe ?? DUMMY_HASH);
    if (!user || !ok) return res.status(401).json({ error: 'pseudo ou mot de passe incorrect' });

    setSessionCookie(req, res, user.id);
    const { mot_de_passe: _hash, ...publicUser } = user;
    res.json(publicUser);
  } catch (err) { next(err); }
});

// POST /api/auth/logout
app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.status(204).end();
});

// GET /api/auth/me → le joueur connecté (401 sinon)
app.get('/api/auth/me', requireUser, async (req, res, next) => {
  try {
    const { rows } = await pool.query(`SELECT ${USER_SELECT} FROM utilisateurs WHERE id = $1`, [req.userId]);
    if (rows.length === 0) {
      clearSessionCookie(req, res);
      return res.status(401).json({ error: 'non connecté' });
    }
    res.json(rows[0]);
  } catch (err) { next(err); }
});

// =====================================================================
// Tickets d'invocation du joueur connecté (voir tickets.js)
// =====================================================================

/** Runs `work(client)` inside a transaction. */
async function inTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// GET /api/me/tickets → { count, max, nextInMs, regenMinutes }
app.get('/api/me/tickets', requireUser, async (req, res, next) => {
  try {
    res.json(await inTransaction((client) => refreshTickets(client, req.userId)));
  } catch (err) { next(err); }
});

// =====================================================================
// Collection du joueur connecté
// =====================================================================

// GET /api/me/collection → [{ code, quantity, obtainedAt }]
app.get('/api/me/collection', requireUser, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT carte_code AS code, quantite AS quantity, obtenue_le AS "obtainedAt"
       FROM collection WHERE utilisateur_id = $1
       ORDER BY obtenue_le DESC`,
      [req.userId],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// POST /api/me/cards/draw  { rarity, count }  →  { cards, tickets }
// Dépense `count` tickets, tire `count` cartes de la rareté gagnée à la roulette et les ajoute
// à la collection — tout dans la même transaction (tout ou rien).
// TODO: faire aussi tourner la roue côté serveur pour que la rareté ne vienne plus du navigateur.
app.post('/api/me/cards/draw', requireUser, async (req, res, next) => {
  const { rarity, count } = req.body ?? {};
  if (!RARITIES.includes(rarity)) return res.status(400).json({ error: 'rareté invalide' });
  if (!Number.isInteger(count) || count < 1 || count > MAX_DRAW) {
    return res.status(400).json({ error: `count doit être entre 1 et ${MAX_DRAW}` });
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const tickets = await spendTickets(client, req.userId, count);
    const cards = await drawCards(client, rarity, count);
    if (cards.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'aucune carte de cette rareté' });
    }
    const copies = new Map();
    for (const card of cards) copies.set(card.code, (copies.get(card.code) ?? 0) + 1);
    for (const [code, quantity] of copies) {
      await client.query(
        `INSERT INTO collection (utilisateur_id, carte_code, quantite, obtenue_le)
         VALUES ($1, $2, $3, now())
         ON CONFLICT (utilisateur_id, carte_code)
         DO UPDATE SET quantite = collection.quantite + EXCLUDED.quantite, obtenue_le = now()`,
        [req.userId, code, quantity],
      );
    }
    await client.query('COMMIT');
    res.status(201).json({ cards, tickets });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if (err instanceof NotEnoughTickets) return res.status(409).json({ error: 'pas assez de tickets' });
    next(err);
  } finally {
    client.release();
  }
});

// =====================================================================
// Amis du joueur connecté (amitié réciproque, une ligne par paire dans `amis`)
// =====================================================================

// GET /api/me/friends → [{ id, pseudo }]
app.get('/api/me/friends', requireUser, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT u.id, u.pseudo
       FROM amis a
       JOIN utilisateurs u
         ON u.id = CASE WHEN a.utilisateur_id1 = $1 THEN a.utilisateur_id2 ELSE a.utilisateur_id1 END
       WHERE $1 IN (a.utilisateur_id1, a.utilisateur_id2)
       ORDER BY lower(u.pseudo)`,
      [req.userId],
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// POST /api/me/friends  { pseudo }
app.post('/api/me/friends', requireUser, async (req, res, next) => {
  const { pseudo } = req.body ?? {};
  if (typeof pseudo !== 'string' || !PSEUDO_RULE.test(pseudo)) return res.status(400).json({ error: 'pseudo invalide' });
  try {
    const { rows } = await pool.query('SELECT id, pseudo FROM utilisateurs WHERE lower(pseudo) = lower($1)', [pseudo]);
    const friend = rows[0];
    if (!friend) return res.status(404).json({ error: 'aucun joueur avec ce pseudo' });
    if (friend.id === req.userId) return res.status(400).json({ error: 'vous ne pouvez pas vous ajouter vous-même' });

    const existing = await pool.query(
      `SELECT 1 FROM amis
       WHERE (utilisateur_id1 = $1 AND utilisateur_id2 = $2) OR (utilisateur_id1 = $2 AND utilisateur_id2 = $1)`,
      [req.userId, friend.id],
    );
    if (existing.rows.length > 0) return res.status(409).json({ error: 'vous êtes déjà amis' });

    await pool.query('INSERT INTO amis (utilisateur_id1, utilisateur_id2) VALUES ($1, $2)', [req.userId, friend.id]);
    res.status(201).json(friend);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'vous êtes déjà amis' });
    next(err);
  }
});

// DELETE /api/me/friends/:id
app.delete('/api/me/friends/:id', requireUser, async (req, res, next) => {
  const friendId = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(friendId)) return res.status(400).json({ error: 'id invalide' });
  try {
    await pool.query(
      `DELETE FROM amis
       WHERE (utilisateur_id1 = $1 AND utilisateur_id2 = $2) OR (utilisateur_id1 = $2 AND utilisateur_id2 = $1)`,
      [req.userId, friendId],
    );
    res.status(204).end();
  } catch (err) { next(err); }
});

// =====================================================================
// Échanges de cartes entre amis (voir trades.js et db/echanges.sql)
// =====================================================================

app.use('/api/me', requireUser, tradeRoutes(pool));

// Gestion d'erreur : on ne renvoie jamais le détail technique au client
app.use((err, _req, res, _next) => {
  console.error(err.message);
  res.status(500).json({ error: 'erreur serveur' });
});

const port = Number(process.env.PORT) || 3000;
app.listen(port, '0.0.0.0', () => console.log(`API sur le port ${port}`));
