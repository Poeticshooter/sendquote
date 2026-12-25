'use strict';

/**
 * POST /api/push (auth required)
 *   {action:"subscribe", subscription} -> store push subscription
 *   {action:"unsubscribe"}             -> clear it
 *   {action:"test"}                    -> send test push via web-push,
 *                                         or 503 {error:"push_not_configured"}
 * web-push is required lazily inside the handler so a missing dep/env
 * never breaks other routes.
 */

const config = require('../lib/config');
const store = require('../lib/store');
const { requireUser, parseBody } = require('../lib/auth');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  try {
    const user = await requireUser(req);
    if (!user) return res.status(401).json({ error: 'unauthorized' });

    const body = parseBody(req);

    if (body.action === 'subscribe') {
      const subscription = body.subscription;
      if (
        !subscription ||
        typeof subscription !== 'object' ||
        Array.isArray(subscription) ||
        typeof subscription.endpoint !== 'string' ||
        !subscription.endpoint ||
        subscription.endpoint.length > 2048
      ) {
        return res.status(400).json({ error: 'invalid_subscription' });
      }
      await store.updateUser(user.id, { push_sub: subscription });
      return res.status(200).json({ ok: true });
    }

    if (body.action === 'unsubscribe') {
      await store.updateUser(user.id, { push_sub: null });
      return res.status(200).json({ ok: true });
    }

    if (body.action === 'test') {
      if (!config.pushEnabled) {
        return res.status(503).json({ error: 'push_not_configured' });
      }
      if (!user.push_sub) {
        return res.status(400).json({ error: 'no_subscription' });
      }

      let webpush;
      try {
        webpush = require('web-push'); // lazy: only needed here
      } catch (err) {
        console.error('[sendquote] web-push not available:', err.message);
        return res.status(503).json({ error: 'push_not_configured' });
      }

      webpush.setVapidDetails(
        config.vapidSubject,
        config.vapidPublicKey,
        config.vapidPrivateKey
      );

      try {
        await webpush.sendNotification(
          user.push_sub,
          JSON.stringify({
            title: config.brand,
            body: 'Test notification — quote-open alerts are working. 👀',
            url: '/app',
          })
        );
      } catch (err) {
        // 404/410 = subscription expired; drop it.
        if (err && (err.statusCode === 404 || err.statusCode === 410)) {
          await store.updateUser(user.id, { push_sub: null }).catch(() => {});
          return res.status(400).json({ error: 'subscription_expired' });
        }
        console.error('[sendquote] push send failed:', err);
        return res.status(502).json({ error: 'push_failed' });
      }

      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: 'invalid_action' });
  } catch (err) {
    console.error('[sendquote] /api/push error:', err);
    return res.status(500).json({ error: 'server_error' });
  }
};
