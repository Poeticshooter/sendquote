import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

/**
 * Rebuild MVP (2026-12-26): interior-studio positioning.
 * Pins pricing (Free/Pro/Studio + founding), interior BOQ templates,
 * CSV import, WhatsApp share/follow-up copy, env-gated WhatsApp API
 * no-op, and demo lead capture storage fallback.
 */

const leadState = vi.hoisted(() => ({
  inserts: [] as Record<string, unknown>[],
  extendedFails: true,
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(() => ({
    from: vi.fn(() => ({
      insert: vi.fn(async (payload: Record<string, unknown>) => {
        leadState.inserts.push(payload);
        // Simulate pre-migration DB: extended columns do not exist yet.
        if (leadState.extendedFails && "studio_name" in payload) {
          return { error: { code: "42703", message: "column studio_name does not exist" } };
        }
        return { error: null };
      }),
      update: vi.fn(() => ({ eq: vi.fn(async () => ({ error: null })) })),
    })),
  })),
}));

describe("plans — canonical pricing", () => {
  it("Free 3 deal rooms / Pro ₹999 (₹799 annual) / Studio ₹2,499 (₹1,999 annual)", async () => {
    const { PLANS, PUBLIC_PLANS, annualPerMonthInr, annualSavingPercent } = await import("@/lib/plans");
    expect(PUBLIC_PLANS.map((p) => p.id)).toEqual(["free", "pro", "studio"]);
    expect(PLANS.free.activeDealRooms).toBe(3);
    expect(PLANS.free.monthlyInr).toBe(0);
    expect(PLANS.pro.monthlyInr).toBe(999);
    expect(annualPerMonthInr(PLANS.pro)).toBe(799);
    expect(PLANS.pro.annualInr).toBe(9588);
    expect(PLANS.pro.seatsIncluded).toBe(3);
    expect(PLANS.studio.monthlyInr).toBe(2499);
    expect(annualPerMonthInr(PLANS.studio)).toBe(1999);
    expect(PLANS.studio.annualInr).toBe(23988);
    expect(PLANS.studio.seatsIncluded).toBe(10);
    expect(annualSavingPercent(PLANS.pro)).toBe(20);
    expect(PLANS.pro.featured).toBe(true);
  });

  it("founding offer: ₹499/mo, 50 studios, 12-month lock, ₹2,999 setup waived", async () => {
    const { FOUNDING_OFFER } = await import("@/lib/plans");
    expect(FOUNDING_OFFER.monthlyInr).toBe(499);
    expect(FOUNDING_OFFER.studioCap).toBe(50);
    expect(FOUNDING_OFFER.lockMonths).toBe(12);
    expect(FOUNDING_OFFER.setupFeeInr).toBe(2999);
    expect(FOUNDING_OFFER.setupWaivedForFounding).toBe(true);
  });

  it("normalizePlanId: legacy growth → pro, unknown → free, never paid by accident", async () => {
    const { normalizePlanId } = await import("@/lib/plans");
    expect(normalizePlanId("growth")).toBe("pro");
    expect(normalizePlanId("pro")).toBe("pro");
    expect(normalizePlanId("studio")).toBe("studio");
    expect(normalizePlanId("enterprise")).toBe("enterprise");
    expect(normalizePlanId("free")).toBe("free");
    expect(normalizePlanId("platinum-ultra")).toBe("free");
    expect(normalizePlanId(null)).toBe("free");
    expect(normalizePlanId(undefined)).toBe("free");
  });

  it("payment prices derive from plans.ts for monthly/annual/founding", async () => {
    const { pricePaiseFor, periodDaysFor, isFoundingEligible } = await import(
      "@/lib/payments/plan-activation"
    );
    expect(pricePaiseFor("pro", "monthly")).toBe(99900);
    expect(pricePaiseFor("pro", "annual")).toBe(958800);
    expect(pricePaiseFor("pro", "founding_monthly")).toBe(49900);
    expect(pricePaiseFor("studio", "monthly")).toBe(249900);
    expect(pricePaiseFor("studio", "annual")).toBe(2398800);
    expect(pricePaiseFor("studio", "founding_monthly")).toBeNull();
    expect(periodDaysFor("annual")).toBe(365);
    expect(periodDaysFor("monthly")).toBe(30);
    // Founding is allowlist-only.
    vi.stubEnv("FOUNDING_STUDIO_EMAILS", "founder-studio@example.com, other@example.com");
    expect(isFoundingEligible("Founder-Studio@example.com")).toBe(true);
    expect(isFoundingEligible("random@example.com")).toBe(false);
    expect(isFoundingEligible(null)).toBe(false);
    vi.unstubAllEnvs();
  });
});

describe("interior BOQ templates", () => {
  it("2BHK template is room-wise with Pune rate ranges and optional lines", async () => {
    const { INTERIOR_2BHK_TEMPLATE, templateLineItems, templateSubtotal } = await import(
      "@/lib/interior-boq"
    );
    const rooms = new Set(INTERIOR_2BHK_TEMPLATE.items.map((i) => i.room));
    for (const room of ["Living Room", "Kitchen", "Master Bedroom", "Bathrooms", "False Ceiling", "Electrical", "Painting"]) {
      expect(rooms.has(room), `missing room ${room}`).toBe(true);
    }
    for (const item of INTERIOR_2BHK_TEMPLATE.items) {
      expect(item.rate).toBeGreaterThanOrEqual(item.rateRangeInr[0]);
      expect(item.rate).toBeLessThanOrEqual(item.rateRangeInr[1]);
      expect(item.quantity).toBeGreaterThan(0);
    }
    expect(INTERIOR_2BHK_TEMPLATE.items.some((i) => i.optional)).toBe(true);
    expect(templateLineItems(INTERIOR_2BHK_TEMPLATE).every((i) => i.description.includes("—"))).toBe(true);
    expect(templateSubtotal(INTERIOR_2BHK_TEMPLATE)).toBeGreaterThan(300000);
    expect(INTERIOR_2BHK_TEMPLATE.terms).toContain("10% booking advance");
  });

  it("picks 3BHK / kitchen / 2BHK templates from description", async () => {
    const { pickInteriorTemplate, isInteriorDescription } = await import("@/lib/interior-boq");
    expect(pickInteriorTemplate("3BHK interiors in Wagholi").id).toBe("interior-3bhk-essentials");
    expect(pickInteriorTemplate("modular kitchen for a flat").id).toBe("modular-kitchen-pune");
    expect(pickInteriorTemplate("2bhk turnkey interiors").id).toBe("interior-2bhk-essentials");
    expect(isInteriorDescription("interior design for a 2BHK")).toBe(true);
    expect(isInteriorDescription("logo and brand identity")).toBe(false);
  });

  it("AI fallback generates a room-wise interior BOQ (not brand design)", async () => {
    vi.stubEnv("GROQ_API_KEY", "placeholder");
    vi.stubEnv("MISTRAL_API_KEY", "placeholder");
    vi.stubEnv("OPENROUTER_API_KEY", "placeholder");
    vi.stubEnv("CEREBRAS_API_KEY", "placeholder");
    vi.stubEnv("GEMINI_API_KEY", "placeholder");
    vi.resetModules();
    const { generateQuoteAI } = await import("@/lib/ai/generate-quote");
    const result = await generateQuoteAI("interior design for a 2BHK in Kharadi with modular kitchen and wardrobes");
    expect(result.items.length).toBeGreaterThanOrEqual(10);
    expect(result.items.some((i) => i.description.startsWith("Kitchen —"))).toBe(true);
    expect(result.items.some((i) => i.description.startsWith("Optional:"))).toBe(true);
    expect(result.terms).toContain("booking advance");
    expect(result.subtotal).toBeGreaterThan(0);
    vi.unstubAllEnvs();
  });
});

describe("CSV line-item import", () => {
  it("parses header CSV with room/unit and ₹/comma numbers", async () => {
    const { parseLineItemsCsv } = await import("@/lib/csv-import");
    const { items, errors } = parseLineItemsCsv(
      [
        "room,description,quantity,unit,rate",
        'Living Room,"TV unit, laminate finish",60,sq.ft,"₹1,800"',
        "Kitchen,Modular units,14,rft,3500",
      ].join("\n")
    );
    expect(errors).toEqual([]);
    expect(items).toEqual([
      { description: "Living Room — TV unit, laminate finish (sq.ft)", quantity: 60, rate: 1800 },
      { description: "Kitchen — Modular units (rft)", quantity: 14, rate: 3500 },
    ]);
  });

  it("parses headerless rows and amount-only rows", async () => {
    const { parseLineItemsCsv } = await import("@/lib/csv-import");
    expect(parseLineItemsCsv("Wardrobe,54,1900").items).toEqual([
      { description: "Wardrobe", quantity: 54, rate: 1900 },
    ]);
    const amountOnly = parseLineItemsCsv("description,amount\nPooja unit,28000");
    expect(amountOnly.items).toEqual([{ description: "Pooja unit", quantity: 1, rate: 28000 }]);
  });

  it("reports bad rows instead of guessing", async () => {
    const { parseLineItemsCsv } = await import("@/lib/csv-import");
    const { items, errors } = parseLineItemsCsv(
      "description,quantity,rate\nGood item,2,1000\nBad qty,abc,1000\n,1,500\nNo rate,1,"
    );
    expect(items).toHaveLength(1);
    expect(errors).toHaveLength(3);
    expect(parseLineItemsCsv("").errors.length).toBeGreaterThan(0);
  });
});

describe("WhatsApp share + follow-ups", () => {
  it("builds direct wa.me links and day 1/3/7 messages", async () => {
    const { getWhatsAppFollowUpMessage, getWhatsAppQuoteLink, normalizeIndianPhone, getQuoteViewAlertCopy } =
      await import("@/lib/share");
    expect(normalizeIndianPhone("+91 98765 43210")).toBe("919876543210");
    expect(normalizeIndianPhone("09876543210")).toBe("919876543210");
    expect(normalizeIndianPhone("12345")).toBeNull();

    const day1 = getWhatsAppFollowUpMessage({
      day: 1, clientName: "Priya", businessName: "Sharma Interiors",
      quoteNumber: "Q-1", quoteUrl: "https://sendquote.in/q/abc", total: 850000,
      clientPhone: "9876543210",
    });
    expect(day1.startsWith("https://wa.me/919876543210?text=")).toBe(true);
    expect(decodeURIComponent(day1)).toContain("toggle the optional items");

    const day7 = getWhatsAppFollowUpMessage({
      day: 7, clientName: "Priya", businessName: "Sharma Interiors",
      quoteNumber: "Q-1", quoteUrl: "https://sendquote.in/q/abc",
    });
    expect(decodeURIComponent(day7)).toContain("no more reminders");

    const quoteLink = getWhatsAppQuoteLink({
      clientName: "Priya", businessName: "Sharma Interiors", quoteNumber: "Q-1",
      quoteUrl: "https://sendquote.in/q/abc", total: 850000, clientPhone: "+91 98765 43210",
    });
    expect(quoteLink.startsWith("https://wa.me/919876543210?text=")).toBe(true);

    expect(getQuoteViewAlertCopy({ clientName: "Priya", quoteNumber: "Q-1", viewCount: 3, quoteUrl: "u" }))
      .toContain("3 views");
  });

  it("WhatsApp API module is a logged no-op without env", async () => {
    vi.stubEnv("WHATSAPP_TOKEN", "");
    vi.stubEnv("WHATSAPP_PHONE_NUMBER_ID", "");
    const { isWhatsAppApiConfigured, sendFollowUpTemplate, followUpTemplateName } = await import(
      "@/lib/whatsapp/api"
    );
    expect(isWhatsAppApiConfigured()).toBe(false);
    const result = await sendFollowUpTemplate({
      toPhone: "9876543210", day: 3, clientName: "Priya",
      businessName: "Sharma Interiors", quoteNumber: "Q-1", quoteUrl: "https://sendquote.in/q/abc",
    });
    expect(result).toEqual({ sent: false, reason: "not_configured" });
    expect(followUpTemplateName(1)).toBe("sendquote_followup_day1");
    vi.unstubAllEnvs();
  });
});

describe("POST /api/demo-lead — founder lead capture", () => {
  let ip = 0;
  function demoRequest(body: Record<string, unknown>) {
    ip += 1;
    return new NextRequest("https://sendquote.in/api/demo-lead", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": `198.51.100.${ip}` },
      body: JSON.stringify(body),
    });
  }
  const valid = {
    name: "Priya Sharma", studio: "Sharma Interiors", phone: "+91 98765 43210",
    city: "Pune", monthly_quotes: "6-15",
  };

  beforeEach(() => {
    leadState.inserts = [];
    leadState.extendedFails = true;
  });
  afterEach(() => vi.unstubAllEnvs());

  it("stores via legacy fallback before the demo-leads migration is applied", async () => {
    const { POST } = await import("@/app/api/demo-lead/route");
    const res = await POST(demoRequest(valid));
    expect(res.status).toBe(200);
    // Extended attempt failed (no columns), legacy insert succeeded.
    expect(leadState.inserts).toHaveLength(2);
    const legacy = leadState.inserts[1];
    expect(legacy.source).toBe("demo_quote_rebuild");
    expect(String(legacy.email)).toContain("919876543210");
    expect(JSON.parse(String(legacy.notes))).toMatchObject({
      studio: "Sharma Interiors", city: "Pune", monthly_quotes: "6-15",
    });
  });

  it("rejects invalid phone and missing fields", async () => {
    const { POST } = await import("@/app/api/demo-lead/route");
    expect((await POST(demoRequest({ ...valid, phone: "12345" }))).status).toBe(400);
    expect((await POST(demoRequest({ name: "Priya" }))).status).toBe(400);
    expect(leadState.inserts).toHaveLength(0);
  });

  it("honeypot submissions store nothing", async () => {
    const { POST } = await import("@/app/api/demo-lead/route");
    const res = await POST(demoRequest({ ...valid, website: "https://spam.example" }));
    expect(res.status).toBe(200);
    expect(leadState.inserts).toHaveLength(0);
  });
});
