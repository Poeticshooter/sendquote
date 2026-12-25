import { describe, it, expect, vi, beforeEach } from "vitest";
import type { createQuote as CreateQuoteFn } from "@/lib/supabase/queries";

/**
 * Critical flow: GST / currency rounding, including the 1-paisa edge.
 *
 * Invariants a GST invoice must always satisfy:
 *  - total === taxable + gst_amount (to the paisa)
 *  - intra-state: cgst_amount + sgst_amount === gst_amount (to the paisa)
 *  - inter-state: igst_amount === gst_amount, cgst/sgst are zero
 *  - discount applies before tax and can never make the total negative
 * Splitting an odd-paisa GST amount by rounding both halves independently
 * breaks the second invariant by 1 paisa (audit: "GST rounding 1 paisa off").
 */

const state = vi.hoisted(() => ({
  insertedQuote: null as null | Record<string, number>,
  insertedItems: [] as Record<string, unknown>[],
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    auth: { getUser: vi.fn(async () => ({ data: { user: { id: "seller-1" } }, error: null })) },
    from: vi.fn((table: string) => ({
      insert: vi.fn((payload: Record<string, number> | Record<string, unknown>[]) => {
        if (table === "quotes") {
          state.insertedQuote = payload as Record<string, number>;
          return {
            select: vi.fn(() => ({
              single: vi.fn(async () => ({ data: { id: "quote-1" }, error: null })),
            })),
          };
        }
        state.insertedItems = payload as Record<string, unknown>[];
        return Promise.resolve({ error: null });
      }),
    })),
  })),
}));

async function createQuote(overrides: Record<string, unknown> = {}) {
  // setup.ts mocks @/lib/supabase/queries; importActual gets the real
  // totals computation while the Supabase client stays mocked above.
  const { createQuote: realCreateQuote } = await vi.importActual<{
    createQuote: typeof CreateQuoteFn;
  }>("@/lib/supabase/queries");
  await realCreateQuote({
    user_id: "seller-1",
    quote_number: "QTE-2026-0001",
    client_name: "Acme",
    items: [{ description: "Service", quantity: 1, rate: 1000 }],
    gst_rate: 18,
    ...overrides,
  } as Parameters<typeof realCreateQuote>[0]);
  return state.insertedQuote!;
}

const paise = (rupees: number) => Math.round(rupees * 100);

describe("createQuote GST totals", () => {
  beforeEach(() => {
    state.insertedQuote = null;
    state.insertedItems = [];
  });

  it("intra-state: CGST + SGST equals GST amount to the paisa, even for odd-paisa GST", async () => {
    // ₹55.61 @18% => GST ₹10.01 (odd paisa). Rounding both halves
    // independently gives ₹5.01 + ₹5.01 = ₹10.02 — 1 paisa too much.
    const cases = [
      { rate: 55.61, gst: 10.01 },
      { rate: 1000, gst: 180 },
      { rate: 999.99, gst: 180 },
      { rate: 33.33, gst: 6 },
      { rate: 1, gst: 0.18 },
    ];
    for (const { rate, gst } of cases) {
      const q = await createQuote({ items: [{ description: "S", quantity: 1, rate }] });
      expect.soft(q.gst_amount, `rate=${rate}`).toBe(gst);
      expect.soft(paise(q.cgst_amount) + paise(q.sgst_amount), `rate=${rate} split`).toBe(paise(q.gst_amount));
      expect.soft(paise(q.total), `rate=${rate} total`).toBe(paise(rate) + paise(q.gst_amount));
      expect.soft(q.igst_amount).toBe(0);
    }
  });

  it("5% slab odd-paisa split also reconciles", async () => {
    // ₹10.10 @5% => GST ₹0.51; halves must sum to 51 paise, not 52.
    const q = await createQuote({
      items: [{ description: "S", quantity: 1, rate: 10.1 }],
      gst_rate: 5,
    });
    expect(q.gst_amount).toBe(0.51);
    expect(paise(q.cgst_amount) + paise(q.sgst_amount)).toBe(51);
    expect(q.total).toBe(10.61);
  });

  it("inter-state: full GST is IGST, CGST/SGST are zero", async () => {
    const q = await createQuote({
      items: [{ description: "S", quantity: 1, rate: 55.61 }],
      is_inter_state: true,
    });
    expect(q.gst_amount).toBe(10.01);
    expect(q.igst_amount).toBe(10.01);
    expect(q.igst_rate).toBe(18);
    expect(q.cgst_amount).toBe(0);
    expect(q.sgst_amount).toBe(0);
    expect(q.total).toBe(65.62);
  });

  it("discount applies before tax (GST is on the discounted amount)", async () => {
    const q = await createQuote({
      items: [{ description: "S", quantity: 1, rate: 1000 }],
      discount: 10,
      discount_type: "percentage",
    });
    expect(q.discount).toBe(100);
    expect(q.gst_amount).toBe(162); // 18% of ₹900, not ₹1,000
    expect(q.total).toBe(1062);
  });

  it("discount larger than subtotal is capped — total never goes negative", async () => {
    const fixed = await createQuote({
      items: [{ description: "S", quantity: 1, rate: 100 }],
      discount: 500,
      discount_type: "fixed",
    });
    expect(fixed.discount).toBe(100);
    expect(fixed.gst_amount).toBe(0);
    expect(fixed.total).toBe(0);

    const percentage = await createQuote({
      items: [{ description: "S", quantity: 1, rate: 100 }],
      discount: 150,
      discount_type: "percentage",
    });
    expect(percentage.total).toBe(0);
  });

  it("fractional quantity/rate rounds subtotal to the paisa before GST", async () => {
    const q = await createQuote({
      items: [
        { description: "Hours", quantity: 2.5, rate: 333.34 }, // 833.35
        { description: "Parts", quantity: 3, rate: 0.01 },
      ],
    });
    expect(q.subtotal).toBe(833.38);
    expect(paise(q.total)).toBe(paise(q.subtotal) + paise(q.gst_amount));
  });

  it("zero GST rate produces no tax split", async () => {
    const q = await createQuote({ gst_rate: 0 });
    expect(q.gst_amount).toBe(0);
    expect(q.cgst_amount).toBe(0);
    expect(q.sgst_amount).toBe(0);
    expect(q.total).toBe(1000);
  });
});

describe("currency formatting & amount in words (paise edges)", () => {
  it("amountInWords handles paise-only and 1-paisa amounts", async () => {
    const { amountInWords } = await import("@/lib/currency");
    expect(amountInWords(0)).toBe("Rupees Zero Only");
    expect(amountInWords(0.01)).toBe("Rupees One Paise Only");
    expect(amountInWords(0.99)).toBe("Rupees Ninety Nine Paise Only");
    expect(amountInWords(100.01)).toBe("Rupees One Hundred and One Paise Only");
    expect(amountInWords(999.99)).toBe(
      "Rupees Nine Hundred Ninety Nine and Ninety Nine Paise Only",
    );
  });

  it("amountInWords carries a rounded-up 100 paise into rupees", async () => {
    const { amountInWords } = await import("@/lib/currency");
    // 0.999 rounds to 100 paise = ₹1 — must not render "One Hundred Paise".
    expect(amountInWords(0.999)).toBe("Rupees One Only");
    expect(amountInWords(99.999)).toBe("Rupees One Hundred Only");
  });

  it("amountInWords uses Indian lakh/crore grouping", async () => {
    const { amountInWords } = await import("@/lib/currency");
    expect(amountInWords(100000)).toBe("Rupees One Lakh Only");
    expect(amountInWords(12345678.9)).toBe(
      "Rupees One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight and Ninety Paise Only",
    );
    expect(amountInWords(Number.NaN)).toBe("Rupees Zero Only");
  });

  it("formatINR keeps paise instead of rounding to whole rupees", async () => {
    const { formatINR } = await import("@/lib/currency");
    expect(formatINR(100)).toBe("₹100");
    expect(formatINR(100.5)).toBe("₹100.50");
    expect(formatINR(100.01)).toBe("₹100.01");
    expect(formatINR(1234567.89)).toBe("₹12,34,567.89");
  });
});

describe("GSTIN validation", () => {
  it("accepts a GSTIN with a correct checksum, case-insensitively", async () => {
    const { validateGstFormat, getStateCode, getPanFromGst } = await import("@/lib/gst");
    expect(validateGstFormat("27AAPFU0939F1ZV").valid).toBe(true);
    expect(validateGstFormat("27aapfu0939f1zv").valid).toBe(true);
    expect(getStateCode("27AAPFU0939F1ZV")).toBe("27");
    expect(getPanFromGst("27aapfu0939f1zv")).toBe("AAPFU0939F");
  });

  it("rejects a GSTIN with a wrong checksum digit", async () => {
    const { validateGstFormat } = await import("@/lib/gst");
    const result = validateGstFormat("27AAPFU0939F1Z5");
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/checksum/i);
  });

  it("rejects an unknown state code even with a correct checksum", async () => {
    const { validateGstFormat } = await import("@/lib/gst");
    const result = validateGstFormat("39AAPFU0939F1ZQ");
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/state/i);
  });

  it("rejects malformed GSTINs", async () => {
    const { validateGstFormat } = await import("@/lib/gst");
    expect(validateGstFormat("").valid).toBe(false);
    expect(validateGstFormat("27AAPFU0939F1Z").valid).toBe(false); // 14 chars
    expect(validateGstFormat("27AAPFU0939F1ZVV").valid).toBe(false); // 16 chars
    expect(validateGstFormat("AAPFU0939F1ZV27").valid).toBe(false); // state code not first
  });
});
