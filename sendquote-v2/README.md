# SendQuote v2 (scratch rebuild)
Send a quotation on WhatsApp. Know the moment they open it. Get accepted + advance paid in one link.
Vanilla JS PWA + Vercel serverless API. Auth: scrypt passwords + HMAC session cookie.
Data: private Vercel Blob JSON doc (BLOB_READ_WRITE_TOKEN) or Postgres via DATABASE_URL (auto-creates sendquote_users) or local file for dev. No manual DB migrations.
Run: `npm start` (PORT env). Test: `npm test`.
Env: see .env.example. Owner dashboard: set ADMIN_EMAILS to your login email, redeploy, open Settings → Owner dashboard.
