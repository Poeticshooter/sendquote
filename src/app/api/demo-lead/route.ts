import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkMemoryRateLimit } from "@/lib/rate-limit";
import { parseError } from "@/lib/api-helper";
import { normalizeIndianPhone } from "@/lib/share";

/**
 * Founder lead capture for the /demo page ("Get your last quote
 * rebuilt free"). This is studio lead capture for concierge sales —
 * NOT a marketplace: no homeowner leads are bought, sold or matched.
 *
 * Storage: the existing `leads` table. Preferred path uses the
 * extended columns from migration
 * supabase/migrations/20261226_demo_leads.sql (prepared, owner-applied).
 * Until that migration is applied, we fall back to the legacy shape
 * (email + source + notes JSON) so no submission is lost. Email is
 * optional on the form; when absent a clearly-marked placeholder
 * derived from the phone satisfies the legacy NOT NULL/UNIQUE email
 * column, with the real contact details in notes.
 */

const DemoLeadSchema = z.object({
  name: z.string().trim().min(2).max(120),
  studio: z.string().trim().min(2).max(160),
  phone: z.string().trim().min(10).max(20),
  city: z.string().trim().min(2).max(80),
  monthly_quotes: z.enum(["1-5", "6-15", "16-30", "30+"]),
  email: z.string().trim().email().max(320).optional().or(z.literal("")),
  // Honeypot: real users never fill this.
  website: z.string().max(200).optional().default(""),
});

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    if (!checkMemoryRateLimit(`demo-lead:${ip}`, 5, 60 * 60_000)) {
      return NextResponse.json(
        { error: "Too many requests. Please try again in an hour, or email sales@sendquote.in." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const data = DemoLeadSchema.parse(body);
    if (data.website) {
      // Bot honeypot — pretend success, store nothing.
      return NextResponse.json({ success: true });
    }
    const phone = normalizeIndianPhone(data.phone);
    if (!phone) {
      return NextResponse.json(
        { error: "Please enter a valid Indian mobile number for WhatsApp." },
        { status: 400 }
      );
    }

    const notes = JSON.stringify({
      kind: "demo_quote_rebuild",
      name: data.name,
      studio: data.studio,
      phone: `+${phone}`,
      city: data.city,
      monthly_quotes: data.monthly_quotes,
      email: data.email || null,
    });
    const email = data.email || `demo+${phone}@leads.sendquote.in`;

    const admin = createAdminClient();

    // Preferred: extended columns (after 20261226_demo_leads.sql).
    const extended = await admin.from("leads").insert({
      email,
      source: "demo_quote_rebuild",
      status: "new",
      notes,
      ip_address: ip,
      name: data.name,
      studio_name: data.studio,
      phone: `+${phone}`,
      city: data.city,
      monthly_quotes: data.monthly_quotes,
    });
    if (!extended.error) return NextResponse.json({ success: true });

    // Fallback: legacy columns only (migration not applied yet).
    const legacy = await admin.from("leads").insert({
      email,
      source: "demo_quote_rebuild",
      status: "new",
      notes,
      ip_address: ip,
    });
    if (!legacy.error) return NextResponse.json({ success: true });

    // Same studio submitting again: refresh the existing lead.
    if (legacy.error.code === "23505") {
      const { error: updateError } = await admin
        .from("leads")
        .update({ notes, status: "new", source: "demo_quote_rebuild" })
        .eq("email", email);
      if (!updateError) return NextResponse.json({ success: true });
    }

    console.error("[demo-lead] insert failed:", extended.error.message, legacy.error.message);
    return NextResponse.json(
      {
        error:
          "We could not save your request just now. Please email sales@sendquote.in with your studio name and WhatsApp number and we will set up your free rebuild.",
      },
      { status: 502 }
    );
  } catch (e) {
    return parseError(e);
  }
}
