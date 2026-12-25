-- Migration: extend leads for founder demo lead capture (/demo page)
-- Prepared 2026-12-26. NOT APPLIED by the build agent — owner applies
-- via Supabase dashboard → SQL Editor (paste whole file → Run).
-- The app works before this is applied (legacy fallback in
-- src/app/api/demo-lead/route.ts); applying it stores demo leads in
-- proper columns instead of only inside notes JSON.
--
-- This is studio lead capture for concierge sales, NOT a marketplace:
-- no homeowner PII, no lead matching, no resale.

BEGIN;

ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS name text,
  ADD COLUMN IF NOT EXISTS studio_name text,
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS city text,
  ADD COLUMN IF NOT EXISTS monthly_quotes text;

-- Demo form email is optional; phone is the real contact channel.
ALTER TABLE public.leads ALTER COLUMN email DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_leads_source_created
  ON public.leads (source, created_at);

-- RLS: leads must never be anon-readable. Inserts go through the
-- server (service role) only. This restates the intent of the
-- 20261225 security lockdown for this table; if that migration is
-- already applied these statements are harmless no-ops/replacements.
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "leads_no_anon_access" ON public.leads;
CREATE POLICY "leads_no_anon_access"
  ON public.leads
  FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
