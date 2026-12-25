import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import crypto from "node:crypto";

/**
 * Critical flow: payment API contract.
 *
 * Audit finding C4: the payment UIs sent {amount, currency} while the API
 * required quote_id/public_token, and the sign flow never received an
 * order_id — both payment flows were dead with 400s. These tests pin the
 * contract both sides must honour:
 *  - request identifies the quote (quote_id for the logged-in owner, or
 *    public_token for the buyer); a client-supplied amount is never trusted
 *  - the Razorpay order amount is derived server-side from the invoice
 *    balance (rupees -> paise), currency fixed to INR
 *  - response carries the Razorpay order id the checkout UI needs
 *  - webhook amount verification + stable idempotency key per payment
 */

const state = vi.hoisted(() => ({
  quote: null as null | Record<string, unknown>,
  invoice: null as null | Record<string, unknown>,
  user: null as null | { id: string },
  rpcCalls: [] as { fn: string; args: Record<string, unknown> }[],
  rpcResult: { status: "processed", paid_amount: 1180 } as Record<string, unknown>,
  subscription: null as null | Record<string, unknown>,
  profile: null as null | Record<string, unknown>,
  inserts: [] as { table: string; payload: Record<string, unknown> }[],
  updates: [] as { table: string; payload: Record<string, unknown> }[],
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(() => ({
    from: vi.fn((table: string) => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          maybeSingle: vi.fn(async () => ({
            data:
              table === "quotes" ? state.quote
              : table === "invoices" ? state.invoice
              : table === "subscriptions" ? state.subscription
              : table === "profiles" ? state.profile
              : null,
            error: null,
          })),
          single: vi.fn(async () => ({ data: null, error: null })),
        })),
      })),
      insert: vi.fn(async (payload: Record<string, unknown>) => {
        state.inserts.push({ table, payload });
        return { error: null };
      }),
      update: vi.fn((payload: Record<string, unknown>) => ({
        eq: vi.fn(async () => {
          state.updates.push({ table, payload });
          return { error: null };
        }),
      })),
    })),
    rpc: vi.fn(async (fn: string, args: Record<string, unknown>) => {
      state.rpcCalls.push({ fn, args });
      return { data: state.rpcResult, error: null };
    }),
    auth: { admin: { getUserById: vi.fn(async () => ({ data: { user: null } })) } },
  })),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    auth: { getUser: vi.fn(async () => ({ data: { user: state.user }, error: null })) },
  })),
}));

const QUOTE_ID = "550e8400-e29b-41d4-a716-446655440000";
const TOKEN = "650e8400-e29b-41d4-a716-446655440001";
let ipCounter = 0;

function paymentRequest(body: Record<string, unknown>) {
  // Unique IP per request so the in-memory payment rate limit (10/min
  // per token+IP) never leaks between tests.
  ipCounter += 1;
  return new NextRequest("https://sendquote.in/api/payments/razorpay", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": `203.0.113.${ipCounter}` },
    body: JSON.stringify(body),
  });
}

const fetchMock = vi.fn();

describe("POST /api/payments/razorpay — payload contract", () => {
  beforeEach(() => {
    state.quote = {
      id: QUOTE_ID, total: 1180, user_id: "seller-1",
      quote_number: "QTE-2026-0001", status: "accepted", is_deleted: false,
    };
    state.invoice = { balance_due: 1180 };
    state.user = null;
    state.rpcCalls = [];
    state.subscription = null;
    state.profile = null;
    state.inserts = [];
    state.updates = [];
    vi.stubEnv("NEXT_PUBLIC_RAZORPAY_KEY_ID", "rzp_test_key");
    vi.stubEnv("RAZORPAY_KEY_SECRET", "test-key-secret");
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ id: "order_test_123", amount: 118000, currency: "INR" }),
    });
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("rejects the old UI payload {amount, currency} with no quote identifier", async () => {
    const { POST } = await import("@/app/api/payments/razorpay/route");
    const response = await POST(paymentRequest({ amount: 1180, currency: "INR" }));
    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects empty payload, malformed quote_id, empty public_token, non-INR currency", async () => {
    const { POST } = await import("@/app/api/payments/razorpay/route");
    expect((await POST(paymentRequest({}))).status).toBe(400);
    expect((await POST(paymentRequest({ quote_id: "not-a-uuid" }))).status).toBe(400);
    expect((await POST(paymentRequest({ public_token: "" }))).status).toBe(400);
    expect((await POST(paymentRequest({ public_token: TOKEN, currency: "USD" }))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("plan purpose: price is server-decided, pending order recorded, client amount ignored", async () => {
    const { POST } = await import("@/app/api/payments/razorpay/route");

    // Unauthenticated plan purchase is refused.
    state.user = null;
    expect((await POST(paymentRequest({ purpose: "plan", plan: "pro" }))).status).toBe(401);

    // purpose=plan without a plan, or with a non-purchasable plan, is invalid.
    state.user = { id: "seller-1" };
    expect((await POST(paymentRequest({ purpose: "plan" }))).status).toBe(400);
    expect((await POST(paymentRequest({ purpose: "plan", plan: "enterprise" }))).status).toBe(400);
    // Retired pre-rebuild plan id is not purchasable anymore.
    expect((await POST(paymentRequest({ purpose: "plan", plan: "growth" }))).status).toBe(400);
    // Founding price without founder allowlisting is refused, not repriced.
    expect((await POST(paymentRequest({ purpose: "plan", plan: "pro", founding: true }))).status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();

    // Buyer tries to name their own price (₹1) for Pro (₹999).
    const response = await POST(
      paymentRequest({ purpose: "plan", plan: "pro", amount: 100 }),
    );
    expect(response.status).toBe(200);
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sent.amount).toBe(99900); // ₹999 in paise, from plans.ts
    expect(sent.notes).toMatchObject({ purpose: "plan", plan: "pro", billing_cycle: "monthly", user_id: "seller-1" });

    const recorded = state.inserts.find((i) => i.table === "subscriptions");
    expect(recorded?.payload).toMatchObject({
      user_id: "seller-1",
      razorpay_order_id: "order_test_123",
      plan_type: "pro",
      billing_cycle: "monthly",
      amount: 999,
      status: "pending", // activation only after verified payment
    });
  });

  it("creates an order for the buyer via public_token and returns the order id", async () => {
    const { POST } = await import("@/app/api/payments/razorpay/route");
    const response = await POST(paymentRequest({ public_token: TOKEN, currency: "INR" }));
    expect(response.status).toBe(200);
    const body = await response.json();
    // Checkout UI passes this as Razorpay `order_id` — it must be present.
    expect(body.id).toBe("order_test_123");
    expect(body.amount).toBe(118000);
    expect(body.currency).toBe("INR");
    expect(body.key).toBe("rzp_test_key");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.razorpay.com/v1/orders");
    const sent = JSON.parse(init.body);
    expect(sent.amount).toBe(118000); // ₹1,180.00 in paise
    expect(sent.currency).toBe("INR");
    expect(sent.notes.quote_id).toBe(QUOTE_ID);
  });

  it("never trusts a client-supplied amount — order uses invoice balance_due", async () => {
    const { POST } = await import("@/app/api/payments/razorpay/route");
    // Buyer tries to pay ₹1 against a ₹1,180 invoice.
    const response = await POST(paymentRequest({ public_token: TOKEN, amount: 1 }));
    expect(response.status).toBe(200);
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sent.amount).toBe(118000);
  });

  it("converts rupees to paise with rounding (1-paisa edge)", async () => {
    const { POST } = await import("@/app/api/payments/razorpay/route");
    state.invoice = { balance_due: 999.99 };
    await POST(paymentRequest({ public_token: TOKEN }));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).amount).toBe(99999);

    fetchMock.mockClear();
    state.invoice = { balance_due: 100.005 }; // half-paisa rounds up, never truncates
    await POST(paymentRequest({ public_token: TOKEN }));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).amount).toBe(10001);
  });

  it("falls back to quote total when no invoice row exists yet", async () => {
    state.invoice = null;
    state.quote = { ...state.quote, total: 500.5 };
    const { POST } = await import("@/app/api/payments/razorpay/route");
    const response = await POST(paymentRequest({ public_token: TOKEN }));
    expect(response.status).toBe(200);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).amount).toBe(50050);
  });

  it.each(["draft", "sent", "opened", "changes_requested", "lost", "expired"])(
    "refuses payment for a quote that is not accepted (status=%s)",
    async (status) => {
      state.quote = { ...state.quote, status };
      const { POST } = await import("@/app/api/payments/razorpay/route");
      const response = await POST(paymentRequest({ public_token: TOKEN }));
      expect(response.status).toBe(409);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("returns 404 for unknown/deleted quote and 409 when nothing is left to pay", async () => {
    const { POST } = await import("@/app/api/payments/razorpay/route");

    state.quote = null;
    expect((await POST(paymentRequest({ public_token: TOKEN }))).status).toBe(404);

    state.quote = {
      id: QUOTE_ID, total: 1180, user_id: "seller-1",
      quote_number: "QTE-2026-0001", status: "accepted", is_deleted: true,
    };
    expect((await POST(paymentRequest({ public_token: TOKEN }))).status).toBe(404);

    state.quote = { ...state.quote, is_deleted: false };
    state.invoice = { balance_due: 0 }; // already paid in full
    expect((await POST(paymentRequest({ public_token: TOKEN }))).status).toBe(409);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("quote_id without public_token requires the logged-in owner", async () => {
    const { POST } = await import("@/app/api/payments/razorpay/route");

    state.user = null;
    expect((await POST(paymentRequest({ quote_id: QUOTE_ID }))).status).toBe(401);

    state.user = { id: "someone-else" };
    expect((await POST(paymentRequest({ quote_id: QUOTE_ID }))).status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();

    state.user = { id: "seller-1" };
    expect((await POST(paymentRequest({ quote_id: QUOTE_ID }))).status).toBe(200);
  });

  it("surfaces Razorpay errors and missing configuration without creating an order", async () => {
    const { POST } = await import("@/app/api/payments/razorpay/route");

    fetchMock.mockResolvedValue({
      ok: false,
      json: async () => ({ error: { description: "amount must be at least 100" } }),
    });
    const failed = await POST(paymentRequest({ public_token: TOKEN }));
    expect(failed.status).toBe(400);
    expect((await failed.json()).error).toContain("amount must be at least 100");

    vi.stubEnv("RAZORPAY_KEY_SECRET", "");
    const unconfigured = await POST(paymentRequest({ public_token: TOKEN }));
    expect(unconfigured.status).toBe(500);
  });
});

describe("POST /api/webhook/razorpay — amount verification & idempotency", () => {
  beforeEach(() => {
    state.quote = null;
    state.invoice = { id: "inv-1", balance_due: 1180 };
    state.rpcCalls = [];
    state.rpcResult = { status: "processed", paid_amount: 1180 };
    vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "test-webhook-secret");
  });

  afterEach(() => vi.unstubAllEnvs());

  function webhookRequest(payload: Record<string, unknown>) {
    const body = JSON.stringify(payload);
    const signature = crypto.createHmac("sha256", "test-webhook-secret").update(body).digest("hex");
    return new NextRequest("https://sendquote.in/api/webhook/razorpay", {
      method: "POST",
      headers: { "content-type": "application/json", "x-razorpay-signature": signature },
      body,
    });
  }

  const captured = (amountPaise: number, currency = "INR") => ({
    event: "payment.captured",
    payload: {
      payment: {
        entity: {
          id: "pay_test_123",
          order_id: "order_test_123",
          amount: amountPaise,
          currency,
          notes: { quote_id: QUOTE_ID },
        },
      },
    },
  });

  it("processes a captured payment whose amount matches the invoice balance", async () => {
    const { POST } = await import("@/app/api/webhook/razorpay/route");
    const response = await POST(webhookRequest(captured(118000)));
    expect(response.status).toBe(200);
    expect(state.rpcCalls).toHaveLength(1);
    expect(state.rpcCalls[0].args).toMatchObject({
      p_event_type: "payment.captured",
      p_quote_id: QUOTE_ID,
      p_payment_amount: 1180,
      p_razorpay_payment_id: "pay_test_123",
      p_razorpay_order_id: "order_test_123",
      p_invoice_id: "inv-1",
    });
  });

  it("rejects an underpayment (amount mismatch) and records it as payment.failed", async () => {
    const { POST } = await import("@/app/api/webhook/razorpay/route");
    const response = await POST(webhookRequest(captured(100))); // ₹1 vs ₹1,180 due
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe("amount_mismatch");
    expect(state.rpcCalls).toHaveLength(1);
    expect(state.rpcCalls[0].args.p_event_type).toBe("payment.failed");
  });

  it("rejects a payment in the wrong currency even if the number matches", async () => {
    const { POST } = await import("@/app/api/webhook/razorpay/route");
    const response = await POST(webhookRequest(captured(118000, "USD")));
    expect(response.status).toBe(400);
    expect(state.rpcCalls[0].args.p_event_type).toBe("payment.failed");
  });

  it("tolerates a 1-paisa rounding difference but not 2 paise", async () => {
    const { POST } = await import("@/app/api/webhook/razorpay/route");
    expect((await POST(webhookRequest(captured(117999)))).status).toBe(200);
    expect((await POST(webhookRequest(captured(117998)))).status).toBe(400);
  });

  it("uses a stable idempotency key so a redelivered webhook dedupes in the RPC", async () => {
    const { POST } = await import("@/app/api/webhook/razorpay/route");
    await POST(webhookRequest(captured(118000)));
    await POST(webhookRequest(captured(118000))); // Razorpay redelivery
    expect(state.rpcCalls).toHaveLength(2);
    expect(state.rpcCalls[0].args.p_razorpay_event_id).toBe("pay_test_123");
    expect(state.rpcCalls[1].args.p_razorpay_event_id).toBe(
      state.rpcCalls[0].args.p_razorpay_event_id,
    );
  });
});

describe("POST /api/payments/razorpay/verify — plan activation contract", () => {
  const ORDER_ID = "order_test_123";
  const PAYMENT_ID = "pay_test_123";

  function verifyRequest(body: Record<string, unknown>) {
    return new NextRequest("https://sendquote.in/api/payments/razorpay/verify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  function signedBody(overrides: Record<string, unknown> = {}) {
    const signature = crypto
      .createHmac("sha256", "test-key-secret")
      .update(`${ORDER_ID}|${PAYMENT_ID}`)
      .digest("hex");
    return {
      razorpay_order_id: ORDER_ID,
      razorpay_payment_id: PAYMENT_ID,
      razorpay_signature: signature,
      ...overrides,
    };
  }

  beforeEach(() => {
    state.user = { id: "seller-1" };
    state.subscription = {
      id: "sub-1", user_id: "seller-1", plan_type: "growth", // legacy in-flight order
      billing_cycle: "monthly",
      amount: 499, status: "pending", razorpay_payment_id: null,
    };
    state.profile = { plan: "free", plan_expiry: null };
    state.inserts = [];
    state.updates = [];
    vi.stubEnv("NEXT_PUBLIC_RAZORPAY_KEY_ID", "rzp_test_key");
    vi.stubEnv("RAZORPAY_KEY_SECRET", "test-key-secret");
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        id: PAYMENT_ID, order_id: ORDER_ID, amount: 49900,
        currency: "INR", status: "captured",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("requires auth and all three Razorpay fields (order_id, payment_id, signature)", async () => {
    const { POST } = await import("@/app/api/payments/razorpay/verify/route");
    state.user = null;
    expect((await POST(verifyRequest(signedBody()))).status).toBe(401);

    state.user = { id: "seller-1" };
    const noOrder: Record<string, unknown> = { ...signedBody() };
    delete noOrder.razorpay_order_id;
    const noPayment: Record<string, unknown> = { ...signedBody() };
    delete noPayment.razorpay_payment_id;
    const noSignature: Record<string, unknown> = { ...signedBody() };
    delete noSignature.razorpay_signature;
    expect((await POST(verifyRequest(noOrder))).status).toBe(400);
    expect((await POST(verifyRequest(noPayment))).status).toBe(400);
    expect((await POST(verifyRequest(noSignature))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a forged signature without calling Razorpay or activating", async () => {
    const { POST } = await import("@/app/api/payments/razorpay/verify/route");
    const response = await POST(
      verifyRequest(signedBody({ razorpay_signature: "f".repeat(64) })),
    );
    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(state.updates).toHaveLength(0);
  });

  it("activates the plan with a 30-day expiry on a verified captured payment", async () => {
    const { POST } = await import("@/app/api/payments/razorpay/verify/route");
    const before = Date.now();
    const response = await POST(verifyRequest(signedBody()));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.plan).toBe("pro"); // legacy growth order activates as pro
    expect(body.already_active).toBe(false);
    const expiry = new Date(body.plan_expiry).getTime();
    expect(expiry).toBeGreaterThan(before + 29 * 86_400_000);
    expect(expiry).toBeLessThan(before + 31 * 86_400_000);

    const profileUpdate = state.updates.find((u) => u.table === "profiles");
    expect(profileUpdate?.payload).toMatchObject({
      plan: "pro", subscription_status: "active", plan_expiry: body.plan_expiry,
    });
    const subUpdate = state.updates.find((u) => u.table === "subscriptions");
    expect(subUpdate?.payload).toMatchObject({
      status: "active", razorpay_payment_id: PAYMENT_ID,
    });
  });

  it("is idempotent: re-verifying the same payment does not extend the plan again", async () => {
    state.subscription = {
      ...state.subscription, status: "active", razorpay_payment_id: PAYMENT_ID,
    };
    state.profile = { plan: "growth", plan_expiry: "2027-01-24T00:00:00.000Z" };
    const { POST } = await import("@/app/api/payments/razorpay/verify/route");
    const response = await POST(verifyRequest(signedBody()));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.already_active).toBe(true);
    expect(body.plan_expiry).toBe("2027-01-24T00:00:00.000Z");
    expect(state.updates).toHaveLength(0);
  });

  it("rejects when Razorpay says the payment belongs to a different order", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        id: PAYMENT_ID, order_id: "order_someone_else", amount: 49900,
        currency: "INR", status: "captured",
      }),
    });
    const { POST } = await import("@/app/api/payments/razorpay/verify/route");
    expect((await POST(verifyRequest(signedBody()))).status).toBe(400);
    expect(state.updates).toHaveLength(0);
  });

  it("rejects non-captured payments, wrong currency, and underpayment", async () => {
    const { POST } = await import("@/app/api/payments/razorpay/verify/route");
    const payment = (over: Record<string, unknown>) => ({
      ok: true,
      json: async () => ({
        id: PAYMENT_ID, order_id: ORDER_ID, amount: 49900,
        currency: "INR", status: "captured", ...over,
      }),
    });

    fetchMock.mockResolvedValue(payment({ status: "failed" }));
    expect((await POST(verifyRequest(signedBody()))).status).toBe(409);

    fetchMock.mockResolvedValue(payment({ currency: "USD" }));
    expect((await POST(verifyRequest(signedBody()))).status).toBe(400);

    fetchMock.mockResolvedValue(payment({ amount: 100 })); // paid ₹1 for the plan
    expect((await POST(verifyRequest(signedBody()))).status).toBe(400);

    expect(state.updates).toHaveLength(0);
  });

  it("refuses to activate another user's order", async () => {
    state.subscription = { ...state.subscription, user_id: "someone-else" };
    const { POST } = await import("@/app/api/payments/razorpay/verify/route");
    expect((await POST(verifyRequest(signedBody()))).status).toBe(403);
    expect(state.updates).toHaveLength(0);
  });
});
