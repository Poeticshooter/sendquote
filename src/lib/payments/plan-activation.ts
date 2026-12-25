import "server-only";
import type { createAdminClient } from "@/lib/supabase/admin";
import { PLANS, FOUNDING_OFFER, normalizePlanId } from "@/lib/plans";

/**
 * Server-side plan pricing + activation.
 *
 * The browser must never decide the price or grant itself a plan
 * (audit C5): it only asks the server to create an order for a named
 * plan, pays in Razorpay checkout, and the server activates the plan
 * after verifying the payment — either synchronously in
 * /api/payments/razorpay/verify (checkout signature) or asynchronously
 * in the Razorpay webhook (payment.captured), whichever lands first.
 * Both paths funnel through activatePlanPayment(), which is idempotent
 * per Razorpay payment id so the second path is a no-op.
 */

/**
 * Plan prices in paise, derived from the canonical pricing in
 * src/lib/plans.ts (Pro ₹999/mo / ₹9,588/yr, Studio ₹2,499/mo /
 * ₹23,988/yr) so billing can never drift from the pricing pages.
 * Keys are env-only Razorpay credentials; amounts are never taken
 * from the client.
 */
export type PaidPlan = "pro" | "studio";
export type BillingCycle = "monthly" | "annual" | "founding_monthly";

export const PLAN_PRICES_PAISE: Record<PaidPlan, Record<BillingCycle, number | null>> = {
  pro: {
    monthly: PLANS.pro.monthlyInr * 100,
    annual: PLANS.pro.annualInr * 100,
    founding_monthly: FOUNDING_OFFER.monthlyInr * 100,
  },
  studio: {
    monthly: PLANS.studio.monthlyInr * 100,
    annual: PLANS.studio.annualInr * 100,
    founding_monthly: null, // founding price applies to Pro only
  },
};

/** Pre-rebuild Growth price, honoured only for in-flight legacy orders. */
export const LEGACY_GROWTH_MONTHLY_PAISE = 499 * 100;

export function isPaidPlan(value: unknown): value is PaidPlan {
  return value === "pro" || value === "studio";
}

export function pricePaiseFor(plan: PaidPlan, cycle: BillingCycle): number | null {
  return PLAN_PRICES_PAISE[plan][cycle] ?? null;
}

export function periodDaysFor(cycle: BillingCycle): number {
  return cycle === "annual" ? 365 : 30;
}

/**
 * Founding pricing (₹499/mo Pro, first 50 Pune studios) is founder-
 * granted, never self-serve: checkout honours it only when the
 * signed-in account email is on the server-side allowlist
 * FOUNDING_STUDIO_EMAILS (comma-separated env). The founder adds a
 * studio after the demo call and removes it after the 12-month lock;
 * the 50-studio cap is enforced by controlling that list.
 */
export function isFoundingEligible(email: string | null | undefined): boolean {
  if (!email) return false;
  const allowlist = (process.env.FOUNDING_STUDIO_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return allowlist.includes(email.trim().toLowerCase());
}

type AdminClient = ReturnType<typeof createAdminClient>;

export type ActivatePlanResult =
  | { ok: true; plan: PaidPlan; planExpiry: string; alreadyActive: boolean }
  | { ok: false; status: number; error: string };

export async function activatePlanPayment(
  admin: AdminClient,
  args: {
    orderId: string;
    paymentId: string;
    /** Amount actually paid, in paise, as reported by Razorpay. */
    amountPaise: number;
    /** When set (checkout verify path), the order must belong to this user. */
    expectedUserId?: string;
  }
): Promise<ActivatePlanResult> {
  const { data: subscription } = await admin
    .from("subscriptions")
    .select("id, user_id, plan_type, billing_cycle, amount, status, razorpay_payment_id")
    .eq("razorpay_order_id", args.orderId)
    .maybeSingle();

  if (!subscription) {
    return { ok: false, status: 404, error: "Payment order not found" };
  }
  if (args.expectedUserId && subscription.user_id !== args.expectedUserId) {
    return { ok: false, status: 403, error: "Not authorized" };
  }
  // Legacy in-flight orders may still say plan_type="growth" (₹499);
  // they activate as Pro. New orders only write pro/studio.
  const isLegacyGrowth = subscription.plan_type === "growth";
  if (!isLegacyGrowth && !isPaidPlan(subscription.plan_type)) {
    return { ok: false, status: 400, error: "Order is not a plan payment" };
  }
  const plan = normalizePlanId(subscription.plan_type) as PaidPlan;
  const cycle: BillingCycle =
    subscription.billing_cycle === "annual" || subscription.billing_cycle === "founding_monthly"
      ? subscription.billing_cycle
      : "monthly";
  const catalogPaise = isLegacyGrowth
    ? LEGACY_GROWTH_MONTHLY_PAISE
    : pricePaiseFor(plan, cycle);
  if (catalogPaise === null) {
    return { ok: false, status: 400, error: "Billing cycle is not available for this plan" };
  }

  // subscriptions.amount is stored in rupees (see order creation).
  const expectedPaise = Math.round(Number(subscription.amount) * 100);
  if (!Number.isFinite(expectedPaise) || expectedPaise !== catalogPaise) {
    return { ok: false, status: 400, error: "Order amount does not match plan price" };
  }
  if (args.amountPaise !== expectedPaise) {
    return { ok: false, status: 400, error: "Paid amount does not match plan price" };
  }

  if (subscription.status === "active") {
    if (subscription.razorpay_payment_id === args.paymentId) {
      const { data: profile } = await admin
        .from("profiles")
        .select("plan_expiry")
        .eq("user_id", subscription.user_id)
        .maybeSingle();
      return {
        ok: true,
        plan,
        planExpiry: profile?.plan_expiry ?? new Date().toISOString(),
        alreadyActive: true,
      };
    }
    return { ok: false, status: 409, error: "Order already activated with a different payment" };
  }

  const now = new Date();
  // Renewing the same plan early stacks on the remaining time; a fresh
  // purchase or a plan switch starts a new 30-day period from now.
  const { data: profile } = await admin
    .from("profiles")
    .select("plan, plan_expiry")
    .eq("user_id", subscription.user_id)
    .maybeSingle();
  const currentExpiry = profile?.plan_expiry ? new Date(profile.plan_expiry) : null;
  const base =
    normalizePlanId(profile?.plan) === plan && currentExpiry && currentExpiry.getTime() > now.getTime()
      ? currentExpiry
      : now;
  const planExpiry = new Date(base.getTime() + periodDaysFor(cycle) * 24 * 60 * 60 * 1000);

  const { error: subError } = await admin
    .from("subscriptions")
    .update({
      status: "active",
      razorpay_payment_id: args.paymentId,
      current_period_start: now.toISOString(),
      current_period_end: planExpiry.toISOString(),
      last_payment_attempt: now.toISOString(),
      updated_at: now.toISOString(),
    })
    .eq("id", subscription.id);
  if (subError) throw subError;

  const { error: profileError } = await admin
    .from("profiles")
    .update({
      plan,
      subscription_status: "active",
      // Founding marker stays on the subscription row; the profile
      // only ever stores monthly/annual.
      billing_cycle: cycle === "annual" ? "annual" : "monthly",
      plan_expiry: planExpiry.toISOString(),
      updated_at: now.toISOString(),
    })
    .eq("user_id", subscription.user_id);
  if (profileError) throw profileError;

  return { ok: true, plan, planExpiry: planExpiry.toISOString(), alreadyActive: false };
}
