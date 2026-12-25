import { createClient } from "./supabase/server";
import { PLAN_LIMITS, normalizePlanId } from "./plan-limits";
import type { PlanTier } from "./plan-limits";

export { PLAN_LIMITS };
export type { PlanTier };

export async function getUserPlan(): Promise<{ plan: PlanTier; limits: typeof PLAN_LIMITS[PlanTier] }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data: profile } = await supabase
    .from("profiles")
    .select("plan, plan_expiry, subscription_status")
    .eq("user_id", user.id)
    .single();

  // Legacy stored "growth" normalizes to "pro"; unknown values to free.
  let plan = normalizePlanId(profile?.plan);
  // An expired or cancelled subscription falls back to free limits,
  // even if the stored plan name still says otherwise.
  const expired = !!profile?.plan_expiry &&
    new Date(profile.plan_expiry).getTime() < Date.now();
  const inactive = !!profile?.subscription_status &&
    !["active", "trialing"].includes(profile.subscription_status);
  if (plan !== "free" && (expired || inactive)) plan = "free";

  const limits = PLAN_LIMITS[plan] || PLAN_LIMITS.free;
  return { plan, limits };
}

/**
 * Active-deal-room cap. Free = 3 active deal rooms (draft, sent,
 * opened or changes_requested, not deleted); accepted/expired/lost
 * quotes free up a slot. Paid plans are unlimited and skip the count.
 */
export const ACTIVE_DEAL_ROOM_STATUSES = ["draft", "sent", "opened", "changes_requested"] as const;

export async function checkQuoteLimit(): Promise<{ allowed: boolean; used: number; limit: number }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const plan = await getUserPlan();
  const limit = plan.limits.active_deal_rooms;
  if (limit >= 99999) return { allowed: true, used: 0, limit };

  const { count } = await supabase
    .from("quotes")
    .select("*", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("is_deleted", false)
    .in("status", [...ACTIVE_DEAL_ROOM_STATUSES]);

  const used = count || 0;
  return { allowed: used < limit, used, limit };
}

/** Month boundary in IST (UTC+5:30), the product's home timezone. */
function startOfCurrentMonthIST(): Date {
  const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  return new Date(Date.UTC(
    istNow.getUTCFullYear(), istNow.getUTCMonth(), 1,
  ) - 5.5 * 60 * 60 * 1000);
}

/**
 * AI generation cap. Free includes 5 generations/month for
 * activation; paid plans are effectively unlimited (see plans.ts).
 * Usage is counted from analytics_events rows written by
 * recordAiGeneration() — no extra table/migration needed, and RLS only
 * lets a user read/insert their own rows. If counting fails we fail
 * open (rate limiting still applies) rather than blocking activation.
 */
export async function checkAiGenerationLimit(): Promise<{
  allowed: boolean; used: number; limit: number; plan: PlanTier;
}> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { plan, limits } = await getUserPlan();
  const limit = limits.ai_generations_per_month;
  if (limit >= 99999) return { allowed: true, used: 0, limit, plan };

  const { count, error } = await supabase
    .from("analytics_events")
    .select("*", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("event_type", "ai_generation")
    .gte("created_at", startOfCurrentMonthIST().toISOString());

  if (error) {
    console.error("[plan-gates] AI usage count failed, allowing:", error.message);
    return { allowed: true, used: 0, limit, plan };
  }
  const used = count || 0;
  return { allowed: used < limit, used, limit, plan };
}

/** Record one successful AI generation against the monthly cap. */
export async function recordAiGeneration(): Promise<void> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const { error } = await supabase.from("analytics_events").insert({
    user_id: user.id,
    event_type: "ai_generation",
    event_data: {},
  });
  if (error) console.error("[plan-gates] AI usage record failed:", error.message);
}
