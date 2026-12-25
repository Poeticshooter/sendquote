-- ============================================================================
-- SendQuote security lockdown — 2026-12-25 (audit C1, C2 + High RLS items)
-- ============================================================================
-- DO NOT auto-apply. Run manually in the Supabase SQL editor AFTER reading
-- docs/security-lockdown-apply-20261225.md. In short:
--   1. Deploy the companion code changes first (public quote field
--      allowlist + noindex, plan gates, CRM owner scoping, email rate
--      limits, generateQuoteNumber via service-role client).
--   2. Make sure server-side plan activation exists (webhook/service-role).
--      This migration deliberately breaks the old client-trusted upgrade
--      path (browser updating profiles.plan / inserting subscriptions).
--   3. Set the operator's own profile role='admin' BEFORE applying if the
--      admin pages must keep working (plan='pro'/'enterprise' no longer
--      counts as admin anywhere):
--        UPDATE public.profiles SET role = 'admin'
--         WHERE user_id = '<operator auth user uuid>';
--   4. Paste this whole file into the SQL editor and run it once. It is
--      idempotent-ish: re-running is safe (drops use IF EXISTS, creates
--      check pg_policies, function/trigger use CREATE OR REPLACE).
--   5. Run the verification queries at the bottom of this file.
--
-- What this fixes:
--   C1  Any logged-in user could UPDATE own profiles row setting
--       plan='enterprise', role='admin' (no column guard), then read every
--       customer's PII via the admin profiles policy.
--   C2  SECURITY DEFINER RPCs (process_razorpay_payment, accept_quote, ...)
--       were executable by PUBLIC/anon/authenticated with no REVOKE, so
--       anyone could mark invoices paid / activate subscriptions without a
--       Razorpay webhook signature.
--   H   Old permissive RLS policies from 20260608/20260611/20260615 were
--       never dropped, so they OR with the stricter 20260616/20260617
--       policies: leads anon-readable, quote_signatures forgeable by
--       anyone, webhook_events/admin_audit_log/analytics insertable by
--       anyone, coupons enumerable, plan='pro' treated as admin, sellers
--       able to UPDATE own invoices/subscriptions (mark paid / self-upgrade).
--
-- Rollback: see docs/security-lockdown-apply-20261225.md. There is no
-- automatic down-migration; rolling back re-opens C1/C2, so only do it to
-- restore a broken flow while fixing forward.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Helper: is_admin() — role-based, SECURITY DEFINER so policies on
--    profiles itself don't recurse. Returns a boolean about the CALLER only,
--    so granting EXECUTE to authenticated is safe.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE user_id = auth.uid() AND role = 'admin'
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. C1: profiles privileged-column guard (trigger).
--    Non-service-role callers may edit their own business details but may
--    NOT change billing/privilege columns. Comparison is via to_jsonb so
--    columns that don't exist in a given environment (is_admin, role, ...)
--    are simply skipped instead of breaking the migration (schema drift).
--    Counters (quote_counter, invoice_counter, monthly_quote_count) are
--    deliberately NOT guarded: increment_quote_counter() runs in the
--    caller's JWT context and must keep working until it is moved fully
--    server-side; resetting own counter is low-impact (quote limits count
--    rows in quotes, not the counter).
--    Bypass: service_role JWT (webhook, admin client, cron) and direct
--    postgres/SQL-editor sessions (auth.uid() IS NULL).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_profile_privileged_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  col text;
  old_j jsonb;
  new_j jsonb;
  privileged constant text[] := ARRAY[
    'plan', 'plan_expiry', 'plan_expires_at', 'billing_cycle',
    'role', 'is_admin', 'suspended', 'subscription_status',
    'beta_voice_assistant'
  ];
BEGIN
  IF coalesce(auth.role(), '') = 'service_role' OR auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  new_j := to_jsonb(NEW);

  IF TG_OP = 'INSERT' THEN
    -- A self-created profile must start unprivileged.
    IF coalesce(new_j ->> 'plan', 'free') NOT IN ('free', 'starter')
       OR coalesce(new_j ->> 'role', 'user') <> 'user'
       OR coalesce((new_j ->> 'is_admin')::boolean, false)
       OR coalesce((new_j ->> 'suspended')::boolean, false) THEN
      RAISE EXCEPTION 'profiles: privileged columns can only be set by the billing/admin system'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  old_j := to_jsonb(OLD);

  -- Identity columns are immutable for non-service callers.
  IF (new_j -> 'id') IS DISTINCT FROM (old_j -> 'id')
     OR (new_j -> 'user_id') IS DISTINCT FROM (old_j -> 'user_id') THEN
    RAISE EXCEPTION 'profiles: id/user_id are immutable'
      USING ERRCODE = '42501';
  END IF;

  FOREACH col IN ARRAY privileged LOOP
    IF new_j ? col AND (new_j -> col) IS DISTINCT FROM (old_j -> col) THEN
      RAISE EXCEPTION 'profiles.% can only be changed by the billing/admin system', col
        USING ERRCODE = '42501';
    END IF;
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_profile_privileged_columns ON public.profiles;
CREATE TRIGGER guard_profile_privileged_columns
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_privileged_columns();

-- The trigger function itself must never be callable as an RPC.
REVOKE EXECUTE ON FUNCTION public.guard_profile_privileged_columns()
  FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. C2: lock down SECURITY DEFINER RPCs.
--    Every caller in src/ uses the service-role (admin) client:
--      process_razorpay_payment  <- /api/webhook/razorpay (signature-checked)
--      accept_quote              <- /api/quotes/accept   (token-checked)
--      increment_rate_limit      <- src/lib/security.ts  (admin client)
--      increment_quote_view      <- /q/[token] page      (admin client)
--      increment_quote_counter   <- generateQuoteNumber  (admin client after
--                                   the companion code change)
--    The rest are trigger/internal helpers with no legitimate RPC caller.
--    Revoke from PUBLIC + anon + authenticated, grant service_role only,
--    and pin search_path=public (bodies reference public tables; some are
--    unqualified, so '' would break them).
--    The loop matches by name regardless of argument signature, so
--    overloaded/older variants are covered too.
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  fn record;
  locked constant text[] := ARRAY[
    'process_razorpay_payment',
    'accept_quote',
    'increment_rate_limit',
    'increment_quote_view',
    'increment_quote_counter',
    'create_quote_with_items',
    'check_and_award_achievements',
    'on_quote_insert_check_achievements',
    'log_quote_status_change'
  ];
BEGIN
  FOR fn IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = ANY (locked)
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', fn.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', fn.sig);
    EXECUTE format('ALTER FUNCTION %s SET search_path = public', fn.sig);
    RAISE NOTICE 'locked down %', fn.sig;
  END LOOP;
END;
$$;

-- rate_limits is only touched through increment_rate_limit (SECURITY
-- DEFINER). No direct anon/authenticated access at all.
DO $$
BEGIN
  IF to_regclass('public.rate_limits') IS NOT NULL THEN
    ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON TABLE public.rate_limits FROM anon, authenticated;
  END IF;
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. Drop old permissive policies that OR with the stricter ones.
--    (Permissive policies are OR'd: the weakest one wins.)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  pol record;
  drops constant text[][] := ARRAY[
    -- leads: anon-readable (20260615 USING(true), no TO clause = PUBLIC)
    ['leads', 'leads_select_policy'],
    ['leads', 'leads_insert_policy'],
    -- leads: any authenticated user could read unassigned landing leads
    ['leads', 'Users can read own leads'],
    ['leads', 'Users can insert leads'],
    ['leads', 'Users can manage own leads'],
    -- signatures forgeable by anyone (accept_quote RPC inserts instead)
    ['quote_signatures', 'quote_signatures_insert_policy'],
    -- quote events forgeable by anyone (buyer events go via /api/events
    -- with the admin client; seller events get an own-quote policy below)
    ['quote_events', 'quote_events_insert_policy'],
    ['quote_events', 'Anyone can insert quote events'],
    -- system tables insertable by anyone
    ['webhook_events', 'webhook_events_insert_policy'],
    ['admin_audit_log', 'admin_audit_log_insert_policy'],
    ['analytics_events', 'analytics_events_insert_policy'],
    ['error_logs', 'error_logs_insert_policy'],
    -- plan='pro'/'enterprise' treated as admin (pre-role-column policies)
    ['admin_audit_log', 'admin_audit_log_select_policy'],
    ['admin_audit_log', 'Only admins can view audit log'],
    ['error_logs', 'error_logs_select_policy'],
    ['error_logs', 'Users can view own error logs'],
    -- achievements insertable for any user_id
    ['user_achievements', 'System can insert achievements'],
    -- org creation by anon (WITH CHECK(true), no TO clause)
    ['organizations', 'organizations_insert_policy'],
    -- coupon codes enumerable by every authenticated user; no app code
    -- reads coupons from the browser — validation must be server-side
    ['coupons', 'Users can view coupons'],
    -- templates readable by anon; authenticated policy already exists
    ['quote_templates', 'Anyone can read templates'],
    -- seller self-service financial writes: mark own invoice paid,
    -- self-upgrade/cancel own subscription. Webhook/RPC (service_role)
    -- remains able to write. NOTE: this intentionally breaks the old
    -- client-trusted billing-settings upgrade handler.
    ['invoices', 'invoices_update_policy'],
    ['invoices', 'Users can update own invoices'],
    ['subscriptions', 'subscriptions_update_policy'],
    ['subscriptions', 'Users can update own subscriptions'],
    ['payments', 'payments_insert_policy'],
    -- admin policies recreated below via is_admin() (avoids profiles
    -- self-referencing policy recursion and plan-based admin)
    ['profiles', 'Admins can read all profiles'],
    ['admin_sessions', 'Only admins can read admin sessions']
  ];
  i int;
BEGIN
  FOR i IN 1 .. array_length(drops, 1) LOOP
    IF to_regclass('public.' || drops[i][1]) IS NOT NULL THEN
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', drops[i][2], drops[i][1]);
    END IF;
  END LOOP;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. Recreate the still-needed policies in strict form.
-- ----------------------------------------------------------------------------

-- 5a. Admin reads: role='admin' only (set operator role before applying).
DO $$
BEGIN
  IF to_regclass('public.profiles') IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public'
                     AND tablename='profiles' AND policyname='Admins can read all profiles') THEN
    CREATE POLICY "Admins can read all profiles" ON public.profiles
      FOR SELECT TO authenticated USING (public.is_admin());
  END IF;

  IF to_regclass('public.admin_sessions') IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public'
                     AND tablename='admin_sessions' AND policyname='Only admins can read admin sessions') THEN
    CREATE POLICY "Only admins can read admin sessions" ON public.admin_sessions
      FOR SELECT TO authenticated USING (public.is_admin());
  END IF;

  IF to_regclass('public.admin_audit_log') IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public'
                     AND tablename='admin_audit_log' AND policyname='admin_audit_log_select_policy') THEN
    CREATE POLICY admin_audit_log_select_policy ON public.admin_audit_log
      FOR SELECT TO authenticated USING (public.is_admin());
  END IF;

  -- error_logs: own rows, or admin. (No insert policy: service_role only.)
  IF to_regclass('public.error_logs') IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public'
                     AND tablename='error_logs' AND policyname='error_logs_select_policy') THEN
    CREATE POLICY error_logs_select_policy ON public.error_logs
      FOR SELECT TO authenticated
      USING (auth.uid() = user_id OR public.is_admin());
  END IF;
END;
$$;

-- 5b. Leads: insert-only for the public (landing capture), read own only.
--     Insert may not attribute the lead to someone else.
DO $$
BEGIN
  IF to_regclass('public.leads') IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public'
                   AND tablename='leads' AND policyname='leads_insert_policy') THEN
      IF EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema='public' AND table_name='leads'
                   AND column_name='user_id') THEN
        CREATE POLICY leads_insert_policy ON public.leads
          FOR INSERT TO anon, authenticated
          WITH CHECK (user_id IS NULL OR user_id = auth.uid());
        CREATE POLICY leads_select_own_policy ON public.leads
          FOR SELECT TO authenticated USING (user_id = auth.uid());
      ELSE
        -- No user_id column in this environment: insert-only, no reads.
        CREATE POLICY leads_insert_policy ON public.leads
          FOR INSERT TO anon, authenticated WITH CHECK (true);
      END IF;
    END IF;
  END IF;
END;
$$;

-- 5c. Seller-side quote_events insert (status-change audit trail from
--     src/lib/supabase/queries.ts). Buyer/view events go through
--     /api/events with the admin client and bypass RLS.
DO $$
BEGIN
  IF to_regclass('public.quote_events') IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public'
                     AND tablename='quote_events' AND policyname='quote_events_insert_own_policy') THEN
    CREATE POLICY quote_events_insert_own_policy ON public.quote_events
      FOR INSERT TO authenticated
      WITH CHECK (EXISTS (
        SELECT 1 FROM public.quotes
        WHERE quotes.id = quote_events.quote_id
          AND quotes.user_id = auth.uid()
      ));
  END IF;

  -- Achievements: insert own only (trigger path is SECURITY DEFINER).
  IF to_regclass('public.user_achievements') IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public'
                     AND tablename='user_achievements' AND policyname='Users can insert own achievements') THEN
    CREATE POLICY "Users can insert own achievements" ON public.user_achievements
      FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
  END IF;

  -- Organizations: authenticated users may create an org they own
  -- (or with owner unset, matching current app behaviour).
  IF to_regclass('public.organizations') IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public'
                     AND tablename='organizations' AND policyname='organizations_insert_policy') THEN
    CREATE POLICY organizations_insert_policy ON public.organizations
      FOR INSERT TO authenticated
      WITH CHECK (owner_id IS NULL OR owner_id = auth.uid());
  END IF;
END;
$$;

COMMIT;

-- ============================================================================
-- VERIFICATION (run after applying; all should return the expected result)
-- ============================================================================
-- 1. No permissive USING(true)/WITH CHECK(true) policies left except
--    leads_insert_policy (insert-only) and read-only reference tables
--    (quote_templates / achievement_definitions / feature_flags):
--      SELECT tablename, policyname, cmd, roles, qual, with_check
--        FROM pg_policies WHERE schemaname = 'public'
--         AND (qual = 'true' OR with_check = 'true')
--       ORDER BY tablename, policyname;
--
-- 2. No policy treats a paid plan as admin:
--      SELECT tablename, policyname, qual FROM pg_policies
--       WHERE schemaname = 'public' AND qual ILIKE '%plan%';
--    Expected: 0 rows.
--
-- 3. Locked RPCs are not executable by anon/authenticated/PUBLIC:
--      SELECT p.proname,
--             has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec,
--             has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_exec,
--             has_function_privilege('service_role', p.oid, 'EXECUTE') AS svc_exec,
--             p.proconfig
--        FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
--       WHERE n.nspname = 'public' AND p.prosecdef
--       ORDER BY p.proname;
--    Expected: anon_exec/auth_exec = false for process_razorpay_payment,
--    accept_quote, increment_*; svc_exec = true; proconfig contains
--    search_path=public. (is_admin intentionally allows authenticated.)
--    Also eyeball this list for SECURITY DEFINER functions that exist in
--    prod but not in migrations — lock those down the same way.
--
-- 4. Profiles guard trigger present:
--      SELECT tgname FROM pg_trigger
--       WHERE tgrelid = 'public.profiles'::regclass AND NOT tgisinternal;
--    Expected: guard_profile_privileged_columns.
--
-- 5. Functional check as a normal user (browser console / PostgREST with a
--    test user's JWT): UPDATE profiles SET plan='enterprise' must fail
--    with 42501; updating business_name must still succeed. Calling
--    /rest/v1/rpc/process_razorpay_payment with anon key must return 403.
--
-- 6. Tables with RLS disabled (should be none with user data):
--      SELECT tablename FROM pg_tables
--       WHERE schemaname = 'public' AND rowsecurity = false;
-- ============================================================================
