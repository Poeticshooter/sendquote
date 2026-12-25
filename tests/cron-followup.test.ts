import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  isCronPath,
  hasValidCronSecret,
  shouldSkipCsrfForMachineRequest,
} from "@/lib/security/csrf";
import { verifyCronSecret } from "@/lib/security/cron";
import { isQuoteFollowupEligible } from "@/lib/followup/eligibility";

const req = (headers: Record<string, string> = {}) => ({
  headers: { get: (name: string) => headers[name.toLowerCase()] ?? null },
});

describe("cron CSRF skip (middleware)", () => {
  const original = process.env.CRON_SECRET;
  beforeEach(() => { process.env.CRON_SECRET = "test-secret"; });
  afterEach(() => {
    if (original === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = original;
  });

  it("recognises cron paths but not user-facing follow-up scheduling", () => {
    expect(isCronPath("/api/cron/run")).toBe(true);
    expect(isCronPath("/api/cron/reminders")).toBe(true);
    expect(isCronPath("/api/followup/process")).toBe(true);
    expect(isCronPath("/api/expiry/check")).toBe(true);
    expect(isCronPath("/api/reconciliation")).toBe(true);
    expect(isCronPath("/api/followup/schedule")).toBe(false);
    expect(isCronPath("/api/quotes/send")).toBe(false);
  });

  it("skips CSRF for cron paths only with a valid secret", () => {
    const good = req({ authorization: "Bearer test-secret" });
    const bad = req({ authorization: "Bearer wrong" });
    const none = req();
    expect(shouldSkipCsrfForMachineRequest(good, "/api/cron/run")).toBe(true);
    expect(shouldSkipCsrfForMachineRequest(good, "/api/followup/process")).toBe(true);
    expect(shouldSkipCsrfForMachineRequest(bad, "/api/cron/run")).toBe(false);
    expect(shouldSkipCsrfForMachineRequest(none, "/api/cron/run")).toBe(false);
    // Even a valid secret does not skip CSRF on browser endpoints.
    expect(shouldSkipCsrfForMachineRequest(good, "/api/followup/schedule")).toBe(false);
  });

  it("fails closed when CRON_SECRET is unset", () => {
    delete process.env.CRON_SECRET;
    expect(hasValidCronSecret(req({ authorization: "Bearer anything" }))).toBe(false);
    expect(verifyCronSecret(new Request("http://x", {
      headers: { authorization: "Bearer anything" },
    }))).toBe(false);
  });

  it("skips CSRF for the telegram webhook path only", () => {
    expect(shouldSkipCsrfForMachineRequest(req(), "/api/telegram/webhook")).toBe(true);
    expect(shouldSkipCsrfForMachineRequest(req(), "/api/telegram/other")).toBe(false);
  });
});

describe("follow-up eligibility", () => {
  const now = new Date("2026-12-25T00:00:00Z");
  const future = "2027-01-10T00:00:00Z";
  const past = "2026-12-01T00:00:00Z";

  it("allows sent/opened quotes within validity", () => {
    expect(isQuoteFollowupEligible({ status: "sent", valid_until: future }, now)).toBe(true);
    expect(isQuoteFollowupEligible({ status: "opened", valid_until: null }, now)).toBe(true);
  });

  it("blocks accepted/lost/expired/archived/draft/changes_requested", () => {
    for (const status of ["accepted", "lost", "expired", "archived", "draft", "changes_requested"]) {
      expect(isQuoteFollowupEligible({ status, valid_until: future }, now)).toBe(false);
    }
  });

  it("blocks deleted and past-validity quotes", () => {
    expect(isQuoteFollowupEligible({ status: "sent", valid_until: future, is_deleted: true }, now)).toBe(false);
    expect(isQuoteFollowupEligible({ status: "opened", valid_until: past }, now)).toBe(false);
    expect(isQuoteFollowupEligible(null, now)).toBe(false);
  });
});

describe("cron dispatcher GET (Vercel Cron)", () => {
  const original = process.env.CRON_SECRET;
  beforeEach(() => { process.env.CRON_SECRET = "test-secret"; });
  afterEach(() => {
    vi.unstubAllGlobals();
    if (original === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = original;
  });

  const cronRequest = (task: string, auth = "Bearer test-secret") =>
    new Request(`https://sendquote.in/api/cron/run?task=${task}`, {
      headers: { authorization: auth },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    }) as any;

  it("rejects unauthenticated GET", async () => {
    const { GET } = await import("@/app/api/cron/run/route");
    const res = await GET(cronRequest("daily", "Bearer nope"));
    expect(res.status).toBe(401);
  });

  it("handles the followup_process task from vercel.json", async () => {
    const fetchMock = vi.fn(async (_url: string) => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const { GET } = await import("@/app/api/cron/run/route");
    const res = await GET(cronRequest("followup_process"));
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain("/api/followup/process");
  });

  it("rejects unknown tasks instead of silently succeeding", async () => {
    const { GET } = await import("@/app/api/cron/run/route");
    const res = await GET(cronRequest("bogus"));
    expect(res.status).toBe(400);
  });

  it("reports failure when a sub-task fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("boom", { status: 500 })));
    const { GET } = await import("@/app/api/cron/run/route");
    const res = await GET(cronRequest("followup_process"));
    expect(res.status).toBe(500);
  });
});
