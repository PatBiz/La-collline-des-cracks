// Summon tickets, one counter per account (columns utilisateurs.tickets and utilisateurs.tickets_depuis).
//
// - A new account starts full (TICKET_MAX).
// - Below the maximum, one ticket comes back every TICKET_REGEN_MINUTES (120 by default).
//   tickets_depuis = when the current regeneration period started.
// - The server computes regeneration itself (with the database clock), so the count is the same
//   on every browser and can't be changed from the browser.
//
// All functions take a client already inside a transaction (BEGIN … COMMIT).

export const TICKET_MAX = Number(process.env.TICKET_MAX) || 5;
const REGEN_SECONDS = Math.max(1, Math.round((Number(process.env.TICKET_REGEN_MINUTES) || 120) * 60));

export class NotEnoughTickets extends Error {}

/**
 * Reads (and locks) the player's tickets, adding those regenerated since last time.
 * Returns { count, max, nextInMs } — nextInMs is null when full.
 */
export async function refreshTickets(db, userId) {
  const { rows: [row] } = await db.query(
    `SELECT tickets, EXTRACT(EPOCH FROM (now()::timestamp - tickets_depuis))::float8 AS elapsed
     FROM utilisateurs WHERE id = $1 FOR UPDATE`,
    [userId],
  );
  if (!row) throw new Error('utilisateur introuvable');

  let count = row.tickets;
  let elapsed = Math.max(0, row.elapsed);
  if (count < TICKET_MAX) {
    const gained = Math.floor(elapsed / REGEN_SECONDS);
    if (gained > 0) {
      count = Math.min(TICKET_MAX, count + gained);
      if (count >= TICKET_MAX) {
        await db.query(`UPDATE utilisateurs SET tickets = $2, tickets_depuis = now()::timestamp WHERE id = $1`, [userId, count]);
      } else {
        // keep the time already spent towards the next ticket
        await db.query(
          `UPDATE utilisateurs SET tickets = $2, tickets_depuis = tickets_depuis + make_interval(secs => $3::float8) WHERE id = $1`,
          [userId, count, gained * REGEN_SECONDS],
        );
        elapsed -= gained * REGEN_SECONDS;
      }
    }
  }
  const nextInMs = count >= TICKET_MAX ? null : Math.max(0, Math.round((REGEN_SECONDS - elapsed) * 1000));
  return { count, max: TICKET_MAX, nextInMs, regenMinutes: REGEN_SECONDS / 60 };
}

/** Takes `amount` tickets, or throws NotEnoughTickets. Returns the new state. */
export async function spendTickets(db, userId, amount) {
  const before = await refreshTickets(db, userId);
  if (before.count < amount) throw new NotEnoughTickets();
  // Spending while full starts the regeneration countdown now
  await db.query(
    `UPDATE utilisateurs
     SET tickets = tickets - $2,
         tickets_depuis = CASE WHEN tickets >= $3 THEN now()::timestamp ELSE tickets_depuis END
     WHERE id = $1`,
    [userId, amount, TICKET_MAX],
  );
  return refreshTickets(db, userId);
}

/** Gives tickets (e.g. battle rewards). Can go above the maximum. */
export async function grantTickets(db, userId, amount) {
  await db.query(`UPDATE utilisateurs SET tickets = tickets + $2 WHERE id = $1`, [userId, amount]);
  return refreshTickets(db, userId);
}
