// Authentication helpers — no extra npm package needed (Node's crypto only).
//
// - Passwords are hashed with scrypt + a random salt, stored in utilisateurs.mot_de_passe as
//     scrypt$N$r$p$<salt base64>$<hash base64>
// - The session is a signed token (HMAC-SHA256) kept in an HttpOnly cookie.
//   Set SESSION_SECRET in .env (a long random string) so sessions survive restarts.

import { createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);

const SCRYPT = { N: 16384, r: 8, p: 1 };
const KEY_LENGTH = 64;

export const SESSION_COOKIE = 'mdc_session';
const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const SECRET = process.env.SESSION_SECRET || (() => {
  console.warn('SESSION_SECRET is not set in .env: using a temporary secret (everyone is logged out on restart).');
  return randomBytes(32).toString('hex');
})();

// ---------- Passwords ----------

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, KEY_LENGTH, SCRYPT);
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('base64')}$${hash.toString('base64')}`;
}

export async function verifyPassword(password, stored) {
  const parts = String(stored ?? '').split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const [, N, r, p, salt, hash] = parts;
  const expected = Buffer.from(hash, 'base64');
  const actual = await scrypt(password, Buffer.from(salt, 'base64'), expected.length, { N: +N, r: +r, p: +p });
  return timingSafeEqual(actual, expected);
}

/** A valid hash of a random password, used so that "unknown pseudo" takes as long as "wrong password". */
export const DUMMY_HASH = await hashPassword(randomBytes(16).toString('hex'));

// ---------- Session token & cookie ----------

function sign(payload) {
  return createHmac('sha256', SECRET).update(payload).digest('base64url');
}

export function createSessionToken(userId) {
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp: Date.now() + SESSION_MAX_AGE_MS })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

/** Returns the user id stored in a valid, unexpired token, or null. */
export function readSessionToken(token) {
  if (typeof token !== 'string') return null;
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return Number.isInteger(data.uid) && data.exp > Date.now() ? data.uid : null;
  } catch {
    return null;
  }
}

function readCookie(req, name) {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) return decodeURIComponent(value.join('='));
  }
  return undefined;
}

function cookieOptions(req) {
  return { httpOnly: true, sameSite: 'lax', secure: req.secure, path: '/' };
}

export function setSessionCookie(req, res, userId) {
  res.cookie(SESSION_COOKIE, createSessionToken(userId), { ...cookieOptions(req), maxAge: SESSION_MAX_AGE_MS });
}

export function clearSessionCookie(req, res) {
  res.clearCookie(SESSION_COOKIE, cookieOptions(req));
}

/** Middleware: only lets logged-in requests through, and sets req.userId. */
export function requireUser(req, res, next) {
  const userId = readSessionToken(readCookie(req, SESSION_COOKIE));
  if (userId === null) return res.status(401).json({ error: 'non connecté' });
  req.userId = userId;
  next();
}

// ---------- Brute-force protection ----------

/** Allows `max` attempts per key (e.g. IP) per window; in memory, fine for a single server. */
export function rateLimit({ max, windowMs }) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip;
    const entry = hits.get(key);
    if (!entry || entry.resetAt < now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
    } else if (++entry.count > max) {
      res.setHeader('Retry-After', Math.ceil((entry.resetAt - now) / 1000));
      return res.status(429).json({ error: 'trop de tentatives, réessayez plus tard' });
    }
    if (hits.size > 10_000) for (const [k, v] of hits) if (v.resetAt < now) hits.delete(k);
    next();
  };
}

// ---------- Validation ----------

export const PSEUDO_RULE = /^[\p{L}\p{N}_.-]{3,20}$/u;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

/** Returns an error message, or null when the credentials are well-formed. */
export function checkCredentials(pseudo, password) {
  if (typeof pseudo !== 'string' || !PSEUDO_RULE.test(pseudo)) {
    return 'pseudo invalide (3 à 20 caractères : lettres, chiffres, _ . -)';
  }
  if (typeof password !== 'string' || password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
    return `mot de passe invalide (${PASSWORD_MIN} à ${PASSWORD_MAX} caractères)`;
  }
  return null;
}
