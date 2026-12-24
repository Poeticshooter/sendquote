/**
 * Single source of truth for SendQuote branding, plans and pricing.
 *
 * Every surface that names a price, a plan limit or a plan feature —
 * landing, pricing, FAQ, comparisons, structured data, llms.txt, the
 * upgrade modal and the server-side plan gates (plan-limits.ts) — must
 * read from here. Do not hard-code ₹ amounts or limits elsewhere.
 *
 * Canonical pricing (owner decision pending on restructure — see
 * PRICING_RESTRUCTURE_PROPOSAL below; billing code charges these amounts):
 *   Starter ₹0 · Growth ₹499/mo (₹4,990/yr) · Pro ₹999/mo (₹9,990/yr)
 * Annual = 10 × monthly, i.e. 2 months free ≈ 17% saving (not 20%).
 */

export const BRAND = {
  name: "SendQuote",
  /** Canonical tagline — use verbatim in titles/meta/footer. */
  tagline: "AI-Powered Quoting for Indian Businesses",
  /** Canonical strapline — hero/about/footer supporting line. */
  strapline: "From conversation to contract — quote, sign and get paid from one link.",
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
  whatsapp: "wa.me share links (no WhatsApp Business API automation yet)",
} as const;

export type PlanId = "free" | "growth" | "pro" | "enterprise";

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
  quotesPerMonth: number;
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
    name: "Starter",
    monthlyInr: 0,
    annualInr: 0,
    seatsIncluded: 1,
    quotesPerMonth: 5,
    aiGenerationsPerMonth: 5,
    description: "Try the full quote-to-sign flow before you pay.",
    features: [
      "5 quotes/month",
      "5 AI quote generations/month",
      "1 seat included",
      "GST-ready quotes & invoices (CGST/SGST/IGST)",
      "Interactive deal-room link",
      "E-signature",
      "Buyer view tracking",
      "Razorpay payments (UPI, cards, net banking)",
      "Email support",
    ],
    notIncluded: ["CRM sync", "Approval workflows", "AI follow-ups", "In-quote buyer chat", "Win/loss analytics", "API access"],
    isPublic: true,
    limits: {
      crm_sync: false, approval_workflows: false, ai_followups: false,
      buyer_chat: false, analytics: false, api_access: false,
      custom_branding: false, contract_automation: false,
    },
  },
  growth: {
    id: "growth",
    name: "Growth",
    monthlyInr: 499,
    annualInr: 4990,
    seatsIncluded: 5,
    quotesPerMonth: UNLIMITED,
    aiGenerationsPerMonth: UNLIMITED,
    description: "For agencies and service teams sending quotes every week.",
    features: [
      "Unlimited quotes",
      "Unlimited AI quote generation",
      "5 seats included",
      "CRM sync (HubSpot + Pipedrive)",
      "Approval workflows",
      "AI-powered follow-ups",
      "In-quote buyer chat & negotiation",
      "Win/loss analytics",
      "Priority email support",
    ],
    notIncluded: [],
    featured: true,
    isPublic: true,
    limits: {
      crm_sync: true, approval_workflows: true, ai_followups: true,
      buyer_chat: true, analytics: true, api_access: false,
      custom_branding: false, contract_automation: false,
    },
  },
  pro: {
    id: "pro",
    name: "Pro",
    monthlyInr: 999,
    annualInr: 9990,
    seatsIncluded: 20,
    quotesPerMonth: UNLIMITED,
    aiGenerationsPerMonth: UNLIMITED,
    description: "For larger teams that need branding, API and contracts.",
    features: [
      "Everything in Growth",
      "20 seats included",
      "Branded deal rooms & custom branding",
      "Contract automation",
      "API access & webhooks",
      "Priority email support",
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
    quotesPerMonth: 999999,
    aiGenerationsPerMonth: UNLIMITED,
    description: "Custom arrangement — talk to us.",
    features: ["Everything in Pro", "Custom limits"],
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

/** Annual saving vs 12 × monthly, as a whole percent (4990 vs 5988 → 17). */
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

/** "2 months free (save ~17%)" — the only approved annual-discount wording. */
export const ANNUAL_SAVING_LABEL = `2 months free (save ~${annualSavingPercent(PLANS.growth)}%)`;

/**
 * Pricing clarity copy. GST treatment and trial policy are OWNER decisions
 * not yet confirmed in code, so the wording promises only what checkout
 * must show. TODO(owner): confirm GST inclusive/exclusive and update here.
 */
export const PRICING_NOTES = [
  "Prices are per workspace (not per seat) and include the seats shown on each plan.",
  "All prices in INR. GST, if applicable, is shown at checkout before you pay — no surprise charges after.",
  "No separate free trial of paid plans: the free Starter plan (5 quotes + 5 AI generations/month, no card required) is how you evaluate SendQuote.",
  `Annual billing is 10 × the monthly price — ${ANNUAL_SAVING_LABEL}.`,
  "Cancel anytime from Settings; you keep paid access until the end of the billing period.",
] as const;

export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

/** e.g. "Growth ₹499/mo or ₹4,990/yr" — for meta/FAQ/llms.txt sentences. */
export function planPriceSummary(plan: PlanConfig): string {
  if (!plan.monthlyInr) return `${plan.name} free`;
  return `${plan.name} ${formatInr(plan.monthlyInr)}/mo or ${formatInr(plan.annualInr)}/yr`;
}

/**
 * NOT implemented — owner decision required before any price change.
 * Audit recommendation (medium #11): Solo ₹299–499 (1 seat), Team ₹499
 * base + per-seat add-on, Pro ₹1,499–2,499 (WhatsApp Business API,
 * multi-GSTIN, audit log). Changing prices here alone would break billing
 * (amounts are charged in billing-settings / payments API), seat
 * enforcement and existing subscribers, so it needs a coordinated change
 * with the payments workstream plus grandfathering rules.
 */
export const PRICING_RESTRUCTURE_PROPOSAL =
  "Solo/Team(per-seat)/Pro restructure proposed in audit; not implemented — needs owner pricing decision + billing/seat-enforcement changes.";
