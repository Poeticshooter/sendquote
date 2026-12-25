'use strict';

/**
 * User store.
 *
 * - If DATABASE_URL is set: Postgres via lazily-required `pg` Pool.
 *   Table `sendquote_users` is auto-created on first use.
 * - Otherwise: JSON file store.
 *     Vercel  -> /tmp/sendquote-db.json
 *     Local   -> ./data/db.json (relative to project root)
 *   File writes are synchronous read-modify-write, which serializes
 *   writes within a single process.
 *
 * Internal user shape (mirrors DB columns):
 *   { id, email, name, pass_hash, salt, plan, state, push_sub,
 *     razorpay_sub, created_at }
 *
 * All exported functions are async.
 */

const fs = require('fs');
const path = require('path');
const config = require('./config');

const UPDATABLE_FIELDS = [
  'name',
  'email',
  'pass_hash',
  'salt',
  'plan',
  'state',
  'push_sub',
  'razorpay_sub',
];

function dbMode() {
  if (config.supabaseUrl && config.supabaseServiceKey) return 'supabase';
  if (config.databaseUrl) return 'postgres';
  if (process.env.BLOB_READ_WRITE_TOKEN) return 'blob';
  return 'file';
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function duplicateEmailError() {
  const err = new Error('email_already_registered');
  err.code = 'DUPLICATE_EMAIL';
  err.status = 409;
  return err;
}

/* ------------------------------------------------------------------ */
/* JSON file store                                                     */
/* ------------------------------------------------------------------ */

function filePath() {
  if (process.env.SENDQUOTE_DB_FILE) return process.env.SENDQUOTE_DB_FILE;
  if (process.env.VERCEL) return '/tmp/sendquote-db.json';
  return path.join(__dirname, '..', 'data', 'db.json');
}

function readFileDb() {
  const file = filePath();
  try {
    const raw = fs.readFileSync(file, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.users)) return parsed;
    return { users: [] };
  } catch (err) {
    if (err && err.code === 'ENOENT') return { users: [] };
    if (err instanceof SyntaxError) return { users: [] };
    throw err;
  }
}

function writeFileDb(db) {
  const file = filePath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // Write to a temp file then rename for a simple atomic replace.
  const tmp = `${file}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}

const fileStore = {
  async getUserByEmail(email) {
    const target = normalizeEmail(email);
    return readFileDb().users.find((u) => normalizeEmail(u.email) === target) || null;
  },
  async getUserById(id) {
    return readFileDb().users.find((u) => u.id === id) || null;
  },
  async createUser(user) {
    const db = readFileDb();
    const email = normalizeEmail(user.email);
    if (db.users.some((u) => normalizeEmail(u.email) === email)) {
      throw duplicateEmailError();
    }
    const record = {
      id: user.id,
      email,
      name: user.name || '',
      pass_hash: user.pass_hash,
      salt: user.salt,
      plan: user.plan || 'free',
      state: user.state != null ? user.state : null,
      push_sub: user.push_sub != null ? user.push_sub : null,
      razorpay_sub: user.razorpay_sub || null,
      created_at: user.created_at || new Date().toISOString(),
    };
    db.users.push(record);
    writeFileDb(db);
    return record;
  },
  async updateUser(id, patch) {
    const db = readFileDb();
    const record = db.users.find((u) => u.id === id);
    if (!record) return null;
    for (const field of UPDATABLE_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(patch, field)) {
        record[field] = field === 'email' ? normalizeEmail(patch[field]) : patch[field];
      }
    }
    writeFileDb(db);
    return record;
  },
  async findByRazorpaySub(subId) {
    if (!subId) return null;
    return readFileDb().users.find((u) => u.razorpay_sub === subId) || null;
  },
  async allUsers() { return readFileDb().users; },
};


/* ------------------------------------------------------------------ */
/* Vercel Blob store (private JSON document; MVP persistence)          */
/* One private blob `sendquote-db.json` holds {users:[...]}.         */
/* Works across serverless instances, unlike the /tmp file store.     */
/* Migrate to Postgres (DATABASE_URL) when user count grows — the     */
/* whole-document read-modify-write is not built for heavy concurrency*/
/* ------------------------------------------------------------------ */

const BLOB_PATH = 'sendquote-db.json';

async function readBlobDb() {
  const { get } = require('@vercel/blob');
  try {
    const result = await get(BLOB_PATH, { access: 'private', useCache: false });
    if (!result || !result.stream) return { users: [] };
    const text = await new Response(result.stream).text();
    const parsed = JSON.parse(text);
    if (parsed && Array.isArray(parsed.users)) return parsed;
    return { users: [] };
  } catch (err) {
    if (err && /not.?found/i.test(String(err.message || err))) return { users: [] };
    throw err;
  }
}

async function writeBlobDb(db) {
  const { put } = require('@vercel/blob');
  await put(BLOB_PATH, JSON.stringify(db), {
    access: 'private',
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: 'application/json',
    cacheControlMaxAge: 0,
  });
}

function docStore(readDb, writeDb) {
  return {
    async getUserByEmail(email) {
      const target = normalizeEmail(email);
      return (await readDb()).users.find((u) => normalizeEmail(u.email) === target) || null;
    },
    async getUserById(id) {
      for (let i = 0; i < 4; i++) {
        const u = (await readDb()).users.find((x) => x.id === id);
        if (u) return u;
        await new Promise(r => setTimeout(r, 700));
      }
      return null;
    },
    async createUser(user) {
      const db = await readDb();
      const email = normalizeEmail(user.email);
      if (db.users.some((u) => normalizeEmail(u.email) === email)) throw duplicateEmailError();
      const record = {
        id: user.id, email, name: user.name || '',
        pass_hash: user.pass_hash, salt: user.salt,
        plan: user.plan || 'free',
        state: user.state != null ? user.state : null,
        push_sub: user.push_sub != null ? user.push_sub : null,
        razorpay_sub: user.razorpay_sub || null,
        created_at: user.created_at || new Date().toISOString(),
      };
      db.users.push(record);
      await writeDb(db);
      return record;
    },
    async updateUser(id, patch) {
      const db = await readDb();
      const record = db.users.find((u) => u.id === id);
      if (!record) return null;
      for (const field of UPDATABLE_FIELDS) {
        if (Object.prototype.hasOwnProperty.call(patch, field)) {
          record[field] = field === 'email' ? normalizeEmail(patch[field])
            : field === 'state' ? mergeState(record[field], patch[field]) : patch[field];
        }
      }
      await writeDb(db);
      return record;
    },
    async findByRazorpaySub(subId) {
      if (!subId) return null;
      return (await readDb()).users.find((u) => u.razorpay_sub === subId) || null;
    },
    async allUsers() { return (await readDb()).users; },
  };
}


/* Merge state on write: Blob reads can be briefly stale across regions, so a
   public view/accept must never erase tracking written seconds earlier. */
function mergeState(fresh, incoming) {
  if (!fresh || !incoming || typeof fresh !== 'object' || typeof incoming !== 'object') return incoming;
  const out = { ...fresh, ...incoming };
  const byId = new Map();
  for (const q of fresh.quotes || []) byId.set(q.id, q);
  for (const q of incoming.quotes || []) {
    const old = byId.get(q.id);
    if (!old) { byId.set(q.id, q); continue; }
    const views = [...(old.views || [])];
    for (const v of q.views || []) if (!views.some(x => x.at === v.at && x.device === v.device)) views.push(v);
    const events = [...(old.events || [])];
    for (const e of q.events || []) if (!events.some(x => x.at === e.at && x.type === e.type)) events.push(e);
    const rank = { draft:0, sent:1, viewed:2, changes_requested:3, expired:3, rejected:4, accepted:5 };
    const newer = String(q.updatedAt||'') >= String(old.updatedAt||'') ? q : old;
    byId.set(q.id, { ...old, ...newer, views, events,
      status: (rank[q.status]||0) >= (rank[old.status]||0) ? q.status : old.status,
      lastViewedAt: [old.lastViewedAt, q.lastViewedAt].filter(Boolean).sort().pop() || null,
      acceptedAt: q.acceptedAt || old.acceptedAt || null,
      paymentLink: q.paymentLink || old.paymentLink || null,
      followupsSent: [...new Set([...(old.followupsSent||[]), ...(q.followupsSent||[])])] });
  }
  out.quotes = [...byId.values()].sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
  const nById = new Map();
  for (const n of [...(incoming.notifications||[]), ...(fresh.notifications||[])]) if (!nById.has(n.id)) nById.set(n.id, n);
  out.notifications = [...nById.values()].sort((a,b)=>String(b.at).localeCompare(String(a.at))).slice(0,100);
  return out;
}

const blobStore = docStore(readBlobDb, writeBlobDb);

/* ------------------------------------------------------------------ */
/* Postgres store (pg required lazily)                                 */
/* ------------------------------------------------------------------ */

let pool = null;
let tableReady = null;

function getPool() {
  if (!pool) {
    // Lazy require so the file store / other routes never need `pg`.
    const { Pool } = require('pg');
    pool = new Pool({
      connectionString: config.databaseUrl,
      // Managed Postgres (Neon/Supabase/Vercel) typically requires SSL.
      ssl:
        process.env.PGSSLMODE === 'disable'
          ? false
          : { rejectUnauthorized: false },
    });
  }
  return pool;
}

function ensureTable() {
  if (!tableReady) {
    tableReady = getPool()
      .query(
        `CREATE TABLE IF NOT EXISTS sendquote_users (
           id text PRIMARY KEY,
           email text UNIQUE NOT NULL,
           name text,
           pass_hash text,
           salt text,
           plan text DEFAULT 'free',
           state jsonb,
           push_sub jsonb,
           razorpay_sub text,
           created_at timestamptz DEFAULT now()
         )`
      )
      .catch((err) => {
        tableReady = null; // allow retry on next call
        throw err;
      });
  }
  return tableReady;
}

async function pgQuery(text, params) {
  await ensureTable();
  return getPool().query(text, params);
}

const pgStore = {
  async getUserByEmail(email) {
    const { rows } = await pgQuery(
      'SELECT * FROM sendquote_users WHERE email = $1 LIMIT 1',
      [normalizeEmail(email)]
    );
    return rows[0] || null;
  },
  async getUserById(id) {
    const { rows } = await pgQuery(
      'SELECT * FROM sendquote_users WHERE id = $1 LIMIT 1',
      [id]
    );
    return rows[0] || null;
  },
  async createUser(user) {
    try {
      const { rows } = await pgQuery(
        `INSERT INTO sendquote_users
           (id, email, name, pass_hash, salt, plan, state, push_sub, razorpay_sub)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING *`,
        [
          user.id,
          normalizeEmail(user.email),
          user.name || '',
          user.pass_hash,
          user.salt,
          user.plan || 'free',
          user.state != null ? JSON.stringify(user.state) : null,
          user.push_sub != null ? JSON.stringify(user.push_sub) : null,
          user.razorpay_sub || null,
        ]
      );
      return rows[0];
    } catch (err) {
      if (err && err.code === '23505') throw duplicateEmailError();
      throw err;
    }
  },
  async updateUser(id, patch) {
    const sets = [];
    const values = [];
    for (const field of UPDATABLE_FIELDS) {
      if (!Object.prototype.hasOwnProperty.call(patch, field)) continue;
      let value = patch[field];
      if (field === 'email') value = normalizeEmail(value);
      if ((field === 'state' || field === 'push_sub') && value != null) {
        value = JSON.stringify(value);
      }
      values.push(value);
      sets.push(`${field} = $${values.length}`);
    }
    if (sets.length === 0) return pgStore.getUserById(id);
    values.push(id);
    const { rows } = await pgQuery(
      `UPDATE sendquote_users SET ${sets.join(', ')}
       WHERE id = $${values.length} RETURNING *`,
      values
    );
    return rows[0] || null;
  },
  async findByRazorpaySub(subId) {
    if (!subId) return null;
    const { rows } = await pgQuery(
      'SELECT * FROM sendquote_users WHERE razorpay_sub = $1 LIMIT 1',
      [subId]
    );
    return rows[0] || null;
  },
  async allUsers() {
    const { rows } = await pgQuery('SELECT * FROM sendquote_users', []);
    return rows;
  },
};

/* ------------------------------------------------------------------ */


/* Supabase Postgres via PostgREST (service role, RLS bypass server-side only).
   Real tables: sendquote_v2_users. Strongly consistent — primary mode. */
async function supaFetch(path, opts = {}) {
  const r = await fetch(`${config.supabaseUrl}/rest/v1/${path}`, {
    ...opts,
    headers: {
      apikey: config.supabaseServiceKey,
      Authorization: `Bearer ${config.supabaseServiceKey}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...(opts.headers || {}),
    },
  });
  const text = await r.text();
  let data = null; try { data = text ? JSON.parse(text) : null; } catch {}
  if (!r.ok) {
    if (r.status === 409 || (data && data.code === '23505')) throw duplicateEmailError();
    throw new Error('supabase_error_' + r.status + ' ' + (data && data.message || ''));
  }
  return data;
}
const supaStore = {
  async getUserByEmail(email) {
    const rows = await supaFetch(`sendquote_v2_users?email=eq.${encodeURIComponent(normalizeEmail(email))}&select=*&limit=1`);
    return rows && rows[0] || null;
  },
  async getUserById(id) {
    const rows = await supaFetch(`sendquote_v2_users?id=eq.${encodeURIComponent(id)}&select=*&limit=1`);
    return rows && rows[0] || null;
  },
  async createUser(user) {
    const rows = await supaFetch('sendquote_v2_users', { method: 'POST', body: JSON.stringify({
      id: user.id, email: normalizeEmail(user.email), name: user.name || '',
      pass_hash: user.pass_hash, salt: user.salt, plan: user.plan || 'free',
      state: user.state != null ? user.state : null,
      push_sub: user.push_sub != null ? user.push_sub : null,
      razorpay_sub: user.razorpay_sub || null,
    })});
    return rows[0];
  },
  async updateUser(id, patch) {
    const body = {};
    for (const field of UPDATABLE_FIELDS) {
      if (!Object.prototype.hasOwnProperty.call(patch, field)) continue;
      body[field] = field === 'email' ? normalizeEmail(patch[field]) : patch[field];
    }
    if (body.state) {
      const cur = await supaStore.getUserById(id);
      if (cur) body.state = mergeState(cur.state, body.state);
    }
    const rows = await supaFetch(`sendquote_v2_users?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(body) });
    return rows && rows[0] || null;
  },
  async findByRazorpaySub(subId) {
    if (!subId) return null;
    const rows = await supaFetch(`sendquote_v2_users?razorpay_sub=eq.${encodeURIComponent(subId)}&select=*&limit=1`);
    return rows && rows[0] || null;
  },
  async allUsers() {
    return await supaFetch('sendquote_v2_users?select=*&order=created_at.desc&limit=1000') || [];
  },
};

function impl() {
  const mode = dbMode();
  if (mode === 'supabase') return supaStore;
  if (mode === 'postgres') return pgStore;
  if (mode === 'blob') return blobStore;
  return fileStore;
}


/* Founding Studio offer: first 10, server-enforced.
   Supabase mode: atomic claim via Postgres RPC (advisory lock + slot PK).
   Other modes: count founding users (single-process best effort). */
const FOUNDING_SPOTS = 10;
async function foundingStatus() {
  if (dbMode() === 'supabase') {
    const rows = await supaFetch('sendquote_v2_founding?select=slot,user_id,claimed_at,locked_until&order=slot.asc');
    const claimed = (rows || []).length;
    return { spotsTotal: FOUNDING_SPOTS, claimed, spotsLeft: Math.max(0, FOUNDING_SPOTS - claimed) };
  }
  const users = await impl().allUsers();
  const claimed = users.filter(u => u.plan === 'founding' || (u.state && u.state.foundingClaim)).length;
  return { spotsTotal: FOUNDING_SPOTS, claimed, spotsLeft: Math.max(0, FOUNDING_SPOTS - claimed) };
}
async function claimFounding(user) {
  if (!user || !user.id) return null;
  if (dbMode() === 'supabase') {
    const rows = await supaFetch('rpc/claim_sendquote_founding', {
      method: 'POST',
      body: JSON.stringify({ p_user_id: user.id, p_email: normalizeEmail(user.email) }),
    });
    const row = rows && rows[0];
    if (!row) return null; // all 10 taken
    return { slot: row.slot, claimedAt: row.claimed_at, lockedUntil: row.locked_until, already: Boolean(row.already) };
  }
  const users = await impl().allUsers();
  const mine = users.find(u => u.id === user.id);
  if (mine && mine.state && mine.state.foundingClaim) return { ...mine.state.foundingClaim, already: true };
  const claimed = users.filter(u => u.plan === 'founding' || (u.state && u.state.foundingClaim)).length;
  if (claimed >= FOUNDING_SPOTS) return null;
  const claim = { slot: claimed + 1, claimedAt: new Date().toISOString(),
    lockedUntil: new Date(Date.now() + 365 * 86400000).toISOString(), already: false };
  const state = { ...(mine && mine.state || {}), foundingClaim: claim };
  await impl().updateUser(user.id, { state });
  return claim;
}
async function foundingClaimOf(userId) {
  if (dbMode() === 'supabase') {
    const rows = await supaFetch(`sendquote_v2_founding?user_id=eq.${encodeURIComponent(userId)}&select=*&limit=1`);
    const r = rows && rows[0];
    return r ? { slot: r.slot, claimedAt: r.claimed_at, lockedUntil: r.locked_until } : null;
  }
  const u = await impl().getUserById(userId);
  return (u && u.state && u.state.foundingClaim) || null;
}

module.exports = {
  dbMode,
  getUserByEmail: (email) => impl().getUserByEmail(email),
  getUserById: (id) => impl().getUserById(id),
  createUser: (user) => impl().createUser(user),
  updateUser: (id, patch) => impl().updateUser(id, patch),
  findByRazorpaySub: (subId) => impl().findByRazorpaySub(subId),
  allUsers: () => impl().allUsers(),
  foundingStatus,
  claimFounding,
  foundingClaimOf,
};
