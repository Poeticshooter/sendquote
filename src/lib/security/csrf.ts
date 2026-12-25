const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://sendquote.in";
const ALLOWED_ORIGINS = [
  APP_URL,
  // www variant of the app origin is the same site
  APP_URL.replace("://", "://www."),
  ...(process.env.NODE_ENV !== "production" ? ["http://localhost:3000"] : []),
];

export function verifyOrigin(request: {
  headers: { get: (name: string) => string | null };
}): { ok: true } | { ok: false; status: number; message: string } {
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const checkValue = origin || referer;
  if (!checkValue) return { ok: false, status: 403, message: "Origin not verified" };

  try {
    const url = new URL(checkValue);
    const allowed = ALLOWED_ORIGINS.filter(Boolean);
    if (!allowed.some((a) => {
      try { return new URL(a).origin === url.origin; }
      catch { return false; }
    })) {
      return { ok: false, status: 403, message: "Origin not allowed" };
    }
  } catch {
    return { ok: false, status: 403, message: "Invalid origin" };
  }
  return { ok: true };
}

/**
 * Machine-to-machine endpoints (Vercel Cron, the cron dispatcher's internal
 * calls, Telegram) carry no browser Origin, so origin-based CSRF checks
 * would 403 them. CSRF also does not apply to them: they authenticate with
 * a bearer secret / webhook secret, not ambient cookies, so a cross-site
 * form cannot forge an authenticated request.
 *
 * Design: middleware skips the CSRF origin check for cron paths ONLY when
 * the request already presents a valid CRON_SECRET bearer token
 * (fail-closed: unset secret => no skip). Route handlers still verify the
 * secret themselves, so the middleware check is defence in depth, not the
 * only gate. Telegram cannot present our cron secret, so its exact webhook
 * path skips CSRF and the route verifies Telegram's secret-token header
 * when TELEGRAM_WEBHOOK_SECRET is configured.
 *
 * Edge-runtime safe: no Node `crypto` import (middleware may run on Edge).
 */
export function timingSafeEqualString(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

const CRON_EXACT_PATHS = new Set([
  "/api/cron/run",
  "/api/followup/process",
  "/api/expiry/check",
  "/api/reconciliation",
]);

export function isCronPath(pathname: string): boolean {
  return CRON_EXACT_PATHS.has(pathname) || pathname.startsWith("/api/cron/");
}

export function hasValidCronSecret(request: {
  headers: { get: (name: string) => string | null };
}): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false; // fail closed
  const auth = request.headers.get("authorization") || "";
  return timingSafeEqualString(auth, `Bearer ${secret}`);
}

export function shouldSkipCsrfForMachineRequest(
  request: { headers: { get: (name: string) => string | null } },
  pathname: string,
): boolean {
  if (pathname === "/api/telegram/webhook") return true;
  if (isCronPath(pathname)) return hasValidCronSecret(request);
  return false;
}
