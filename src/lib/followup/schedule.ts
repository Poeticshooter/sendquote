import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isQuoteFollowupEligible } from "./eligibility";

/**
 * Schedule follow-up reminders for a sent quote.
 * Called directly (not over HTTP) so the caller's authenticated
 * Supabase client and RLS context are preserved.
 * Re-sending a quote replaces its still-pending schedules instead
 * of duplicating them.
 */
export async function scheduleFollowups(
  supabase: SupabaseClient,
  userId: string,
  quoteId: string,
): Promise<number> {
  const { data: quote } = await supabase
    .from("quotes")
    .select("id, status, valid_until, is_deleted")
    .eq("id", quoteId)
    .eq("user_id", userId)
    .single();
  if (!quote || !isQuoteFollowupEligible(quote)) return 0;

  const { data: sequences } = await supabase
    .from("followup_sequences")
    .select("*")
    .eq("is_active", true)
    .or(`user_id.eq.${userId},user_id.is.null,user_id.eq.00000000-0000-0000-0000-000000000000`);
  if (!sequences?.length) return 0;

  const now = new Date();
  const schedules: {
    quote_id: string;
    sequence_id: string;
    step: number;
    scheduled_at: string;
    status: string;
  }[] = [];
  for (const seq of sequences) {
    const shouldSchedule = seq.trigger_condition === "sent" ||
      (seq.trigger_condition === "expiring_soon" && quote.valid_until);
    if (!shouldSchedule) continue;
    const days: number[] = Array.isArray(seq.trigger_days) ? seq.trigger_days : [];
    days.forEach((dayOffset, index) => {
      const scheduledAt = new Date(now);
      scheduledAt.setDate(scheduledAt.getDate() + dayOffset);
      scheduledAt.setHours(9, 0, 0, 0);
      schedules.push({
        quote_id: quoteId,
        sequence_id: seq.id,
        step: index + 1,
        scheduled_at: scheduledAt.toISOString(),
        status: "pending",
      });
    });
  }

  // Replace pending schedules so a re-send doesn't duplicate reminders.
  await supabase
    .from("followup_schedule")
    .delete()
    .eq("quote_id", quoteId)
    .eq("status", "pending");

  if (schedules.length) {
    const { error } = await supabase.from("followup_schedule").insert(schedules);
    if (error) throw error;
  }
  return schedules.length;
}
