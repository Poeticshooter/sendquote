import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

/**
 * Critical flow: plan limits and gates.
 *
 * Pins the free-tier contract (3 active deal rooms, AI allowance), the
 * paid gates, legacy "growth" → "pro" normalization, and — the part
 * that silently leaked revenue — that an expired or cancelled
 * subscription falls back to free limits even when the stored plan
 * name still says pro/studio.
 */

const state = vi.hoisted(() => ({
  user: { id: "user-1" } as null | { id: string },
  profile: null as null | Record<string, unknown>,
  quoteCount: 0,
  countSince: null as null | string,
  aiCalls: 0,
  aiUsed: 0,
  aiRecorded: 0,
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    auth: { getUser: vi.fn(async () => ({ data: { user: state.user }, error: null })) },
    from: vi.fn((table: string) => {
      if (table === "profiles") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              single: vi.fn(async () => ({ data: state.profile, error: null })),
            })),
          })),
        };
      }
      if (table === "analytics_events") {
        const builder = {
          eq: vi.fn(() => builder),
          gte: vi.fn(() => Promise.resolve({ count: state.aiUsed, error: null })),
        };
        return {
          select: vi.fn(() => builder),
          insert: vi.fn(async () => {
            state.aiRecorded += 1;
            return { error: null };
          }),
        };
      }
      // quotes count query: .select("*", {count, head}).eq(...).eq(...).in(...)
      const builder = {
        eq: vi.fn(() => builder),
        in: vi.fn((_col: string, statuses: string[]) => {
          state.countSince = statuses.join(",");
          return Promise.resolve({ count: state.quoteCount, error: null });
        }),
        gte: vi.fn((_col: string, since: string) => {
          state.countSince = since;
          return Promise.resolve({ count: state.quoteCount, error: null });
        }),
      };
      return { select: vi.fn(() => builder) };
    }),
  })),
}));

vi.mock("@/lib/ai/generate-quote", () => ({
  generateQuoteAI: vi.fn(async () => {
    state.aiCalls += 1;
    return { items: [{ description: "Website", quantity: 1, rate: 50000 }] };
  }),
}));

const future = () => new Date(Date.now() + 30 * 86_400_000).toISOString();
const past = () => new Date(Date.now() - 86_400_000).toISOString();

describe("plan limits table", () => {
  it("free tier: 3 active deal rooms, 1 seat, no paid features", async () => {
    const { PLAN_LIMITS, canAccess } = await import("@/lib/plan-limits");
    expect(PLAN_LIMITS.free.active_deal_rooms).toBe(3);
    expect(PLAN_LIMITS.free.team_members).toBe(1);
    for (const feature of [
      "crm_sync", "approval_workflows", "ai_followups", "buyer_chat",
      "analytics", "api_access", "custom_branding", "contract_automation",
    ] as const) {
      expect(canAccess(feature, "free"), `free must not access ${feature}`).toBe(false);
    }
  });

  it("free AI allowance: 5 generations/month so users reach the headline feature", async () => {
    const { PLAN_LIMITS, canAccess } = await import("@/lib/plan-limits");
    expect(PLAN_LIMITS.free.ai_generations_per_month).toBe(5);
    expect(PLAN_LIMITS.free.ai_generation).toBe(true);
    expect(canAccess("ai_generation", "free")).toBe(true);
    // Paid plans are unlimited (99999 sentinel), not merely a bigger cap.
    expect(PLAN_LIMITS.pro.ai_generations_per_month).toBeGreaterThanOrEqual(99999);
    expect(PLAN_LIMITS.studio.ai_generations_per_month).toBeGreaterThanOrEqual(99999);
  });

  it("pro unlocks AI/CRM/chat but not API/branding/contracts; pro unlocks all", async () => {
    const { canAccess } = await import("@/lib/plan-limits");
    expect(canAccess("ai_generation", "pro")).toBe(true);
    expect(canAccess("crm_sync", "pro")).toBe(true);
    expect(canAccess("buyer_chat", "pro")).toBe(true);
    expect(canAccess("api_access", "pro")).toBe(false);
    expect(canAccess("custom_branding", "pro")).toBe(true);
    expect(canAccess("approval_workflows", "pro")).toBe(false);
    expect(canAccess("contract_automation", "pro")).toBe(false);
    expect(canAccess("api_access", "studio")).toBe(true);
    expect(canAccess("custom_branding", "studio")).toBe(true);
    expect(canAccess("contract_automation", "studio")).toBe(true);
    expect(canAccess("contract_automation", "enterprise")).toBe(true);
  });

  it("unknown plan names fall back to free limits, never to unlimited", async () => {
    const { canAccess } = await import("@/lib/plan-limits");
    // @ts-expect-error deliberately invalid plan
    expect(canAccess("api_access", "platinum-ultra")).toBe(false);
    // @ts-expect-error deliberately invalid plan
    expect(canAccess("crm_sync", "platinum-ultra")).toBe(false);
  });
});

describe("getUserPlan — expiry / cancellation fallback", () => {
  beforeEach(() => {
    state.user = { id: "user-1" };
    state.profile = { plan: "free", plan_expiry: null, subscription_status: null };
  });

  it("returns the stored plan while the subscription is active", async () => {
    state.profile = { plan: "growth", plan_expiry: future(), subscription_status: "active" };
    const { getUserPlan } = await import("@/lib/plan-gates");
    const { plan, limits } = await getUserPlan();
    expect(plan).toBe("pro"); // legacy growth normalizes to pro
    expect(limits.ai_generation).toBe(true);
  });

  it("expired legacy growth subscription falls back to free (one payment ≠ lifetime)", async () => {
    state.profile = { plan: "growth", plan_expiry: past(), subscription_status: "active" };
    const { getUserPlan } = await import("@/lib/plan-gates");
    const { plan, limits } = await getUserPlan();
    expect(plan).toBe("free");
    expect(limits.active_deal_rooms).toBe(3);
    expect(limits.ai_generations_per_month).toBe(5); // free allowance, not unlimited
  });

  it.each(["cancelled", "past_due", "expired", "inactive"])(
    "subscription_status=%s falls back to free even before plan_expiry",
    async (subscription_status) => {
      state.profile = { plan: "pro", plan_expiry: future(), subscription_status };
      const { getUserPlan } = await import("@/lib/plan-gates");
      expect((await getUserPlan()).plan).toBe("free");
    },
  );

  it("trialing subscriptions keep their plan", async () => {
    state.profile = { plan: "growth", plan_expiry: future(), subscription_status: "trialing" };
    const { getUserPlan } = await import("@/lib/plan-gates");
    expect((await getUserPlan()).plan).toBe("pro");
  });

  it("missing profile defaults to free; unauthenticated throws", async () => {
    const { getUserPlan } = await import("@/lib/plan-gates");
    state.profile = null;
    expect((await getUserPlan()).plan).toBe("free");

    state.user = null;
    await expect(getUserPlan()).rejects.toThrow("Not authenticated");
  });
});

describe("checkQuoteLimit — active deal rooms", () => {
  beforeEach(() => {
    state.user = { id: "user-1" };
    state.profile = { plan: "free", plan_expiry: null, subscription_status: null };
    state.countSince = null;
  });

  it("free user: 2 active is allowed, 3 active (the limit) is blocked", async () => {
    const { checkQuoteLimit } = await import("@/lib/plan-gates");

    state.quoteCount = 2;
    expect(await checkQuoteLimit()).toEqual({ allowed: true, used: 2, limit: 3 });

    state.quoteCount = 3;
    expect(await checkQuoteLimit()).toEqual({ allowed: false, used: 3, limit: 3 });

    state.quoteCount = 4;
    expect((await checkQuoteLimit()).allowed).toBe(false);
  });

  it("counts only active deal-room statuses (accepted/expired free a slot)", async () => {
    state.quoteCount = 0;
    const { checkQuoteLimit } = await import("@/lib/plan-gates");
    await checkQuoteLimit();
    expect(state.countSince).toBe("draft,sent,opened,changes_requested");
  });

  it("paid plans are not blocked at free-tier volumes", async () => {
    state.profile = { plan: "growth", plan_expiry: future(), subscription_status: "active" };
    state.quoteCount = 500;
    const { checkQuoteLimit } = await import("@/lib/plan-gates");
    expect((await checkQuoteLimit()).allowed).toBe(true);
  });

  it("expired paid user is held to the free limit", async () => {
    state.profile = { plan: "growth", plan_expiry: past(), subscription_status: "active" };
    state.quoteCount = 3;
    const { checkQuoteLimit } = await import("@/lib/plan-gates");
    const result = await checkQuoteLimit();
    expect(result).toEqual({ allowed: false, used: 3, limit: 3 });
  });
});

describe("checkAiGenerationLimit — free allowance boundary", () => {
  beforeEach(() => {
    state.user = { id: "user-1" };
    state.profile = { plan: "free", plan_expiry: null, subscription_status: null };
    state.aiUsed = 0;
  });

  it("free user: 4 used is allowed, 5 used (allowance exhausted) is blocked", async () => {
    const { checkAiGenerationLimit } = await import("@/lib/plan-gates");
    state.aiUsed = 4;
    expect(await checkAiGenerationLimit()).toMatchObject({ allowed: true, used: 4, limit: 5, plan: "free" });
    state.aiUsed = 5;
    expect(await checkAiGenerationLimit()).toMatchObject({ allowed: false, used: 5, limit: 5 });
  });

  it("paid user is unlimited regardless of usage", async () => {
    state.profile = { plan: "growth", plan_expiry: future(), subscription_status: "active" };
    state.aiUsed = 10_000;
    const { checkAiGenerationLimit } = await import("@/lib/plan-gates");
    expect((await checkAiGenerationLimit()).allowed).toBe(true);
  });

  it("expired paid user drops to the free allowance", async () => {
    state.profile = { plan: "growth", plan_expiry: past(), subscription_status: "active" };
    state.aiUsed = 5;
    const { checkAiGenerationLimit } = await import("@/lib/plan-gates");
    expect(await checkAiGenerationLimit()).toMatchObject({ allowed: false, limit: 5, plan: "free" });
  });
});

describe("POST /api/ai/generate — plan gate enforcement", () => {
  beforeEach(() => {
    state.user = { id: "user-1" };
    state.aiCalls = 0;
    state.aiUsed = 0;
    state.aiRecorded = 0;
  });

  function aiRequest() {
    return new NextRequest("https://sendquote.in/api/ai/generate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ description: "Website design for a dental clinic" }),
    });
  }

  it("free user within the allowance can generate, and usage is recorded", async () => {
    state.profile = { plan: "free", plan_expiry: null, subscription_status: null };
    state.aiUsed = 4; // one generation left this month
    const { POST } = await import("@/app/api/ai/generate/route");
    const response = await POST(aiRequest());
    expect(response.status).toBe(200);
    expect(state.aiCalls).toBe(1);
    expect(state.aiRecorded).toBe(1);
  });

  it("free user who exhausted the allowance gets 403 and the AI provider is never called", async () => {
    state.profile = { plan: "free", plan_expiry: null, subscription_status: null };
    state.aiUsed = 5;
    const { POST } = await import("@/app/api/ai/generate/route");
    const response = await POST(aiRequest());
    expect(response.status).toBe(403);
    const body = await response.json();
    expect(body.code).toBe("ai_limit_reached");
    expect(body.limit).toBe(5);
    expect(state.aiCalls).toBe(0);
    expect(state.aiRecorded).toBe(0);
  });

  it("expired growth user is held to the free allowance, not unlimited", async () => {
    state.profile = { plan: "growth", plan_expiry: past(), subscription_status: "active" };
    state.aiUsed = 5;
    const { POST } = await import("@/app/api/ai/generate/route");
    expect((await POST(aiRequest())).status).toBe(403);
    expect(state.aiCalls).toBe(0);
  });

  it("active legacy growth (pro) user can generate", async () => {
    state.profile = { plan: "growth", plan_expiry: future(), subscription_status: "active" };
    const { POST } = await import("@/app/api/ai/generate/route");
    const response = await POST(aiRequest());
    expect(response.status).toBe(200);
    expect(state.aiCalls).toBe(1);
  });

  it("unauthenticated request is 401", async () => {
    state.user = null;
    const { POST } = await import("@/app/api/ai/generate/route");
    expect((await POST(aiRequest())).status).toBe(401);
    expect(state.aiCalls).toBe(0);
  });
});
