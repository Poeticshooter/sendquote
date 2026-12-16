import { createClient } from "./supabase/server";
import { PLAN_LIMITS } from "./plan-limits";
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

  let plan = (profile?.plan || "free") as PlanTier;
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

export async function checkQuoteLimit(): Promise<{ allowed: boolean; used: number; limit: number }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const plan = await getUserPlan();
  const limit = plan.limits.quotes_per_month;

  // Month boundary in IST (UTC+5:30), the product's home timezone,
  // regardless of the server's timezone.
  const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const startOfMonth = new Date(Date.UTC(
    istNow.getUTCFullYear(), istNow.getUTCMonth(), 1,
  ) - 5.5 * 60 * 60 * 1000);

  const { count } = await supabase
    .from("quotes")
    .select("*", { count: "exact", head: true })
    .eq("user_id", user.id)
    .gte("created_at", startOfMonth.toISOString());

  const used = count || 0;
  return { allowed: used < limit, used, limit };
}
