// Card exchanges between friends (tables `echanges` + `echange_cartes`, see db/echanges.sql).
//
// Flow: a player sends an offer to a friend (cards they give + cards they want);
// the friend accepts or declines; the sender can cancel while it's pending.
// An offer not answered within TRADE_LIFETIME_HOURS (default 48 h) expires on its own: it is
// marked 'expiree' the next time anyone reads or acts on offers (no scheduled job needed).
// Ownership is checked when the offer is made AND again, under lock, when it's accepted.
//
// Mounted under /api/me (logged-in players only):
//   GET  /friends/:id/collection   a friend's cards (to choose what to ask for)
//   GET  /trades                   my pending offers + the last 30 days
//   POST /trades                   { friendId, offered: [{code, quantity}], requested: [{code, quantity}] }
//   POST /trades/:id/accept        (receiver)
//   POST /trades/:id/decline       (receiver)
//   POST /trades/:id/cancel        (sender)

import express from 'express';

const STATUS_FROM_DB = {
  en_attente: 'pending',
  acceptee: 'accepted',
  refusee: 'declined',
  annulee: 'cancelled',
  expiree: 'expired',
};

/** How long an offer stays open. Can be changed with TRADE_LIFETIME_HOURS in .env. */
const LIFETIME_SECONDS = Math.round((Number(process.env.TRADE_LIFETIME_HOURS) || 48) * 3600);
/** SQL interval built from a query parameter holding LIFETIME_SECONDS, e.g. lifetime('$2'). */
const lifetime = (param) => `make_interval(secs => ${param}::float8)`;

const MAX_LINES_PER_SIDE = 30;
const MAX_CARDS_PER_SIDE = 100;
const MAX_PENDING_SENT = 20;
const CARD_CODE = /^[A-Z]{2}-\d{4}$/;

/** [{code, quantity}] → Map(code → quantity), or null if malformed. Duplicates are merged. */
function parseSide(list) {
  if (list === undefined) return new Map();
  if (!Array.isArray(list) || list.length > MAX_LINES_PER_SIDE) return null;
  const cards = new Map();
  let total = 0;
  for (const item of list) {
    const code = typeof item?.code === 'string' ? item.code.toUpperCase() : '';
    const quantity = item?.quantity;
    if (!CARD_CODE.test(code) || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_CARDS_PER_SIDE) return null;
    cards.set(code, (cards.get(code) ?? 0) + quantity);
    total += quantity;
  }
  return total <= MAX_CARDS_PER_SIDE ? cards : null;
}

async function areFriends(db, a, b) {
  const { rows } = await db.query(
    `SELECT 1 FROM amis
     WHERE (utilisateur_id1 = $1 AND utilisateur_id2 = $2) OR (utilisateur_id1 = $2 AND utilisateur_id2 = $1)`,
    [a, b],
  );
  return rows.length > 0;
}

/**
 * Marks every pending offer older than the lifetime as expired.
 * Its "answered" date is set to the moment it actually expired.
 */
async function expireOldTrades(db) {
  await db.query(
    `UPDATE echanges
     SET statut = 'expiree', repondu_le = cree_le + ${lifetime('$1')}
     WHERE statut = 'en_attente' AND cree_le <= now() - ${lifetime('$1')}`,
    [LIFETIME_SECONDS],
  );
}

/** Codes of `wanted` that the player doesn't own in sufficient quantity. `lock` = FOR UPDATE (inside a transaction). */
async function missingCards(db, userId, wanted, lock = false) {
  if (wanted.size === 0) return [];
  const { rows } = await db.query(
    `SELECT carte_code, quantite FROM collection
     WHERE utilisateur_id = $1 AND carte_code = ANY($2::text[])${lock ? ' FOR UPDATE' : ''}`,
    [userId, [...wanted.keys()]],
  );
  const owned = new Map(rows.map((r) => [r.carte_code, r.quantite]));
  return [...wanted].filter(([code, quantity]) => (owned.get(code) ?? 0) < quantity).map(([code]) => code);
}

class TradeConflict extends Error {}

/**
 * Moves `quantity` copies of a card from one player to another (inside a transaction).
 * collection.quantite must stay > 0 (CHECK constraint): giving the last copies deletes the row
 * instead of setting it to 0.
 */
async function moveCard(db, fromId, toId, code, quantity) {
  const lastCopies = await db.query(
    `DELETE FROM collection WHERE utilisateur_id = $1 AND carte_code = $2 AND quantite = $3`,
    [fromId, code, quantity],
  );
  if (lastCopies.rowCount !== 1) {
    const taken = await db.query(
      `UPDATE collection SET quantite = quantite - $3
       WHERE utilisateur_id = $1 AND carte_code = $2 AND quantite > $3`,
      [fromId, code, quantity],
    );
    if (taken.rowCount !== 1) throw new TradeConflict(code);
  }
  await db.query(
    `INSERT INTO collection (utilisateur_id, carte_code, quantite, obtenue_le)
     VALUES ($1, $2, $3, now())
     ON CONFLICT (utilisateur_id, carte_code)
     DO UPDATE SET quantite = collection.quantite + EXCLUDED.quantite, obtenue_le = now()`,
    [toId, code, quantity],
  );
}

/** The player's trades (pending ones + those of the last 30 days), newest first. */
async function loadTrades(db, userId) {
  await expireOldTrades(db);
  const { rows: trades } = await db.query(
    `SELECT e.id, e.statut, e.cree_le AS "createdAt", e.repondu_le AS "respondedAt",
            e.proposeur_id AS "fromId", p.pseudo AS "fromPseudo",
            e.destinataire_id AS "toId", d.pseudo AS "toPseudo",
            e.cree_le + ${lifetime('$2')} AS "expiresAt"
     FROM echanges e
     JOIN utilisateurs p ON p.id = e.proposeur_id
     JOIN utilisateurs d ON d.id = e.destinataire_id
     WHERE $1 IN (e.proposeur_id, e.destinataire_id)
       AND (e.statut = 'en_attente' OR e.cree_le > now() - interval '30 days')
     ORDER BY e.cree_le DESC
     LIMIT 100`,
    [userId, LIFETIME_SECONDS],
  );
  if (trades.length === 0) return [];
  const { rows: lines } = await db.query(
    `SELECT echange_id AS "tradeId", donneur_id AS "giverId", carte_code AS code, quantite AS quantity
     FROM echange_cartes WHERE echange_id = ANY($1::int[])
     ORDER BY carte_code`,
    [trades.map((t) => t.id)],
  );
  return trades.map((t) => {
    const own = lines.filter((l) => l.tradeId === t.id);
    const side = (giverId) => own.filter((l) => l.giverId === giverId).map(({ code, quantity }) => ({ code, quantity }));
    return {
      id: t.id,
      status: STATUS_FROM_DB[t.statut] ?? t.statut,
      createdAt: t.createdAt,
      respondedAt: t.respondedAt,
      expiresAt: t.expiresAt, // when a pending offer will expire
      from: { id: t.fromId, pseudo: t.fromPseudo },
      to: { id: t.toId, pseudo: t.toPseudo },
      offered: side(t.fromId), // cards the sender gives
      requested: side(t.toId), // cards the sender wants in return
    };
  });
}

export function tradeRoutes(pool) {
  const router = express.Router();

  // A friend's collection, to pick the cards to ask for
  router.get('/friends/:id/collection', async (req, res, next) => {
    const friendId = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(friendId)) return res.status(400).json({ error: 'id invalide' });
    try {
      if (!(await areFriends(pool, req.userId, friendId))) return res.status(403).json({ error: 'ce joueur ne fait pas partie de vos amis' });
      const { rows } = await pool.query(
        `SELECT carte_code AS code, quantite AS quantity, obtenue_le AS "obtainedAt"
         FROM collection WHERE utilisateur_id = $1 AND quantite > 0
         ORDER BY carte_code`,
        [friendId],
      );
      res.json(rows);
    } catch (err) { next(err); }
  });

  router.get('/trades', async (req, res, next) => {
    try {
      res.json(await loadTrades(pool, req.userId));
    } catch (err) { next(err); }
  });

  // Make an offer
  router.post('/trades', async (req, res, next) => {
    const { friendId } = req.body ?? {};
    const offered = parseSide(req.body?.offered);
    const requested = parseSide(req.body?.requested);
    if (!Number.isInteger(friendId) || friendId === req.userId) return res.status(400).json({ error: 'ami invalide' });
    if (!offered || !requested) return res.status(400).json({ error: 'liste de cartes invalide' });
    if (offered.size + requested.size === 0) return res.status(400).json({ error: 'choisissez au moins une carte' });

    try {
      if (!(await areFriends(pool, req.userId, friendId))) return res.status(403).json({ error: 'vous ne pouvez échanger qu’avec vos amis' });

      await expireOldTrades(pool);
      const { rows: [{ count }] } = await pool.query(
        `SELECT count(*)::int AS count FROM echanges WHERE proposeur_id = $1 AND statut = 'en_attente'`,
        [req.userId],
      );
      if (count >= MAX_PENDING_SENT) return res.status(409).json({ error: `vous avez déjà ${MAX_PENDING_SENT} offres en attente` });

      if ((await missingCards(pool, req.userId, offered)).length > 0) {
        return res.status(409).json({ error: 'vous ne possédez pas toutes les cartes proposées' });
      }
      if ((await missingCards(pool, friendId, requested)).length > 0) {
        return res.status(409).json({ error: 'votre ami ne possède pas toutes les cartes demandées' });
      }
    } catch (err) { return next(err); }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows: [{ id }] } = await client.query(
        'INSERT INTO echanges (proposeur_id, destinataire_id) VALUES ($1, $2) RETURNING id',
        [req.userId, friendId],
      );
      for (const [giverId, cards] of [[req.userId, offered], [friendId, requested]]) {
        for (const [code, quantity] of cards) {
          await client.query(
            'INSERT INTO echange_cartes (echange_id, donneur_id, carte_code, quantite) VALUES ($1, $2, $3, $4)',
            [id, giverId, code, quantity],
          );
        }
      }
      await client.query('COMMIT');
      res.status(201).json({ id, status: 'pending', lifetimeHours: LIFETIME_SECONDS / 3600 });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      next(err);
    } finally {
      client.release();
    }
  });

  // Accept an offer received: all cards move in one transaction, or nothing does
  router.post('/trades/:id/accept', async (req, res, next) => {
    const tradeId = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(tradeId)) return res.status(400).json({ error: 'id invalide' });

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows: [trade] } = await client.query(
        `SELECT proposeur_id, destinataire_id, statut,
                cree_le <= now() - ${lifetime('$2')} AS too_old
         FROM echanges WHERE id = $1 FOR UPDATE`,
        [tradeId, LIFETIME_SECONDS],
      );
      if (!trade || trade.destinataire_id !== req.userId) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'échange introuvable' });
      }
      if (trade.statut !== 'en_attente') {
        await client.query('ROLLBACK');
        return res.status(409).json({ error: 'cet échange a déjà été traité' });
      }

      const close = async (statut) =>
        client.query(`UPDATE echanges SET statut = $2, repondu_le = now() WHERE id = $1`, [tradeId, statut]);

      if (trade.too_old) {
        await close('expiree');
        await client.query('COMMIT');
        return res.status(409).json({ error: 'cette offre a expiré' });
      }

      if (!(await areFriends(client, trade.proposeur_id, trade.destinataire_id))) {
        await close('annulee');
        await client.query('COMMIT');
        return res.status(409).json({ error: 'vous n’êtes plus amis : l’échange a été annulé' });
      }

      const { rows: lines } = await client.query(
        `SELECT donneur_id, carte_code, quantite FROM echange_cartes WHERE echange_id = $1`,
        [tradeId],
      );
      const wantedFrom = (giverId) => new Map(lines.filter((l) => l.donneur_id === giverId).map((l) => [l.carte_code, l.quantite]));
      // Lock both players' cards, always in the same order (lowest id first) to avoid deadlocks
      const players = [trade.proposeur_id, trade.destinataire_id].sort((a, b) => a - b);
      let missing = false;
      for (const playerId of players) {
        if ((await missingCards(client, playerId, wantedFrom(playerId), true)).length > 0) missing = true;
      }
      if (missing) {
        await close('expiree');
        await client.query('COMMIT');
        return res.status(409).json({ error: 'certaines cartes ne sont plus disponibles : l’échange a expiré' });
      }

      for (const line of lines) {
        const receiverId = line.donneur_id === trade.proposeur_id ? trade.destinataire_id : trade.proposeur_id;
        await moveCard(client, line.donneur_id, receiverId, line.carte_code, line.quantite);
      }
      await close('acceptee');
      await client.query('COMMIT');
      res.json({ id: tradeId, status: 'accepted' });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      if (err instanceof TradeConflict) return res.status(409).json({ error: 'certaines cartes ne sont plus disponibles' });
      next(err);
    } finally {
      client.release();
    }
  });

  // Decline (receiver) or cancel (sender) a pending offer
  for (const [action, role, statut, status] of [
    ['decline', 'destinataire_id', 'refusee', 'declined'],
    ['cancel', 'proposeur_id', 'annulee', 'cancelled'],
  ]) {
    router.post(`/trades/:id/${action}`, async (req, res, next) => {
      const tradeId = Number.parseInt(req.params.id, 10);
      if (!Number.isInteger(tradeId)) return res.status(400).json({ error: 'id invalide' });
      try {
        await expireOldTrades(pool);
        const { rows } = await pool.query(
          `UPDATE echanges SET statut = $3, repondu_le = now()
           WHERE id = $1 AND ${role} = $2 AND statut = 'en_attente'
           RETURNING id`,
          [tradeId, req.userId, statut],
        );
        if (rows.length === 0) return res.status(404).json({ error: 'échange introuvable, déjà traité ou expiré' });
        res.json({ id: tradeId, status });
      } catch (err) { next(err); }
    });
  }

  return router;
}
