import { PLANS } from "./plans";
import type { PlanId } from "./plans";

export type PlanTier = PlanId;

/**
 * Plan gates, derived from the single source of truth in plans.ts.
 * Change prices/limits there, never here.
 *
 * Free (Starter) deliberately includes 5 AI generations/month so new users
 * reach the headline feature before paying; the monthly cap is enforced
 * in plan-gates.ts (checkAiGenerationLimit) via analytics_events.
 */
export interface PlanLimits {
  quotes_per_month: number;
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
    quotes_per_month: plan.quotesPerMonth,
    ai_generation: plan.aiGenerationsPerMonth > 0,
    ai_generations_per_month: plan.aiGenerationsPerMonth,
    team_members: plan.seatsIncluded,
    ...plan.limits,
  };
}

export const PLAN_LIMITS: Record<PlanTier, PlanLimits> = {
  free: toLimits(PLANS.free),
  growth: toLimits(PLANS.growth),
  pro: toLimits(PLANS.pro),
  enterprise: toLimits(PLANS.enterprise),
};

export function canAccess(feature: keyof PlanLimits, plan: PlanTier): boolean {
  const limits = PLAN_LIMITS[plan] || PLAN_LIMITS.free;
  return limits[feature] === true || (typeof limits[feature] === "number" && (limits[feature] as number) > 0);
}
