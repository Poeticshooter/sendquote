import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email/send";
import { wrapEmail } from "@/lib/email/templates";
import { verifyCronSecret } from "@/lib/security/cron";
import { escapeHtml } from "@/lib/email/escape";
import { FOLLOWUP_ELIGIBLE_STATUSES } from "@/lib/followup/eligibility";

export const dynamic = "force-dynamic";

async function handler(request: Request) {
  if (!verifyCronSecret(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const admin = createAdminClient();
    const now = new Date().toISOString();

    const targetDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    targetDate.setHours(0, 0, 0, 0);
    const dayEnd = new Date(targetDate);
    dayEnd.setHours(23, 59, 59, 999);

    const { data: expiringQuotes } = await admin
      .from("quotes")
      .select("id, quote_number, client_name, client_email, total, public_token, user_id, valid_until")
      .in("status", [...FOLLOWUP_ELIGIBLE_STATUSES])
      .or("is_deleted.is.null,is_deleted.eq.false")
      .gte("valid_until", targetDate.toISOString())
      .lte("valid_until", dayEnd.toISOString());

    let expiringAlerts = 0;
    if (expiringQuotes) {
      for (const quote of expiringQuotes) {
        const { data: profile } = await admin
          .from("profiles")
          .select("business_name")
          .eq("user_id", quote.user_id)
          .single();

        const quoteUrl = `${process.env.NEXT_PUBLIC_APP_URL || "https://sendquote.in"}/q/${quote.public_token}`;

        const recipientEmail = quote.client_email;
        if (!recipientEmail) continue;

        // Dedupe: a same-day cron retry must not re-send the 3-day warning.
        const { count: alreadyWarned } = await admin
          .from("cron_reminders")
          .select("*", { count: "exact", head: true })
          .eq("quote_id", quote.id)
          .eq("reminder_type", "expiry_warning_3d")
          // Windowed so a quote whose validity was extended can warn again.
          .gte("sent_at", new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString());
        if (alreadyWarned && alreadyWarned > 0) continue;

        const result = await sendEmail({
          to: [recipientEmail],
          subject: `Quote ${quote.quote_number} is expiring soon`,
          html: wrapEmail(`
            <h1 style="color:#F5F5F5;font-size:24px;font-weight:700;margin:0 0 8px 0;">Quote expiring soon</h1>
            <p style="color:#808080;font-size:15px;line-height:1.6;margin:0 0 20px 0;">
              Your quote <strong style="color:#F5F5F5;">${quote.quote_number}</strong> from <strong style="color:#F5F5F5;">${escapeHtml(profile?.business_name || "SendQuote")}</strong> is expiring in 3 days.
            </p>
            <p style="color:#F5F5F5;font-size:20px;font-weight:700;">₹${Number(quote.total).toLocaleString("en-IN")}</p>
            <div style="text-align:center;margin-top:24px;">
              <a href="${quoteUrl}" style="display:inline-block;padding:14px 32px;background:#00D4AA;color:#0A0A0A;text-decoration:none;border-radius:12px;font-size:15px;font-weight:600;">
                View & Accept
              </a>
            </div>
          `),
        });
        if (result.success) {
          expiringAlerts++;
          await admin.from("cron_reminders").insert({
            quote_id: quote.id,
            reminder_type: "expiry_warning_3d",
            sent_at: now,
          });
        }
      }
    }

    const { data: overdueQuotes } = await admin
      .from("quotes")
      .select("id")
      .in("status", [...FOLLOWUP_ELIGIBLE_STATUSES])
      .or("is_deleted.is.null,is_deleted.eq.false")
      .lt("valid_until", now);

    if (overdueQuotes?.length) {
      const ids = overdueQuotes.map(q => q.id);
      // Status guard: never flip a quote accepted/lost in the meantime.
      await admin.from("quotes").update({ status: "expired", updated_at: now })
        .in("id", ids).in("status", [...FOLLOWUP_ELIGIBLE_STATUSES]);
      // No follow-ups for quotes that just expired.
      await admin.from("followup_schedule").update({ status: "cancelled" })
        .in("quote_id", ids).eq("status", "pending");
    }

    return NextResponse.json({
      checked: true,
      expiringAlerts,
      autoExpired: overdueQuotes?.length || 0,
    });
  } catch (e) {
    console.error("Expiry check error:", e);
    Sentry.captureException(e);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

// Vercel Cron sends GET; POST kept for the cron dispatcher / manual runs.
// Both go through the same CRON_SECRET check (fail-closed) in the handler.
export const GET = handler;
export const POST = handler;
