'use strict';

/** GET /api/health -> {ok:true, db:"postgres"|"file", payments:bool, push:bool} */

const config = require('../lib/config');
const store = require('../lib/store');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'method_not_allowed' });
  }
  return res.status(200).json({
    ok: true,
    db: store.dbMode(),
    payments: config.paymentsEnabled,
    push: config.pushEnabled,
  });
};
