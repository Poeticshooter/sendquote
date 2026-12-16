import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { success, parseError, requireAuth } from "@/lib/api-helper";
import { scheduleFollowups } from "@/lib/followup/schedule";

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();
    const { quote_id } = await request.json();
    if (!quote_id) return success({ error: "quote_id required" }, 400);

    const supabase = await createClient();
    const scheduled = await scheduleFollowups(supabase, user.id, quote_id);
    return success({ scheduled });
  } catch (e) {
    return parseError(e);
  }
}
