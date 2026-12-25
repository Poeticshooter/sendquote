'use strict';

/**
 * POST /api/auth
 *   {action:"signup", name?, email, password} -> {user:{id,name,email,plan}} + Set-Cookie
 *   {action:"login", email, password}         -> {user:{id,name,email,plan}} + Set-Cookie
 *   {action:"logout"}                          -> {ok:true} + clear cookie
 * Errors: 400 / 401 / 409 {error}
 */

const crypto = require('crypto');
const store = require('../lib/store');
const {
  hashPassword,
  verifyPassword,
  createTokenForUser,
  setAuthCookie,
  clearAuthCookie,
  publicUser,
  isValidEmail,
  normalizeEmail,
  parseBody,
  defaultState,
} = require('../lib/auth');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  try {
    const body = parseBody(req);
    const action = body.action;

    if (action === 'logout') {
      clearAuthCookie(res);
      return res.status(200).json({ ok: true });
    }

    if (action !== 'signup' && action !== 'login') {
      return res.status(400).json({ error: 'invalid_action' });
    }

    const email = normalizeEmail(body.email);
    const password = body.password;

    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'invalid_email' });
    }
    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ error: 'password_too_short' });
    }
    if (password.length > 256) {
      return res.status(400).json({ error: 'password_too_long' });
    }

    if (action === 'signup') {
      const existing = await store.getUserByEmail(email);
      if (existing) {
        return res.status(409).json({ error: 'email_already_registered' });
      }

      let name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';
      if (!name) name = email.split('@')[0];

      const { salt, pass_hash } = hashPassword(password);
      let user;
      try {
        user = await store.createUser({
          id: crypto.randomUUID(),
          email,
          name,
          pass_hash,
          salt,
          plan: 'free',
          state: defaultState(),
          push_sub: null,
          razorpay_sub: null,
        });
      } catch (err) {
        if (err && err.code === 'DUPLICATE_EMAIL') {
          return res.status(409).json({ error: 'email_already_registered' });
        }
        throw err;
      }

      setAuthCookie(res, createTokenForUser(user));
      return res.status(200).json({ user: publicUser(user) });
    }

    // login
    const user = await store.getUserByEmail(email);
    if (!user || !verifyPassword(password, user.salt, user.pass_hash)) {
      return res.status(401).json({ error: 'invalid_credentials' });
    }

    setAuthCookie(res, createTokenForUser(user));
    return res.status(200).json({ user: publicUser(user) });
  } catch (err) {
    console.error('[sendquote] /api/auth error:', err);
    return res.status(500).json({ error: 'server_error' });
  }
};
