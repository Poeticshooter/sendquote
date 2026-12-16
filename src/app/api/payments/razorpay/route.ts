import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseError } from "@/lib/api-helper";
import { checkMemoryRateLimit } from "@/lib/rate-limit";
import { z } from "zod";

// The payer is the client who accepted the quote, identified by the
// quote's public token. The seller (owner, logged in) may also create
// an order. Currency is fixed to INR: amounts are GST invoice totals
// in rupees, converted to paise — accepting arbitrary currencies here
// would misprice the order.
const PaymentRequestSchema = z.object({
  quote_id: z.string().uuid("Invalid quote ID").optional(),
  public_token: z.string().min(1).max(200).optional(),
  currency: z.literal("INR").optional(),
}).refine((d) => d.quote_id || d.public_token, {
  message: "quote_id or public_token is required",
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { quote_id, public_token } = PaymentRequestSchema.parse(body);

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

    const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      return NextResponse.json({ error: "Payment not configured" }, { status: 500 });
    }

    const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const res = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Authorization": `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: verifiedAmount,
        currency: "INR",
        receipt: `${quote.quote_number}_${Date.now()}`,
        notes: { quote_id: quote.id, user_id: quote.user_id },
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      return NextResponse.json({ error: data.error?.description || "Razorpay error" }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      id: data.id,
      amount: data.amount,
      currency: data.currency,
      key: keyId,
    });
  } catch (e) {
    return parseError(e);
  }
}
