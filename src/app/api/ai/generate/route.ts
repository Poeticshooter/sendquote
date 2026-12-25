import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { generateQuoteAI } from "@/lib/ai/generate-quote";
import { AIGenerateSchema } from "@/lib/api-validation";
import { requireAuth, parseError, success } from "@/lib/api-helper";
import { PLANS, formatInr } from "@/lib/plans";
import { checkAiGenerationLimit, recordAiGeneration } from "@/lib/plan-gates";
import { checkMemoryRateLimit } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();

    // Per-user AI rate limit: 20 requests per minute
    if (!checkMemoryRateLimit(`ai:${user.id}`, 20, 60_000)) {
      return NextResponse.json({ error: "Too many AI requests. Please wait." }, { status: 429 });
    }

    // Plan gate — free Starter includes a monthly AI allowance
    // (plans.ts); paid plans are unlimited. Expired plans fall back
    // to free limits inside getUserPlan().
    const aiLimit = await checkAiGenerationLimit();
    if (!aiLimit.allowed) {
      return NextResponse.json(
        {
          error: `You've used all ${aiLimit.limit} free AI generations this month. Upgrade to Growth (${formatInr(PLANS.growth.monthlyInr)}/mo) for unlimited AI generation.`,
          code: "ai_limit_reached",
          used: aiLimit.used,
          limit: aiLimit.limit,
        },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { description } = AIGenerateSchema.parse(body);
    const result = await generateQuoteAI(description);
    await recordAiGeneration();
    return success(result);
  } catch (e) {
    Sentry.captureException(e);
    return parseError(e);
  }
}
