import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

/**
 * Critical flow: cron authentication + dispatch.
 *
 * Audit finding C6: Vercel Cron sends GET, the routes only exported POST;
 * middleware CSRF rejected cron/telegram server-to-server calls with 403;
 * vercel.json schedules task=followup_process which the dispatcher did not
 * handle. Follow-ups, reminders, expiry and digest were all dead.
 * These tests pin: GET + POST both work with the secret, neither works
 * without it, every scheduled task dispatches, and CSRF skips only the
 * server-to-server prefixes (browser POSTs stay protected).
 */

const SECRET = "test-cron-secret";
const fetchMock = vi.fn();

async function loadCronRun() {
  // src/app/api/cron/run/route.ts reads CRON_SECRET at module load.
  vi.resetModules();
  vi.stubEnv("CRON_SECRET", SECRET);
  return import("@/app/api/cron/run/route");
}

function cronRequest(method: string, task: string, auth?: string) {
  return new NextRequest(`https://sendquote.in/api/cron/run?task=${task}`, {
    method,
    headers: auth ? { authorization: auth } : {},
  });
}

describe("cron dispatcher auth (GET is what Vercel Cron sends)", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({ ok: true, text: async () => "ok" });
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("GET with the correct secret dispatches the daily tasks", async () => {
    const route = await loadCronRun();
    expect(typeof route.GET, "cron route must export GET for Vercel Cron").toBe("function");
    const response = await route.GET(cronRequest("GET", "daily", `Bearer ${SECRET}`));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.success).toBe(true);
    expect(body.results.expiry_check.status).toBe("ok");
    expect(body.results.payment_reminders.status).toBe("ok");
    expect(body.results.followup_process.status).toBe("ok");
    // Internal dispatch must carry the secret so sub-routes accept it.
    for (const [, init] of fetchMock.mock.calls) {
      expect(init.headers.Authorization).toBe(`Bearer ${SECRET}`);
    }
  });

  it("GET without a secret, or with a wrong secret, is 401 and dispatches nothing", async () => {
    const route = await loadCronRun();
    expect(typeof route.GET, "cron route must export GET for Vercel Cron").toBe("function");
    expect((await route.GET(cronRequest("GET", "daily"))).status).toBe(401);
    expect((await route.GET(cronRequest("GET", "daily", "Bearer wrong-secret-value"))).status).toBe(401);
    expect((await route.GET(cronRequest("GET", "daily", SECRET))).status).toBe(401); // no Bearer prefix
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("POST still works with the secret and is rejected without it", async () => {
    const route = await loadCronRun();
    expect((await route.POST(cronRequest("POST", "weekly"))).status).toBe(401);
    const response = await route.POST(cronRequest("POST", "weekly", `Bearer ${SECRET}`));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.results.reconciliation.status).toBe("ok");
    expect(body.results.weekly_digest.status).toBe("ok");
  });

  it("handles the followup_process task that vercel.json schedules", async () => {
    const route = await loadCronRun();
    const handler = route.GET ?? route.POST;
    const response = await handler(cronRequest("GET", "followup_process", `Bearer ${SECRET}`));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.results.followup_process?.status).toBe("ok");
    const paths = fetchMock.mock.calls.map(([url]) => String(url));
    expect(paths.some((u) => u.includes("/api/followup/process"))).toBe(true);
  });

  it("fails closed when CRON_SECRET is not configured", async () => {
    vi.resetModules();
    vi.stubEnv("CRON_SECRET", "");
    const route = await import("@/app/api/cron/run/route");
    const response = await route.POST(cronRequest("POST", "daily", "Bearer "));
    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("verifyCronSecret (sub-route guard)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("accepts only the exact Bearer secret", async () => {
    vi.stubEnv("CRON_SECRET", SECRET);
    const { verifyCronSecret } = await import("@/lib/security/cron");
    const req = (auth?: string) =>
      new Request("https://sendquote.in/api/cron/reminders", {
        method: "POST",
        headers: auth ? { authorization: auth } : {},
      });
    expect(verifyCronSecret(req(`Bearer ${SECRET}`))).toBe(true);
    expect(verifyCronSecret(req())).toBe(false);
    expect(verifyCronSecret(req("Bearer wrong-secret-value"))).toBe(false);
    expect(verifyCronSecret(req(SECRET))).toBe(false);
    expect(verifyCronSecret(req(`Bearer ${SECRET}extra`))).toBe(false);
  });

  it("fails closed when CRON_SECRET is unset", async () => {
    vi.stubEnv("CRON_SECRET", "");
    const { verifyCronSecret } = await import("@/lib/security/cron");
    const req = new Request("https://sendquote.in/api/cron/reminders", {
      method: "POST",
      headers: { authorization: "Bearer anything" },
    });
    expect(verifyCronSecret(req)).toBe(false);
  });

  it("reminders sub-route returns 401 without the secret", async () => {
    vi.stubEnv("CRON_SECRET", SECRET);
    const { POST } = await import("@/app/api/cron/reminders/route");
    const response = await POST(
      new Request("https://sendquote.in/api/cron/reminders", { method: "POST" }),
    );
    expect(response.status).toBe(401);
  });
});

describe("middleware CSRF skip logic", () => {
  async function middlewareStatus(pathname: string, headers: Record<string, string> = {}) {
    vi.resetModules();
    const { middleware } = await import("../middleware");
    const request = new NextRequest(`https://sendquote.in${pathname}`, {
      method: "POST",
      headers: { "user-agent": "Mozilla/5.0", ...headers },
    });
    const response = await middleware(request);
    return response.status;
  }

  it("does not CSRF-block cron POSTs that present the valid secret (no Origin header)", async () => {
    // Vercel Cron and the dispatcher's internal calls authenticate with a
    // bearer secret, not cookies, so an Origin check can only break them
    // (audit C6). The skip is fail-closed: no valid secret, no skip.
    vi.stubEnv("CRON_SECRET", SECRET);
    const auth = { authorization: `Bearer ${SECRET}` };
    expect(await middlewareStatus("/api/cron/run?task=daily", auth)).not.toBe(403);
    expect(await middlewareStatus("/api/cron/reminders", auth)).not.toBe(403);
    expect(await middlewareStatus("/api/followup/process", auth)).not.toBe(403);
    expect(await middlewareStatus("/api/expiry/check", auth)).not.toBe(403);
    vi.unstubAllEnvs();
  });

  it("does not skip CSRF for cron paths without the secret, but telegram webhook skips", async () => {
    vi.stubEnv("CRON_SECRET", SECRET);
    expect(await middlewareStatus("/api/cron/run?task=daily")).toBe(403);
    expect(
      await middlewareStatus("/api/cron/run?task=daily", { authorization: "Bearer wrong" }),
    ).toBe(403);
    // Telegram cannot present our cron secret; its route verifies
    // Telegram's own secret-token header instead.
    expect(await middlewareStatus("/api/telegram/webhook")).not.toBe(403);
    vi.unstubAllEnvs();
  });

  it("still CSRF-blocks browser POSTs without a valid origin", async () => {
    expect(await middlewareStatus("/api/quotes")).toBe(403);
    expect(await middlewareStatus("/api/quotes", { origin: "https://evil.example" })).toBe(403);
  });

  it("allows browser POSTs from the app origin", async () => {
    expect(await middlewareStatus("/api/quotes", { origin: "https://sendquote.in" })).not.toBe(403);
  });
});
