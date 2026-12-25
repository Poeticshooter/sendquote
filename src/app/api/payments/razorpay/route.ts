import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseError } from "@/lib/api-helper";
import { checkMemoryRateLimit } from "@/lib/rate-limit";
import { pricePaiseFor, isFoundingEligible, type BillingCycle } from "@/lib/payments/plan-activation";
import { z } from "zod";

// The payer is the client who accepted the quote, identified by the
// quote's public token. The seller (owner, logged in) may also create
// an order. Currency is fixed to INR: amounts are GST invoice totals
// in rupees, converted to paise — accepting arbitrary currencies here
// would misprice the order.
const PaymentRequestSchema = z.object({
  // "quote": buyer pays an accepted quote. "plan": seller upgrades their
  // own subscription — price is decided server-side from `plan`, never
  // from a client-supplied amount.
  purpose: z.enum(["quote", "plan"]).optional().default("quote"),
  plan: z.enum(["pro", "studio"]).optional(),
  billing_cycle: z.enum(["monthly", "annual"]).optional().default("monthly"),
  // Founding price is founder-granted (server allowlist); requesting it
  // without eligibility is rejected, never silently repriced.
  founding: z.boolean().optional().default(false),
  quote_id: z.string().uuid("Invalid quote ID").optional(),
  public_token: z.string().uuid("Invalid public token").optional(),
  currency: z.literal("INR").optional(),
}).refine((d) => d.purpose !== "plan" || !!d.plan, {
  message: "plan is required for plan payments",
}).refine((d) => d.purpose === "plan" || d.quote_id || d.public_token, {
  message: "quote_id or public_token is required",
});

async function createRazorpayOrder(args: {
  amountPaise: number;
  receipt: string;
  notes: Record<string, string>;
}) {
  const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return null;

  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      "Authorization": `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: args.amountPaise,
      currency: "INR",
      receipt: args.receipt,
      notes: args.notes,
    }),
  });
  const data = await res.json();
  return { ok: res.ok, data, keyId };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { purpose, plan, billing_cycle, founding, quote_id, public_token } = PaymentRequestSchema.parse(body);

    if (purpose === "plan" && plan) {
      const supabase = await createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
      if (!checkMemoryRateLimit(`plan-payment:${user.id}`, 10, 60_000)) {
        return NextResponse.json({ error: "Too many requests" }, { status: 429 });
      }

      const cycle: BillingCycle = founding ? "founding_monthly" : billing_cycle;
      if (founding && !isFoundingEligible(user.email)) {
        return NextResponse.json(
          { error: "Founding pricing is applied after a demo call. Book a free demo at /demo and we will enable it for your studio." },
          { status: 403 }
        );
      }
      const amountPaise = pricePaiseFor(plan, cycle);
      if (amountPaise === null) {
        return NextResponse.json({ error: "Billing cycle is not available for this plan" }, { status: 400 });
      }
      const order = await createRazorpayOrder({
        amountPaise,
        receipt: `plan_${plan}_${Date.now()}`,
        notes: { purpose: "plan", plan, billing_cycle: cycle, user_id: user.id },
      });
      if (!order) {
        return NextResponse.json({ error: "Payment not configured" }, { status: 500 });
      }
      if (!order.ok) {
        return NextResponse.json(
          { error: order.data.error?.description || "Razorpay error" },
          { status: 400 }
        );
      }

      // Record the pending order server-side. Activation (plan +
      // plan_expiry on the profile) happens only after payment
      // verification in /verify or the webhook — never from the browser.
      const admin = createAdminClient();
      const { error: insertError } = await admin.from("subscriptions").insert({
        user_id: user.id,
        razorpay_order_id: order.data.id,
        plan_type: plan,
        billing_cycle: cycle,
        amount: amountPaise / 100, // rupees
        total_amount: amountPaise / 100,
        status: "pending",
      });
      if (insertError) {
        console.error("Failed to record pending plan order:", insertError);
        return NextResponse.json({ error: "Could not start checkout" }, { status: 500 });
      }

      return NextResponse.json({
        success: true,
        id: order.data.id,
        amount: order.data.amount,
        currency: order.data.currency,
        key: order.keyId,
        plan,
        billing_cycle: cycle,
      });
    }

    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    if (!checkMemoryRateLimit(`payment:${public_token || quote_id}:${ip}`, 10, 60_000)) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const admin = createAdminClient();
    let quoteQuery = admin
      .from("quotes")
      .select("id, total, user_id, quote_number, status, is_deleted");
    quoteQuery = public_token
      ? quoteQuery.eq("public_token", public_token)
      : quoteQuery.eq("id", quote_id as string);
    const { data: quote } = await quoteQuery.maybeSingle();

    if (!quote || quote.is_deleted) {
      return NextResponse.json({ error: "Quote not found" }, { status: 404 });
    }

    // Without a public token, only the logged-in owner may proceed.
    if (!public_token) {
      const supabase = await createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
      if (quote.user_id !== user.id) {
        return NextResponse.json({ error: "Not authorized" }, { status: 403 });
      }
    }

    if (quote.status !== "accepted") {
      return NextResponse.json({ error: "Quote must be accepted before payment" }, { status: 409 });
    }

    // Use invoice balance_due if available, otherwise fall back to quote total
    const { data: invoice } = await admin
      .from("invoices")
      .select("balance_due")
      .eq("quote_id", quote.id)
      .maybeSingle();

    const amountToCollect = Number(invoice?.balance_due ?? quote.total);
    if (!Number.isFinite(amountToCollect) || amountToCollect <= 0) {
      return NextResponse.json({ error: "Nothing left to pay on this quote" }, { status: 409 });
    }
    const verifiedAmount = Math.round(amountToCollect * 100); // rupees -> paise

    const order = await createRazorpayOrder({
      amountPaise: verifiedAmount,
      receipt: `${quote.quote_number}_${Date.now()}`,
      notes: { purpose: "quote", quote_id: quote.id, user_id: quote.user_id },
    });
    if (!order) {
      return NextResponse.json({ error: "Payment not configured" }, { status: 500 });
    }
    if (!order.ok) {
      return NextResponse.json(
        { error: order.data.error?.description || "Razorpay error" },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      id: order.data.id,
      amount: order.data.amount,
      currency: order.data.currency,
      key: order.keyId,
    });
  } catch (e) {
    return parseError(e);
  }
}
