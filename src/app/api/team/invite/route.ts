import type { NextRequest} from "next/server";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { v4 as uuid } from "uuid";
import { success, parseError, requireAuth } from "@/lib/api-helper";
import { checkMemoryRateLimit } from "@/lib/rate-limit";
import { TeamInviteSchema } from "@/lib/api-validation";
import { getUserPlan } from "@/lib/plan-gates";

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();
    if (!checkMemoryRateLimit(`team-invite:${user.id}`, 10, 60_000)) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const body = await request.json();
    const { email, role } = TeamInviteSchema.parse(body);

    const supabase = await createClient();

    // Plan gate: seats include the account owner (free=1 seat, so no
    // invites; growth=5 seats, so up to 4 invitees). Count existing
    // invited/joined members before adding another.
    const { limits } = await getUserPlan();
    const { count } = await supabase
      .from("team_members")
      .select("*", { count: "exact", head: true })
      .eq("account_user_id", user.id)
      .neq("status", "removed");
    if ((count ?? 0) + 1 /* owner */ + 1 /* new invite */ > limits.team_members) {
      return NextResponse.json(
        { error: `Your plan includes ${limits.team_members} seat(s). Upgrade to invite more team members.` },
        { status: 403 }
      );
    }

    const { data, error } = await supabase
      .from("team_members")
      .insert({
        account_user_id: user.id,
        email,
        role,
        status: "invited",
        invite_token: uuid(),
      })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return success({ success: true, member: data }, 201);
  } catch (e) {
    return parseError(e);
  }
}
