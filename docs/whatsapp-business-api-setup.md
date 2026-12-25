# WhatsApp Business API — owner setup guide (not yet live)

Status: **code is integration-ready and env-gated** (`src/lib/whatsapp/api.ts`).
Nothing is signed up, no number is registered, and no message can be sent
until the owner completes the steps below and sets the env vars. Until then
SendQuote uses one-tap `wa.me` share links + day 1/3/7 follow-up message
templates that the studio sends from its own WhatsApp Business number —
zero API cost, zero ban risk.

## Why bother (and when)

`wa.me` links require the studio to tap send. The API removes that tap:
quote-sent, day 1/3/7 follow-ups and payment receipts go out automatically
as pre-approved **utility** templates. Turn it on when follow-up volume
justifies the setup effort — not before the first paying studios.

## Costs (India, Meta rate card checked Dec 2026 — verify before signup)

- Meta Cloud API direct: **no platform/subscription fee**.
- Per delivered message (ex-GST): utility/auth/service **₹0.115**,
  marketing **₹0.8631**. First 1,000 service messages/number/month free.
- A studio sending 200 utility follow-ups/month ≈ ₹23 + GST at Meta rates.
- BSPs (AiSensy/Interakt/Wati…) add ₹1,500–3,500/mo platform fees plus
  11–30% message markup — **do not resell a BSP inbox**; go direct to Meta
  unless support/onboarding help is worth the fee.
- Keep every template **utility**-classified. A follow-up containing an
  offer/discount becomes marketing (≈7.5× cost) and needs explicit opt-in.

## Signup steps (owner only — needs business documents)

1. Create/verify a **Meta Business Manager** account for SendQuote
   (business name, address, GSTIN if available; verification can take days).
2. In Meta for Developers, create an app with the **WhatsApp** product and
   add a phone number that is **not** currently registered on the WhatsApp
   Business app (a dedicated number/SIM is cleanest — registering a number
   on the API removes it from the app).
3. Create a **permanent access token** (System User with
   `whatsapp_business_messaging` + `whatsapp_business_management`).
4. In WhatsApp Manager, create and submit these **utility** templates
   (names must match `WHATSAPP_TEMPLATES` in `src/lib/whatsapp/api.ts`):
   - `sendquote_quote_sent` — params: studio, quote no., link
   - `sendquote_followup_day1` / `sendquote_followup_day3` /
     `sendquote_followup_day7` — params: client, studio, quote no., link
   - `sendquote_payment_receipt` — params: studio, amount, quote no.
   Template approval is Meta's decision and can take hours to days;
   rejections usually mean the copy read as marketing — remove offers.
5. Set env vars in Vercel (Production) and redeploy:
   - `WHATSAPP_TOKEN` (server-only secret — never `NEXT_PUBLIC_`)
   - `WHATSAPP_PHONE_NUMBER_ID`
   - optional `WHATSAPP_API_VERSION` (default `v21.0`)
6. Test with your own number first, then enable per-studio opt-in capture:
   clients must have agreed to receive quote updates on WhatsApp (capture
   consent at quote acceptance; DPDP consent duties are phasing in).

## Compliance rules that protect the number

- Official API only — never unofficial bulk-sender tools (number bans).
- Utility templates for transactional updates; no marketing blasts.
- Stop follow-ups on reply/sign/decline; cap frequency (day 1/3/7 max).
- Honour opt-outs immediately.

## Code behaviour until configured

`sendQuoteSentTemplate` / `sendFollowUpTemplate` /
`sendPaymentReceiptTemplate` log and return
`{ sent: false, reason: "not_configured" }`. Callers keep the `wa.me` /
email fallback, so nothing breaks and nothing is silently "sent".
