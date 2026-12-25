import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseError } from "@/lib/api-helper";
import { checkMemoryRateLimit } from "@/lib/rate-limit";
import { activatePlanPayment } from "@/lib/payments/plan-activation";

/**
 * Verify a plan-upgrade checkout payment and activate the plan.
 *
 * The browser sends back Razorpay's checkout response; nothing in it is
 * trusted until (a) the HMAC signature over order_id|payment_id checks
 * out against our key secret and (b) Razorpay's own API confirms the
 * payment is captured/authorized for that order at the expected amount.
 * Activation itself (plan + plan_expiry) is server-side only. The
 * payment.captured webhook runs the same activation as a backstop if
 * the browser never comes back.
 */
const VerifySchema = z.object({
  razorpay_order_id: z.string().min(1).max(100),
  razorpay_payment_id: z.string().min(1).max(100),
  razorpay_signature: z.string().min(1).max(200),
});

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    if (!checkMemoryRateLimit(`plan-verify:${user.id}`, 20, 60_000)) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      VerifySchema.parse(await request.json());

    const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      return NextResponse.json({ error: "Payment not configured" }, { status: 500 });
    }

    const expectedSignature = crypto
      .createHmac("sha256", keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");
    if (
      razorpay_signature.length !== expectedSignature.length ||
      !crypto.timingSafeEqual(Buffer.from(razorpay_signature), Buffer.from(expectedSignature))
    ) {
      return NextResponse.json({ error: "Invalid payment signature" }, { status: 400 });
    }

    // Confirm with Razorpay directly: status, order, amount, currency.
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const res = await fetch(`https://api.razorpay.com/v1/payments/${razorpay_payment_id}`, {
      headers: { "Authorization": `Basic ${auth}` },
    });
    const payment = await res.json();
    if (!res.ok) {
      return NextResponse.json({ error: "Could not verify payment with Razorpay" }, { status: 502 });
    }
    if (payment.order_id !== razorpay_order_id) {
      return NextResponse.json({ error: "Payment does not belong to this order" }, { status: 400 });
    }
    if (!["captured", "authorized"].includes(payment.status)) {
      return NextResponse.json({ error: `Payment not completed (status: ${payment.status})` }, { status: 409 });
    }
    if (payment.currency !== "INR") {
      return NextResponse.json({ error: "Unexpected payment currency" }, { status: 400 });
    }

    const result = await activatePlanPayment(createAdminClient(), {
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      amountPaise: Number(payment.amount),
      expectedUserId: user.id,
    });
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({
      success: true,
      plan: result.plan,
      plan_expiry: result.planExpiry,
      already_active: result.alreadyActive,
    });
  } catch (e) {
    return parseError(e);
  }
}
