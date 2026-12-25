'use strict';

/**
 * Auth primitives:
 * - Passwords: crypto.scryptSync(password, salt, 64), timingSafeEqual verify.
 * - Token: base64url(payload).base64url(HMAC-SHA256(payload, AUTH_SECRET))
 * - Cookie: sq_token, httpOnly, SameSite=Lax, Path=/, Max-Age 30d.
 *
 * Never return pass_hash / salt to clients — use publicUser().
 */

const crypto = require('crypto');
const config = require('./config');
const store = require('./store');

/* ------------------------------------------------------------------ */
/* Passwords                                                           */
/* ------------------------------------------------------------------ */

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return { salt, hash, pass_hash: hash };
}

function verifyPassword(password, salt, expectedHash) {
  if (!password || !salt || !expectedHash) return false;
  try {
    const actual = crypto.scryptSync(String(password), String(salt), 64);
    const expected = Buffer.from(String(expectedHash), 'hex');
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Tokens                                                              */
/* ------------------------------------------------------------------ */

function base64url(input) {
  return Buffer.from(input).toString('base64url');
}

function signPayload(payloadB64) {
  return crypto
    .createHmac('sha256', config.authSecret)
    .update(payloadB64)
    .digest('base64url');
}

/** Sign an arbitrary payload object. Adds iat/exp (30d) if absent. */
function signToken(payload) {
  const now = Math.floor(Date.now() / 1000);
  const body = {
    ...payload,
    iat: payload.iat || now,
    exp: payload.exp || now + config.tokenMaxAgeSeconds,
  };
  const payloadB64 = base64url(JSON.stringify(body));
  return `${payloadB64}.${signPayload(payloadB64)}`;
}

function createTokenForUser(user) {
  return signToken({ sub: user.id, email: user.email });
}

/** Returns the payload if the signature is valid and not expired, else null. */
function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, signature] = parts;
  if (!payloadB64 || !signature) return null;

  const expected = signPayload(payloadB64);
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  let payload;
  try {
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (!payload || typeof payload !== 'object') return null;
  if (payload.exp && Math.floor(Date.now() / 1000) >= payload.exp) return null;
  return payload;
}

/* ------------------------------------------------------------------ */
/* Cookies                                                             */
/* ------------------------------------------------------------------ */

function parseCookies(req) {
  const header = (req && req.headers && req.headers.cookie) || '';
  const out = {};
  for (const part of String(header).split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(value);
      } catch {
        out[key] = value;
      }
    }
  }
  return out;
}

function isSecureContext() {
  return Boolean(process.env.VERCEL) || process.env.NODE_ENV === 'production';
}

function setAuthCookie(res, token) {
  const parts = [
    `${config.cookieName}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${config.tokenMaxAgeSeconds}`,
  ];
  if (isSecureContext()) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearAuthCookie(res) {
  const parts = [
    `${config.cookieName}=`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
  ];
  if (isSecureContext()) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function getTokenFromReq(req) {
  return parseCookies(req)[config.cookieName] || null;
}

/* ------------------------------------------------------------------ */
/* Helpers for handlers                                                */
/* ------------------------------------------------------------------ */

/**
 * Resolve the authenticated user from the request cookie.
 * Returns the full internal user record, or null if unauthenticated.
 * Handlers must respond with publicUser(user), never the raw record.
 */
async function requireUser(req) {
  const payload = verifyToken(getTokenFromReq(req));
  if (!payload || !payload.sub) return null;
  const user = await store.getUserById(payload.sub);
  return user || null;
}

/** Safe client-facing user shape — never includes hash/salt. */
function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name || '',
    email: user.email,
    plan: user.plan || 'free',
  };
}

function isValidEmail(email) {
  return (
    typeof email === 'string' &&
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

/** Parse req.body whether the adapter gave an object, string, or nothing. */
function parseBody(req) {
  if (!req || req.body == null) return {};
  if (typeof req.body === 'string') {
    if (!req.body.trim()) return {};
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  if (Buffer.isBuffer(req.body)) {
    try {
      const parsed = JSON.parse(req.body.toString('utf8'));
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  return typeof req.body === 'object' ? req.body : {};
}

function defaultState() {
  return {
    profile: { businessName:'', ownerName:'', phone:'', email:'', gstin:'', address:'', city:'', logo:'', trade:'interior', upiId:'', bankDetails:'', terms:'50% advance to start. Balance on completion. Prices valid as mentioned.' },
    clients: [], catalogue: [], quotes: [], invoices: [], notifications: [],
    counters: { quote: 0, invoice: 0 },
    settings: { theme:'dark', followups:true },
    waitlist: null,
  };
}

module.exports = {
  hashPassword,
  verifyPassword,
  signToken,
  createTokenForUser,
  verifyToken,
  parseCookies,
  setAuthCookie,
  clearAuthCookie,
  getTokenFromReq,
  requireUser,
  publicUser,
  isValidEmail,
  normalizeEmail,
  parseBody,
  defaultState,
};
