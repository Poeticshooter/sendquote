import { PLANS, normalizePlanId } from "./plans";
import type { PlanId } from "./plans";

export type PlanTier = PlanId;
export { normalizePlanId };

/**
 * Plan gates, derived from the single source of truth in plans.ts.
 * Change prices/limits there, never here.
 *
 * Free includes 3 active deal rooms + 5 AI generations/month so a
 * studio can run real client quotes before paying. Legacy stored plan
 * "growth" normalizes to "pro" (see plans.ts normalizePlanId).
 */
export interface PlanLimits {
  /** Active deal rooms (draft/sent/opened/changes_requested) allowed. */
  active_deal_rooms: number;
  ai_generation: boolean;
  ai_generations_per_month: number;
  crm_sync: boolean;
  approval_workflows: boolean;
  ai_followups: boolean;
  buyer_chat: boolean;
  analytics: boolean;
  api_access: boolean;
  custom_branding: boolean;
  contract_automation: boolean;
  team_members: number;
}

function toLimits(plan: (typeof PLANS)[PlanId]): PlanLimits {
  return {
    active_deal_rooms: plan.activeDealRooms,
    ai_generation: plan.aiGenerationsPerMonth > 0,
    ai_generations_per_month: plan.aiGenerationsPerMonth,
    team_members: plan.seatsIncluded,
    ...plan.limits,
  };
}

export const PLAN_LIMITS: Record<PlanTier, PlanLimits> = {
  free: toLimits(PLANS.free),
  pro: toLimits(PLANS.pro),
  studio: toLimits(PLANS.studio),
  enterprise: toLimits(PLANS.enterprise),
};

/** Limits for any stored plan value (legacy "growth" → pro, unknown → free). */
export function limitsForPlan(value: unknown): PlanLimits {
  return PLAN_LIMITS[normalizePlanId(value)];
}

export function canAccess(feature: keyof PlanLimits, plan: PlanTier): boolean {
  const limits = PLAN_LIMITS[normalizePlanId(plan)];
  return limits[feature] === true || (typeof limits[feature] === "number" && (limits[feature] as number) > 0);
}
