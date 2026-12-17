import crypto from 'node:crypto';
import { HttpError } from './utils.js';

// Parol: scrypt (tuz bilan). Bazada faqat "tuz:xesh" saqlanadi.
const KEYLEN = 64;

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, KEYLEN).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, hash] = String(stored).split(':');
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  const actual = crypto.scryptSync(password, salt, expected.length);
  return crypto.timingSafeEqual(expected, actual);
}

// Token: JWT (HS256), tashqi kutubxonasiz
const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
const sign = (data, secret) => crypto.createHmac('sha256', secret).update(data).digest('base64url');

export function createToken(payload, secret, ttlSeconds = 7 * 24 * 3600) {
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: 'HS256', typ: 'JWT' });
  const body = b64({ ...payload, iat: now, exp: now + ttlSeconds });
  return `${head}.${body}.${sign(`${head}.${body}`, secret)}`;
}

export function verifyToken(token, secret) {
  const parts = String(token).split('.');
  if (parts.length !== 3) throw new HttpError(401, 'Token noto\'g\'ri');
  const [head, body, sig] = parts;
  const expected = Buffer.from(sign(`${head}.${body}`, secret));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) {
    throw new HttpError(401, 'Token noto\'g\'ri');
  }
  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString());
  } catch {
    throw new HttpError(401, 'Token noto\'g\'ri');
  }
  if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
    throw new HttpError(401, 'Sessiya muddati tugagan, qayta kiring');
  }
  return payload;
}
