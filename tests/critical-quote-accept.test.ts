import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

/**
 * Critical flow: buyer accepts a quote from the public deal-room link.
 *
 * Audit finding C3: opening a quote flips status to `opened`, but the
 * accept_quote RPC only allowed `sent` — so every real buyer who viewed
 * the quote first could never sign. These tests pin the route contract
 * (sent / opened / changes_requested may accept; terminal states may not)
 * plus a migration contract so the RPC itself cannot regress to sent-only.
 */

const state = vi.hoisted(() => ({
  existing: null as null | { status: string; is_deleted: boolean; valid_until: string | null },
  rpcResult: { status: "accepted", quote_id: "quote-1", invoice_number: "INV-001" } as Record<string, unknown>,
  rpcError: null as null | Error,
  rpcCalls: [] as { fn: string; args: Record<string, unknown> }[],
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(() => ({
    from: vi.fn((table: string) => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          maybeSingle: vi.fn(async () => ({ data: state.existing, error: null })),
          single: vi.fn(async () => ({
            data: table === "quotes"
              ? {
                  id: "quote-1", quote_number: "QTE-2026-0001", client_name: "Acme",
                  client_email: "buyer@acme.example", total: 1180, status: "accepted",
                  public_token: "tok", user_id: "seller-1", created_at: "2026-12-01T00:00:00Z",
                }
              : null,
            error: null,
          })),
        })),
      })),
      insert: vi.fn(async () => ({ error: null })),
    })),
    rpc: vi.fn(async (fn: string, args: Record<string, unknown>) => {
      state.rpcCalls.push({ fn, args });
      return { data: state.rpcResult, error: state.rpcError };
    }),
    auth: { admin: { getUserById: vi.fn(async () => ({ data: { user: null } })) } },
  })),
}));

vi.mock("@/lib/crm/sync", () => ({ syncQuoteToCrm: vi.fn(async () => {}) }));
vi.mock("@/lib/email/send", () => ({ sendEmail: vi.fn(async () => ({ success: true })) }));
vi.mock("@/lib/telegram/notify", () => ({ notifyQuoteAccepted: vi.fn(async () => {}) }));

const TOKEN = "550e8400-e29b-41d4-a716-446655440000";

function acceptRequest(body: Record<string, unknown>) {
  return new NextRequest("https://sendquote.in/api/quotes/accept", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

const validBody = {
  public_token: TOKEN,
  signatory_name: "Buyer One",
  signatory_email: "buyer@acme.example",
  signature_data: "data:image/png;base64,iVBORw0KGgo=",
};

describe("POST /api/quotes/accept — status gate", () => {
  beforeEach(() => {
    state.existing = { status: "sent", is_deleted: false, valid_until: null };
    state.rpcResult = { status: "accepted", quote_id: "quote-1", invoice_number: "INV-001" };
    state.rpcError = null;
    state.rpcCalls = [];
  });

  // The core regression: a buyer who opened the deal room (status flipped
  // to `opened` by tracking) or asked for changes must still be able to sign.
  it.each(["sent", "opened", "changes_requested"])(
    "allows acceptance from %s",
    async (status) => {
      state.existing = { status, is_deleted: false, valid_until: null };
      const { POST } = await import("@/app/api/quotes/accept/route");
      const response = await POST(acceptRequest(validBody));
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.success).toBe(true);
      expect(body.invoice_number).toBe("INV-001");
      expect(state.rpcCalls).toHaveLength(1);
      expect(state.rpcCalls[0].fn).toBe("accept_quote");
      expect(state.rpcCalls[0].args).toMatchObject({
        p_public_token: TOKEN,
        p_signatory_name: "Buyer One",
        p_signature_data: validBody.signature_data,
      });
    },
  );

  it.each(["draft", "archived", "lost"])(
    "rejects acceptance from terminal/unpublished status %s without calling the RPC",
    async (status) => {
      state.existing = { status, is_deleted: false, valid_until: null };
      const { POST } = await import("@/app/api/quotes/accept/route");
      const response = await POST(acceptRequest(validBody));
      expect(response.status).toBe(404);
      expect(state.rpcCalls).toHaveLength(0);
    },
  );

  it("rejects an expired quote with 410 and does not call the RPC", async () => {
    state.existing = { status: "expired", is_deleted: false, valid_until: null };
    const { POST } = await import("@/app/api/quotes/accept/route");
    const response = await POST(acceptRequest(validBody));
    expect(response.status).toBe(410);
    expect(state.rpcCalls).toHaveLength(0);
  });

  it("rejects a sent quote whose valid_until has passed, even before expiry cron runs", async () => {
    state.existing = {
      status: "opened",
      is_deleted: false,
      valid_until: new Date(Date.now() - 60_000).toISOString(),
    };
    const { POST } = await import("@/app/api/quotes/accept/route");
    const response = await POST(acceptRequest(validBody));
    expect(response.status).toBe(410);
    expect(state.rpcCalls).toHaveLength(0);
  });

  it("allows acceptance when valid_until is still in the future", async () => {
    state.existing = {
      status: "opened",
      is_deleted: false,
      valid_until: new Date(Date.now() + 86_400_000).toISOString(),
    };
    const { POST } = await import("@/app/api/quotes/accept/route");
    const response = await POST(acceptRequest(validBody));
    expect(response.status).toBe(200);
  });

  it("returns 404 for an unknown token and for a deleted quote", async () => {
    const { POST } = await import("@/app/api/quotes/accept/route");

    state.existing = null;
    expect((await POST(acceptRequest(validBody))).status).toBe(404);

    state.existing = { status: "sent", is_deleted: true, valid_until: null };
    expect((await POST(acceptRequest(validBody))).status).toBe(404);
    expect(state.rpcCalls).toHaveLength(0);
  });

  it("maps a duplicate acceptance (already accepted) to 409", async () => {
    state.existing = { status: "accepted", is_deleted: false, valid_until: null };
    state.rpcResult = { status: "duplicate", message: "Quote already accepted" };
    const { POST } = await import("@/app/api/quotes/accept/route");
    const response = await POST(acceptRequest(validBody));
    expect(response.status).toBe(409);
  });

  it("rejects a payload without a signature or token before touching the DB", async () => {
    const { POST } = await import("@/app/api/quotes/accept/route");
    expect((await POST(acceptRequest({ public_token: TOKEN }))).status).toBe(400);
    expect((await POST(acceptRequest({ signature_data: "data:image/png;base64,x" }))).status).toBe(400);
    expect((await POST(acceptRequest({ ...validBody, public_token: "" }))).status).toBe(400);
    expect((await POST(acceptRequest({ ...validBody, signature_data: "" }))).status).toBe(400);
    expect(state.rpcCalls).toHaveLength(0);
  });
});

describe("accept_quote RPC migration contract", () => {
  it("latest accept_quote definition allows sent/opened/changes_requested, not sent-only", () => {
    const dir = path.resolve(process.cwd(), "supabase/migrations");
    const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
    let latest: { file: string; sql: string } | null = null;
    for (const file of files) {
      const sql = readFileSync(path.join(dir, file), "utf8");
      // Only an actual accept_quote definition counts — other migrations
      // mention it in comments/grants without redefining the status guard.
      const definition = sql.match(
        /create\s+(?:or\s+replace\s+)?function\s+(?:public\.)?accept_quote[\s\S]*/i,
      );
      if (definition) {
        latest = { file, sql: definition[0] };
      }
    }
    expect(latest, "no migration defines accept_quote").not.toBeNull();
    const sql = latest!.sql.toLowerCase();
    // The status guard must name all three acceptable states and must not
    // be the old sent-only check that broke accept-after-open (audit C3).
    expect(sql, `${latest!.file} must allow 'opened'`).toContain("'opened'");
    expect(sql, `${latest!.file} must allow 'changes_requested'`).toContain("'changes_requested'");
    expect(sql).not.toMatch(/status\s*!=\s*'sent'/);
    expect(sql).not.toMatch(/status\s*<>\s*'sent'/);
  });
});
