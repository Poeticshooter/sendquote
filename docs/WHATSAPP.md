# WhatsApp: today vs Cloud API
Today (no signup, no cost): wa.me share links + ready follow-up messages the seller sends from their own WhatsApp Business. This is deliberate — official API templates need Meta business verification and per-message costs.
Later (env-gated): set WHATSAPP_CLOUD_TOKEN + WHATSAPP_PHONE_NUMBER_ID from Meta WhatsApp Business Platform, get template approval for quote_sent / quote_followup, then automated sends + delivery webhooks can be wired in api/cron.js. Do not use unofficial WhatsApp automation — number bans are common.
