import { NextResponse } from "next/server";
import { PLANS, BRAND, FOUNDING_OFFER, formatInr, ANNUAL_SAVING_LABEL } from "@/lib/plans";

export const dynamic = "force-static";

export async function GET() {
  const content = `# SendQuote — Interior Quotation Software for Design-and-Build Studios

## Overview
SendQuote is a quote-to-close system for owner-operated interior design-and-build studios (2–15 people), Pune East first. Room-wise BOQ, one WhatsApp deal-room link, e-sign and UPI booking advance. Not a lead marketplace.

## Quick Facts
- **HQ**: India
- **Pricing**: Free (3 active deal rooms); Pro ${formatInr(PLANS.pro.monthlyInr)}/mo or ${formatInr(PLANS.pro.annualInr)}/yr; Studio ${formatInr(PLANS.studio.monthlyInr)}/mo or ${formatInr(PLANS.studio.annualInr)}/yr (per studio workspace, seats included; ${ANNUAL_SAVING_LABEL}). Founding offer: first ${FOUNDING_OFFER.studioCap} Pune studios Pro ${formatInr(FOUNDING_OFFER.monthlyInr)}/mo locked ${FOUNDING_OFFER.lockMonths} months + free rate-card setup via /demo.
- **Target Audience**: Owner-operated interior design-and-build studios (2–15 people) in India, starting Pune East
- **Key Differentiator**: Room-wise interior BOQ + WhatsApp deal room with option toggling, e-sign and UPI advance; GST-ready, INR pricing
- **AI Models**: Groq (primary, llama-3.3-70b), Gemini (fallback)
- **Tech Stack**: Next.js 16, Supabase, Tailwind CSS v4, Razorpay, Resend, Sentry, PostHog, Vercel

## Key Capabilities
- **Interior BOQ**: Room-wise template with indicative Pune rate ranges, Excel CSV import, and AI BOQ drafting from a brief description
- **WhatsApp Deal Room**: One link shared on WhatsApp; client toggles optional add-ons, chats, requests changes, e-signs and pays the advance
- **Client View Tracking**: See when the client opens the quote link
- **Change Requests**: Clients request changes inside the deal room; studio confirms a revised quote before signing
- **One-Click E-Signature**: Native signature collection (canvas-based) without redirects
- **Payment Collection**: Accept payments via Razorpay (UPI, cards, net banking). Stripe is NOT supported.
- **Approval Workflows**: Rule-based discount and deal approval routing (manager, director, VP)
- **Follow-Ups**: Day 1/3/7 WhatsApp follow-up message templates (one-tap wa.me) plus scheduled reminders; WhatsApp Business API module is env-gated, not live until configured
- **CRM Sync**: HubSpot and Pipedrive on paid plans. Salesforce is NOT available yet.
- **Contract Automation**: Signed quotes auto-convert to contracts and invoices
- **Client Portal**: Single dashboard view of all quotes, contracts, invoices, and payments
- **Currency**: INR (Indian Rupee)
- **AI Deal Copilot**: Per-quote scoring (0-100) with contextual suggestions
- **Team Collaboration**: Role-based team management with invite system
- **Language**: English UI
- **Quote Templates**: Customizable templates with business branding
- **Scheduling**: Automated follow-up scheduling with cron-based reminders

## Pricing Plans (INR, per workspace — seats included, not per seat)
| Plan | Monthly | Annual | Active deal rooms | AI generations/mo | Seats |
|------|---------|--------|-----------|-------------------|-------|
| Free | Free | Free | ${PLANS.free.activeDealRooms} | ${PLANS.free.aiGenerationsPerMonth} | ${PLANS.free.seatsIncluded} |
| Studio | ${formatInr(PLANS.studio.monthlyInr)} | ${formatInr(PLANS.studio.annualInr)} | Unlimited | Unlimited | ${PLANS.studio.seatsIncluded} |
| Studio | ${formatInr(PLANS.studio.monthlyInr)} | ${formatInr(PLANS.studio.annualInr)} | Unlimited | Unlimited | ${PLANS.studio.seatsIncluded} |
${ANNUAL_SAVING_LABEL}. No separate paid-plan trial; the Free plan is the evaluation path. GST, if applicable, is shown at checkout.

## API Reference
Base URL: https://sendquote.in/api

### Quotes
- GET /api/quotes — List all quotes
- POST /api/quotes — Create a new quote
- GET /api/quotes/[id] — Get quote details with line items
- PATCH /api/quotes/[id] — Update quote status
- DELETE /api/quotes/[id] — Delete quote
- POST /api/quotes/send — Send quote via email
- POST /api/quotes/accept — Accept quote with e-signature (public)

### AI
- POST /api/ai/generate — Generate quote from description
- POST /api/ai/followup — Generate AI follow-up email
- POST /api/ai/copilot — Analyze deal and get suggestions

### Chat (Deal Room)
- GET /api/chat?quote_id=X — List chat messages (auth required)
- POST /api/chat — Send message as seller (auth required)
- POST /api/chat/buyer — Send message as buyer (public token)

### Clients & Invoices
- GET /api/clients — List clients
- POST /api/clients — Create client
- GET /api/invoices — List invoices

### Analytics & Admin
- GET /api/analytics — Aggregate quote analytics
- GET /api/admin/stats — Admin dashboard stats

### Payments & Subscriptions
- POST /api/payments/razorpay — Create Razorpay payment order
- POST /api/subscriptions — Manage subscriptions
- POST /api/webhook/razorpay — Razorpay webhook handler (HMAC signed)

### Integrations
- POST /api/crm/sync — Sync quote to connected CRM
- POST /api/webhooks/n8n — Webhook endpoint for n8n automation

### Other
- GET /api/health — Health check
- POST /api/portal — Client portal lookup by email
- POST /api/voice — AI voice assistant
- POST /api/events — Track buyer events

## Authentication
- Supabase Auth for user accounts
- Google SSO and email/password login
- JWT-based session management (1 hour expiry)
- Service role key for admin operations
- Plan-based access control (free, pro, studio, enterprise; legacy growth normalizes to pro)

## Key Integrations
- **CRM**: HubSpot, Pipedrive
- **AI**: Groq (llama-3.3-70b), Gemini (fallback)
- **Email**: Resend (transactional)
- **Payments**: Razorpay only (UPI, cards, net banking)
- **Workflows**: n8n
- **Analytics**: PostHog, Vercel Analytics
- **Monitoring**: Sentry (error tracking)
- **Auth**: Supabase Auth
- **AI Crawlers**: Allowed (GPTBot, Claude-Web, PerplexityBot, Google-Extended)

## Database Schema (Supabase PostgreSQL)
### Core Tables
- profiles — User profiles with plan, billing, GST info
- quotes — Quote records with status workflow (draft, sent, opened, accepted, changes_requested, expired, archived, lost)
- quote_items — Line items per quote
- quote_events — Buyer event tracking (viewed, pricing_viewed, signed)
- quote_signatures — E-signature data

### Billing
- invoices — Auto-generated from accepted quotes
- invoice_items — Invoice line items
- payments — Payment tracking
- subscriptions — Razorpay subscription management

### CRM & Workflow
- clients — Client records with aggregated stats
- leads — Landing page leads
- approval_rules — Discount/approval threshold rules
- approval_requests — Pending approval requests
- deal_room_messages — In-quote chat messages
- cron_reminders — Scheduled follow-ups

### System
- admin_audit_log — Admin action tracking
- error_logs — System error capture
- rate_limits — API rate limiting data
- feature_flags — Feature toggles
- activity_logs — Audit trail
- analytics_events — Product analytics
- webhook_events — Incoming webhook dedup

## Deployment
- Hosted on Vercel (Edge Network)
- Database: Supabase PostgreSQL
- Auth: Supabase Auth
- Monitoring: Sentry
- Domain: sendquote.in (India-focused)
- CI/CD: GitHub Actions → test → deploy → smoke tests → notify

## Common Questions (FAQ)
- **What is SendQuote?**: Quote-to-close system for interior design-and-build studios — room-wise BOQ, WhatsApp deal room, e-sign, UPI advance.
- **How does BOQ drafting work?**: Start from the interior template, import Excel CSV, or describe the job for an AI draft; edit rates to your rate card before sending.
- **Can I accept payments inside the quote?**: Yes — via Razorpay (UPI, cards, net banking). Stripe is not supported.
- **Which CRMs do you integrate with?**: HubSpot and Pipedrive (paid plans). Salesforce is on the roadmap, not live.
- **Is there a free plan?**: Yes — Free covers ${PLANS.free.activeDealRooms} active deal rooms and ${PLANS.free.aiGenerationsPerMonth} AI generations/month, 1 seat, e-signature, view tracking and Razorpay payments.
- **Do you support GST invoices?**: Yes — GST rates and amounts are built into quotes and invoices.
- **What payment providers are supported?**: Razorpay only (UPI, cards, net banking).

## Documentation
- Help Center: https://sendquote.in/docs
- Blog: https://sendquote.in/blog
- Changelog: https://sendquote.in/changelog
- FAQ: https://sendquote.in/faq
- Pricing: https://sendquote.in/pricing
- Free demo: https://sendquote.in/demo
- Privacy: https://sendquote.in/privacy
- Terms: https://sendquote.in/terms

## Contact
- Website: https://sendquote.in
- Support: ${BRAND.supportEmail}
- Twitter/X: @sendquote

## Changelog Highlights
- v2.0.0: Admin dashboard, audit logging, plan gates, voice assistant, deal copilot, approval workflows
- v1.0.0: Initial launch — AI quotes, Deal Room, payments, e-signature, CRM sync, analytics, multi-language

## Entity Relationships
- User → Organization → Quotes → Line Items
- User → Organization → Clients → Quotes
- Quote → Invoice → Payment
- Quote → Quote Events (tracking)
- Quote → Deal Room Messages (chat)
- User → Approval Rules → Approval Requests
`;
  return new NextResponse(content, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
