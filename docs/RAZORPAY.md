# Razorpay setup — SendQuote subscriptions (founder steps)

Code is already wired: adding the env vars below in Vercel + redeploy enables
checkout immediately. Until then, upgrade honestly shows a waitlist/reserved
message (no fake success). Never paste secret keys in chat — Vercel env only.

## 1. Create plans in Razorpay Dashboard

Dashboard → **Subscriptions → Plans → Create Plan** (do this in **Test Mode**
first, repeat in Live Mode after KYC). One plan per row:

| Plan name (exact) | Billing | Amount | Env var for Plan ID |
|---|---|---|---|
| SendQuote Founding Studio Monthly | Monthly | ₹299 | `RAZORPAY_PLAN_FOUNDING_MONTHLY` |
| SendQuote Pro Monthly | Monthly | ₹499 | `RAZORPAY_PLAN_PRO_MONTHLY` |
| SendQuote Pro Yearly | Yearly | ₹4,990 | `RAZORPAY_PLAN_PRO_YEARLY` |
| SendQuote Business Monthly | Monthly | ₹999 | `RAZORPAY_PLAN_BUSINESS_MONTHLY` |
| SendQuote Business Yearly | Yearly | ₹9,990 | `RAZORPAY_PLAN_BUSINESS_YEARLY` |

Notes:
- Founding is monthly-only by design (₹299 locked 12 months; code creates a
  12-cycle subscription). No founding yearly plan.
- Amounts are what the customer pays per cycle. Decide GST treatment with
  your CA: prices on the site say "GST extra as applicable" — if you want
  GST-inclusive, keep plan amounts as above and account GST inside.
- Copy each **Plan ID** (`plan_...`) after creation.

## 2. API keys

Dashboard → **Settings → API Keys → Generate** (Test Mode first):
- Key ID → `RAZORPAY_KEY_ID` (also safe as public key; checkout uses it)
- Key Secret → `RAZORPAY_KEY_SECRET` (secret, server only)

Live Mode keys need completed KYC (PAN, bank account, business details).

## 3. Webhook

Dashboard → **Settings → Webhooks → Add New Webhook**:
- URL: `https://sendquote.in/api/webhook`
- Secret: invent a long random string → `RAZORPAY_WEBHOOK_SECRET`
- Events: `subscription.activated`, `subscription.charged`,
  `subscription.resumed`, `subscription.cancelled`, `subscription.halted`,
  `subscription.completed`

## 4. Paste into Vercel

Vercel → project **sendquote** → Settings → Environment Variables
(Production + Preview), add all of:

```
RAZORPAY_KEY_ID
RAZORPAY_KEY_SECRET
RAZORPAY_WEBHOOK_SECRET
RAZORPAY_PLAN_FOUNDING_MONTHLY
RAZORPAY_PLAN_PRO_MONTHLY
RAZORPAY_PLAN_PRO_YEARLY
RAZORPAY_PLAN_BUSINESS_MONTHLY
RAZORPAY_PLAN_BUSINESS_YEARLY
```

Then **Redeploy** the latest deployment. Checkout activates automatically
(`paymentsEnabled` in `/api/config` becomes true).

## 5. Test before live

1. With Test Mode keys/plans, sign up on sendquote.in, Plans → Claim
   founding spot, pay with Razorpay test UPI/card.
2. Confirm plan flips to Founding Studio and owner dashboard MRR shows ₹299.
3. Cancel the test subscription in Razorpay; confirm plan returns to Free
   after webhook (or at period end behaviour you choose).
4. Swap Test keys/plans/webhook secret for Live ones, redeploy, do one real
   ₹299 founding payment yourself, then refund it from Razorpay if desired.

## How founding enforcement works

- Spots live in Supabase table `sendquote_v2_founding` (slot 1–10, unique
  user). Claim is atomic via Postgres function `claim_sendquote_founding`.
- Claiming happens server-side when a user taps "Claim founding spot"
  (even while payments are being switched on, the spot is reserved and the
  message says so). 11th claim gets HTTP 409 `founding_full`.
- Landing/pricing spots-left counter reads the same table via `/api/config`.
- Plan flips to `founding` only after Razorpay signature verification or
  webhook activation — never on click alone.
