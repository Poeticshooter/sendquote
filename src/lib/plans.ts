/**
 * Single source of truth for SendQuote branding, plans and pricing.
 *
 * Every surface that names a price, a plan limit or a plan feature —
 * landing, pricing, FAQ, comparisons, structured data, llms.txt, the
 * upgrade modal and the server-side plan gates (plan-limits.ts) — must
 * read from here. Do not hard-code ₹ amounts or limits elsewhere.
 *
 * Positioning (owner decision, 2026-12-26): hybrid productized service
 * → vertical SaaS. "Quote-to-close system for owner-operated interior
 * design-and-build studios (2–15 people), Pune East first." NOT a lead
 * marketplace.
 *
 * Canonical pricing (billing code charges these amounts):
 *   Free ₹0 (3 active deal rooms)
 *   Pro ₹999/mo (₹799/mo billed annually = ₹9,588/yr)
 *   Studio ₹2,499/mo (₹1,999/mo billed annually = ₹23,988/yr)
 * Annual saving = 20% vs 12 × monthly.
 *
 * Plan-id migration: the pre-rebuild ids were free/growth/pro/
 * enterprise. Legacy "growth" subscribers normalize to "pro" (see
 * normalizePlanId) so an active paid subscription never loses access;
 * they renew at the Pro price. New purchases only ever write
 * free/pro/studio. "enterprise" stays as a non-public custom tier.
 */

export const BRAND = {
  name: "SendQuote",
  /** Canonical tagline — use verbatim in titles/meta/footer. */
  tagline: "Interior Quotation Software for Design-and-Build Studios",
  /** Canonical strapline — hero/about/footer supporting line. */
  strapline: "Send a signed, advance-paid interior quote on WhatsApp today.",
  domain: "sendquote.in",
  supportEmail: "support@sendquote.in",
  salesEmail: "sales@sendquote.in",
  /** Brand colours (mirrors globals.css --color-primary / chart tokens). */
  colors: { primary: "#00D4AA", accent: "#06D6A0", violet: "#7C3AED", ink: "#0A0A0A" },
} as const;

/** Integrations that actually exist in code. Salesforce/Stripe do NOT. */
export const INTEGRATIONS = {
  payments: ["Razorpay (UPI, cards, net banking)"],
  crm: ["HubSpot", "Pipedrive"],
  whatsapp:
    "wa.me share links + day 1/3/7 follow-up message templates today; WhatsApp Business API module is integration-ready and env-gated (not live until WHATSAPP_TOKEN is configured)",
} as const;

export type PlanId = "free" | "pro" | "studio" | "enterprise";

/** Pre-rebuild plan id still present on some stored profiles/subscriptions. */
export type LegacyPlanId = "growth";

/**
 * Map any stored plan value to a current PlanId. Legacy "growth"
 * (₹499/mo) becomes "pro" so active subscribers keep paid access until
 * expiry and renew at the Pro price. Unknown values fall back to free —
 * never to a paid tier.
 */
export function normalizePlanId(value: unknown): PlanId {
  if (value === "pro" || value === "studio" || value === "enterprise") return value;
  if (value === "growth") return "pro";
  return "free";
}

/** Sentinel for "unlimited" in numeric limits (kept for gate comparisons). */
export const UNLIMITED = 99999;

export interface PlanConfig {
  id: PlanId;
  name: string;
  /** INR per month, billed monthly. */
  monthlyInr: number;
  /** INR per year, billed annually. */
  annualInr: number;
  seatsIncluded: number;
  /**
   * Active deal rooms allowed at once (draft/sent/opened/
   * changes_requested). Free = 3; paid = UNLIMITED. Enforced in
   * plan-gates.ts checkQuoteLimit.
   */
  activeDealRooms: number;
  /** AI quote generations per month. Free gets a real taste (activation). */
  aiGenerationsPerMonth: number;
  description: string;
  features: string[];
  /** Shown struck-through / as "not included" where a surface needs it. */
  notIncluded: string[];
  featured?: boolean;
  /** Publicly purchasable / shown on pricing page. */
  isPublic: boolean;
  limits: {
    crm_sync: boolean;
    approval_workflows: boolean;
    ai_followups: boolean;
    buyer_chat: boolean;
    analytics: boolean;
    api_access: boolean;
    custom_branding: boolean;
    contract_automation: boolean;
  };
}

export const PLANS: Record<PlanId, PlanConfig> = {
  free: {
    id: "free",
    name: "Free",
    monthlyInr: 0,
    annualInr: 0,
    seatsIncluded: 1,
    activeDealRooms: 3,
    aiGenerationsPerMonth: 5,
    description: "For a solo designer testing the quote-to-close flow on real clients.",
    features: [
      "3 active deal rooms",
      "Room-wise interior BOQ template (Pune rate ranges, fully editable)",
      "5 AI quote generations/month",
      "1 seat included",
      "GST-ready quotes & invoices (CGST/SGST/IGST)",
      "Interactive deal-room link with e-signature",
      "Client view tracking",
      "WhatsApp share (wa.me) with ready follow-up messages",
      "Razorpay payments (UPI, cards, net banking)",
      "SendQuote branding on the client page",
      "Email support",
    ],
    notIncluded: [
      "Unlimited deal rooms",
      "Your own branding",
      "Auto follow-up reminders",
      "In-quote client chat",
      "Win/loss analytics",
      "Approval workflows",
      "API access",
    ],
    isPublic: true,
    limits: {
      crm_sync: false, approval_workflows: false, ai_followups: false,
      buyer_chat: false, analytics: false, api_access: false,
      custom_branding: false, contract_automation: false,
    },
  },
  pro: {
    id: "pro",
    name: "Pro",
    monthlyInr: 999,
    annualInr: 9588,
    seatsIncluded: 3,
    activeDealRooms: UNLIMITED,
    aiGenerationsPerMonth: UNLIMITED,
    description: "For owner-operated studios (2–3 people) quoting every week.",
    features: [
      "Unlimited deal rooms & quotes",
      "Unlimited AI quote generation, incl. interior BOQ drafting",
      "3 seats included",
      "Your studio branding on the deal room",
      "CSV import of your Excel BOQ line items",
      "Optional add-on lines clients can toggle to preview their total",
      "E-sign + UPI advance collection on the same link",
      "Client view alerts + auto follow-up reminders (day 1/3/7 templates)",
      "In-quote client chat & change requests",
      "Win/loss analytics",
      "CRM sync (HubSpot + Pipedrive)",
      "Priority email support",
    ],
    notIncluded: ["Approval workflows", "API access & webhooks", "Contract automation"],
    featured: true,
    isPublic: true,
    limits: {
      crm_sync: true, approval_workflows: false, ai_followups: true,
      buyer_chat: true, analytics: true, api_access: false,
      custom_branding: true, contract_automation: false,
    },
  },
  studio: {
    id: "studio",
    name: "Studio",
    monthlyInr: 2499,
    annualInr: 23988,
    seatsIncluded: 10,
    activeDealRooms: UNLIMITED,
    aiGenerationsPerMonth: UNLIMITED,
    description: "For design-and-build firms (4–15 people) with a sales/design team.",
    features: [
      "Everything in Pro",
      "10 seats included",
      "Approval workflows before a quote goes out",
      "Contract automation from the accepted quote",
      "API access & webhooks",
      "Priority support",
    ],
    notIncluded: [],
    isPublic: true,
    limits: {
      crm_sync: true, approval_workflows: true, ai_followups: true,
      buyer_chat: true, analytics: true, api_access: true,
      custom_branding: true, contract_automation: true,
    },
  },
  enterprise: {
    id: "enterprise",
    name: "Enterprise",
    monthlyInr: 0,
    annualInr: 0,
    seatsIncluded: 999,
    activeDealRooms: 999999,
    aiGenerationsPerMonth: UNLIMITED,
    description: "Custom arrangement — talk to us.",
    features: ["Everything in Studio", "Custom limits"],
    notIncluded: [],
    isPublic: false,
    limits: {
      crm_sync: true, approval_workflows: true, ai_followups: true,
      buyer_chat: true, analytics: true, api_access: true,
      custom_branding: true, contract_automation: true,
    },
  },
};

export const PUBLIC_PLANS: PlanConfig[] = Object.values(PLANS).filter((p) => p.isPublic);

/**
 * Founding offer + concierge setup (owner decision, 2026-12-26).
 * The founding price is NOT self-serve: checkout only honours it for
 * accounts the founder has allowlisted server-side
 * (FOUNDING_STUDIO_EMAILS env, comma-separated) — see
 * src/lib/payments/plan-activation.ts. Everyone else pays PLANS prices.
 */
export const FOUNDING_OFFER = {
  /** First N Pune studios. */
  studioCap: 50,
  /** ₹/month for Pro, locked for lockMonths. */
  monthlyInr: 499,
  lockMonths: 12,
  /** One-time rate-card setup / concierge onboarding fee. */
  setupFeeInr: 2999,
  setupWaivedForFounding: true,
  headline: "Founding offer — first 50 Pune studios",
  detail:
    "Pro at ₹499/mo locked for 12 months, plus free rate-card setup (normally ₹2,999): we load your rates and rebuild your last quote with you. Claim it via the free demo — founding pricing is applied by us after a quick call, not at self-serve checkout.",
} as const;

/** Annual saving vs 12 × monthly, as a whole percent (9588 vs 11988 → 20). */
export function annualSavingPercent(plan: PlanConfig): number {
  if (!plan.monthlyInr) return 0;
  return Math.round((1 - plan.annualInr / (plan.monthlyInr * 12)) * 100);
}

export function annualSavingInr(plan: PlanConfig): number {
  return plan.monthlyInr * 12 - plan.annualInr;
}

/** Effective per-month price on annual billing, rounded to nearest rupee. */
export function annualPerMonthInr(plan: PlanConfig): number {
  return Math.round(plan.annualInr / 12);
}

/** "Save 20% on annual billing" — the only approved annual-discount wording. */
export const ANNUAL_SAVING_LABEL = `Save ${annualSavingPercent(PLANS.pro)}% on annual billing`;

/**
 * Pricing clarity copy. GST treatment is an OWNER decision not yet
 * confirmed in code, so the wording promises only what checkout must
 * show. TODO(owner): confirm GST inclusive/exclusive and update here.
 */
export const PRICING_NOTES = [
  "Prices are per studio workspace (not per seat) and include the seats shown on each plan.",
  "All prices in INR. GST, if applicable, is shown at checkout before you pay — no surprise charges after.",
  "No separate free trial of paid plans: the Free plan (3 active deal rooms, no card required) is how you evaluate SendQuote.",
  `Annual billing is ${ANNUAL_SAVING_LABEL.toLowerCase()} — Pro ${formatInr(annualPerMonthInr(PLANS.pro))}/mo, Studio ${formatInr(annualPerMonthInr(PLANS.studio))}/mo when billed annually.`,
  `Done-for-you rate-card setup is ${formatInr(FOUNDING_OFFER.setupFeeInr)} one-time, waived for the first ${FOUNDING_OFFER.studioCap} founding Pune studios.`,
  "Cancel anytime from Settings; you keep paid access until the end of the billing period.",
] as const;

export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

/** e.g. "Pro ₹999/mo or ₹9,588/yr" — for meta/FAQ/llms.txt sentences. */
export function planPriceSummary(plan: PlanConfig): string {
  if (!plan.monthlyInr) return `${plan.name} free`;
  return `${plan.name} ${formatInr(plan.monthlyInr)}/mo or ${formatInr(plan.annualInr)}/yr`;
}
