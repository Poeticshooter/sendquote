import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { BuyerChatSchema } from "@/lib/api-validation";
import { parseError } from "@/lib/api-helper";
import { checkMemoryRateLimit } from "@/lib/rate-limit";

/**
 * Buyer (unauthenticated) deal-room chat.
 *
 * The buyer is identified solely by the quote's public token, exactly
 * like /api/quotes/accept. This previously used the anon Supabase
 * client "so RLS is enforced", but no RLS policy grants anon access to
 * quotes or deal_room_messages (policies are TO authenticated), so the
 * quote lookup always came back empty and every buyer message 404'd.
 * Instead: validate the token server-side, then use the admin client
 * scoped to that one quote. The token never grants access to any other
 * quote's messages.
 */
async function resolveQuote(publicToken: string) {
  const supabase = createAdminClient();
  const { data: quote } = await supabase
    .from("quotes")
    .select("id, status, is_deleted")
    .eq("public_token", publicToken)
    .maybeSingle();
  if (!quote || quote.is_deleted || ["draft", "archived", "lost"].includes(quote.status)) {
    return null;
  }
  return { supabase, quote };
}

export async function GET(request: NextRequest) {
  try {
    const publicToken = new URL(request.url).searchParams.get("public_token");
    if (!publicToken || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(publicToken)) {
      return NextResponse.json({ error: "Missing or invalid public_token" }, { status: 400 });
    }
    const resolved = await resolveQuote(publicToken);
    if (!resolved) {
      return NextResponse.json({ error: "Quote not found" }, { status: 404 });
    }
    const { data, error } = await resolved.supabase
      .from("deal_room_messages")
      .select("id, sender_type, sender_name, message, created_at")
      .eq("quote_id", resolved.quote.id)
      .order("created_at", { ascending: true });
    if (error) throw error;
    return NextResponse.json(data);
  } catch (e) {
    return parseError(e);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { public_token, message, sender_name } = BuyerChatSchema.parse(body);

    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    if (!checkMemoryRateLimit(`buyer-chat:${public_token}:${ip}`, 30, 60_000)) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const resolved = await resolveQuote(public_token);
    if (!resolved) {
      return NextResponse.json({ error: "Quote not found" }, { status: 404 });
    }

    const { data, error } = await resolved.supabase
      .from("deal_room_messages")
      .insert({
        quote_id: resolved.quote.id,
        sender_type: "buyer",
        sender_name: sender_name || "Buyer",
        message: message.trim(),
      })
      .select("id, sender_type, sender_name, message, created_at")
      .single();

    if (error) throw error;
    return NextResponse.json(data, { status: 201 });
  } catch (e) {
    return parseError(e);
  }
}
