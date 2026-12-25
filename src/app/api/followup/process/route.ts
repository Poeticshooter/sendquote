import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email/send";
import { wrapEmail } from "@/lib/email/templates";
import { verifyCronSecret } from "@/lib/security/cron";
import { isQuoteFollowupEligible } from "@/lib/followup/eligibility";

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

export const dynamic = "force-dynamic";

async function handler(request: Request) {
  if (!verifyCronSecret(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const admin = createAdminClient();
    const now = new Date().toISOString();
    let processed = 0;
    let skipped = 0;

    const { data: pending } = await admin
      .from("followup_schedule")
      .select("id, quote_id, sequence_id, step, scheduled_at")
      .eq("status", "pending")
      .lte("scheduled_at", now)
      .limit(50);

    if (!pending?.length) {
      return NextResponse.json({ processed: 0, message: "No pending follow-ups" });
    }

    for (const item of pending) {
      const { data: quote } = await admin
        .from("quotes")
        .select("id, quote_number, client_name, client_email, total, user_id, public_token, status, valid_until, is_deleted")
        .eq("id", item.quote_id)
        .single();

      // Never chase accepted/lost/expired/archived/draft/changes-requested
      // or deleted quotes, or quotes past their validity date.
      if (!quote || !quote.client_email || !isQuoteFollowupEligible(quote)) {
        await admin.from("followup_schedule").update({ status: "cancelled" }).eq("id", item.id);
        skipped++;
        continue;
      }

      const { data: profile } = await admin
        .from("profiles")
        .select("business_name")
        .eq("user_id", quote.user_id)
        .single();

      const { data: sequence } = await admin
        .from("followup_sequences")
        .select("subject_template, body_template")
        .eq("id", item.sequence_id)
        .single();

      if (!sequence) {
        await admin.from("followup_schedule").update({ status: "cancelled" }).eq("id", item.id);
        continue;
      }

      const safeQuoteNumber = escapeHtml(quote.quote_number);
      const safeClientName = escapeHtml(quote.client_name);
      const safeBusinessName = escapeHtml(profile?.business_name || "SendQuote");
      const totalDisplay = `₹${Number(quote.total).toLocaleString("en-IN")}`;

      const subject = sequence.subject_template
        .replace("{{quote_number}}", safeQuoteNumber)
        .replace("{{client_name}}", safeClientName)
        .replace("{{total}}", totalDisplay);

      const body = sequence.body_template
        .replace("{{quote_number}}", safeQuoteNumber)
        .replace("{{client_name}}", safeClientName)
        .replace("{{total}}", totalDisplay)
        .replace("{{business_name}}", safeBusinessName);

      // Claim the row before sending so overlapping cron runs (daily +
      // followup_process, retries) cannot double-send. Reverted below if
      // the email fails, so a later run can retry.
      const { data: claimed } = await admin
        .from("followup_schedule")
        .update({ status: "sent", sent_at: now })
        .eq("id", item.id)
        .eq("status", "pending")
        .select("id");
      if (!claimed?.length) continue;

      const result = await sendEmail({
        to: [quote.client_email],
        subject,
        html: wrapEmail(`
          <h1 style="color:#F5F5F5;font-size:24px;font-weight:700;margin:0 0 8px 0;">${subject}</h1>
          <p style="color:#808080;font-size:15px;line-height:1.6;white-space:pre-line;margin:0 0 24px 0;">${body}</p>
          <div style="text-align:center;">
            <a href="${process.env.NEXT_PUBLIC_APP_URL || "https://sendquote.in"}/q/${quote.public_token}"
               style="display:inline-block;padding:14px 32px;background:#00D4AA;color:#0A0A0A;text-decoration:none;border-radius:12px;font-size:15px;font-weight:600;">
              View Quote
            </a>
          </div>
        `),
      });

      if (result.success) {
        processed++;
      } else {
        await admin.from("followup_schedule").update({
          status: "pending",
          sent_at: null,
        }).eq("id", item.id);
      }
    }

    return NextResponse.json({ processed, skipped, total: pending.length });
  } catch (e) {
    console.error("Follow-up process error:", e);
    Sentry.captureException(e);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

// Vercel Cron sends GET; POST kept for the cron dispatcher / manual runs.
// Both go through the same CRON_SECRET check (fail-closed) in the handler.
export const GET = handler;
export const POST = handler;
