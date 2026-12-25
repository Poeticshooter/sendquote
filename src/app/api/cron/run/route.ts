import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { verifyCronSecret } from "@/lib/security/cron";

export const dynamic = "force-dynamic";

/**
 * Cron dispatcher. Vercel Cron invokes this with GET and (when CRON_SECRET
 * is set in the Vercel project) an `Authorization: Bearer <CRON_SECRET>`
 * header; POST is kept for manual/internal triggering. Both fail closed
 * when CRON_SECRET is unset or mismatched.
 *
 * Tasks (vercel.json): daily, weekly, followup_process. `daily` also runs
 * followup_process as a retry safety net for anything the dedicated
 * followup_process run missed; the follow-up processor claims rows before
 * sending, so the overlap cannot double-send.
 */
const TASKS: Record<string, [name: string, path: string][]> = {
  daily: [
    ["expiry_check", "/api/expiry/check"],
    ["payment_reminders", "/api/cron/reminders"],
    ["followup_process", "/api/followup/process"],
  ],
  weekly: [
    ["reconciliation", "/api/reconciliation"],
    ["weekly_digest", "/api/cron/weekly-digest"],
  ],
  followup_process: [["followup_process", "/api/followup/process"]],
};
TASKS.all = [...TASKS.daily, ...TASKS.weekly];

async function handler(request: NextRequest) {
  if (!verifyCronSecret(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const task = searchParams.get("task") || "all";
  const jobs = TASKS[task];
  if (!jobs) {
    return NextResponse.json({ error: `Unknown cron task: ${task}` }, { status: 400 });
  }

  const results: Record<string, { status: string; error?: string }> = {};
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://sendquote.in").replace(/\/$/, "");

  async function runTask(name: string, path: string) {
    try {
      const res = await fetch(`${baseUrl}${path}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` },
        cache: "no-store",
      });
      results[name] = { status: res.ok ? "ok" : "failed" };
      if (!res.ok) {
        const text = await res.text().catch(() => "unknown");
        results[name].error = `${res.status}: ${text.slice(0, 200)}`;
      }
    } catch (e) {
      results[name] = { status: "error", error: String(e) };
      Sentry.captureException(e, { extra: { cronTask: name } });
    }
  }

  try {
    await Promise.all(jobs.map(([name, path]) => runTask(name, path)));
  } catch (e) {
    Sentry.captureException(e);
    return NextResponse.json({ error: "Cron dispatch failed", results }, { status: 500 });
  }

  const failed = Object.values(results).some((r) => r.status !== "ok");
  return NextResponse.json(
    { success: !failed, task, results },
    { status: failed ? 500 : 200 },
  );
}

export const GET = handler;
export const POST = handler;
