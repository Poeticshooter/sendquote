import "server-only";
import type { createAdminClient } from "@/lib/supabase/admin";
import { PLANS } from "@/lib/plans";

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
 * Monthly plan prices in paise, derived from the canonical pricing in
 * src/lib/plans.ts (Growth ₹499/mo, Pro ₹999/mo) so billing can never
 * drift from the pricing pages.
 */
export const PLAN_PRICES_PAISE = {
  growth: PLANS.growth.monthlyInr * 100,
  pro: PLANS.pro.monthlyInr * 100,
} as const;

export type PaidPlan = keyof typeof PLAN_PRICES_PAISE;

export function isPaidPlan(value: unknown): value is PaidPlan {
  return value === "growth" || value === "pro";
}

const PLAN_PERIOD_DAYS = 30;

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
    .select("id, user_id, plan_type, amount, status, razorpay_payment_id")
    .eq("razorpay_order_id", args.orderId)
    .maybeSingle();

  if (!subscription) {
    return { ok: false, status: 404, error: "Payment order not found" };
  }
  if (args.expectedUserId && subscription.user_id !== args.expectedUserId) {
    return { ok: false, status: 403, error: "Not authorized" };
  }
  if (!isPaidPlan(subscription.plan_type)) {
    return { ok: false, status: 400, error: "Order is not a plan payment" };
  }
  const plan = subscription.plan_type;

  // subscriptions.amount is stored in rupees (see order creation).
  const expectedPaise = Math.round(Number(subscription.amount) * 100);
  if (!Number.isFinite(expectedPaise) || expectedPaise !== PLAN_PRICES_PAISE[plan]) {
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
    profile?.plan === plan && currentExpiry && currentExpiry.getTime() > now.getTime()
      ? currentExpiry
      : now;
  const planExpiry = new Date(base.getTime() + PLAN_PERIOD_DAYS * 24 * 60 * 60 * 1000);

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
      billing_cycle: "monthly",
      plan_expiry: planExpiry.toISOString(),
      updated_at: now.toISOString(),
    })
    .eq("user_id", subscription.user_id);
  if (profileError) throw profileError;

  return { ok: true, plan, planExpiry: planExpiry.toISOString(), alreadyActive: false };
}
