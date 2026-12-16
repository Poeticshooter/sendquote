import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { generateQuoteAI } from "@/lib/ai/generate-quote";
import { AIGenerateSchema } from "@/lib/api-validation";
import { requireAuth, parseError, success } from "@/lib/api-helper";
import { canAccess } from "@/lib/plan-limits";
import { getUserPlan } from "@/lib/plan-gates";
import { checkMemoryRateLimit } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();

    // Per-user AI rate limit: 20 requests per minute
    if (!checkMemoryRateLimit(`ai:${user.id}`, 20, 60_000)) {
      return NextResponse.json({ error: "Too many AI requests. Please wait." }, { status: 429 });
    }

    // Check plan gate — free (and expired) users cannot use AI generation
    const { plan } = await getUserPlan();
    if (!canAccess("ai_generation", plan)) {
      return NextResponse.json({ error: "AI generation not available on your plan" }, { status: 403 });
    }

    const body = await request.json();
    const { description } = AIGenerateSchema.parse(body);
    const result = await generateQuoteAI(description);
    return success(result);
  } catch (e) {
    Sentry.captureException(e);
    return parseError(e);
  }
}
