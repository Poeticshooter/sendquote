/**
 * A quote may only receive automated follow-ups / expiry nudges while it is
 * still awaiting a buyer decision: `sent` or `opened`, not deleted, and not
 * past its validity date. Accepted, lost, expired, archived, draft and
 * changes-requested quotes must never be chased.
 */
export const FOLLOWUP_ELIGIBLE_STATUSES = ["sent", "opened"] as const;

export function isQuoteFollowupEligible(
  quote: {
    status?: string | null;
    valid_until?: string | null;
    is_deleted?: boolean | null;
  } | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!quote || quote.is_deleted) return false;
  if (!(FOLLOWUP_ELIGIBLE_STATUSES as readonly string[]).includes(quote.status ?? "")) {
    return false;
  }
  if (quote.valid_until && new Date(quote.valid_until).getTime() <= now.getTime()) {
    return false;
  }
  return true;
}
