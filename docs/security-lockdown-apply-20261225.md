# Security lockdown — apply instructions (2026-12-25)

Fixes audit **C1** (profiles privilege escalation), **C2** (open
SECURITY DEFINER RPCs) and the High RLS items (old permissive policies
OR'd with strict ones, leads anon-readable, forgeable signatures,
plan = admin). Companion code changes: public-quote field allowlist +
`noindex`, plan gates (AI follow-up, voice, CRM, team seats), CRM sync
scoped to the operator account, email-endpoint rate limits.

**Nothing here is applied automatically.** The migration is
`supabase/migrations/20261225_security_lockdown.sql`.

## Exact order

1. **Deploy the code first** (this workstream's changes). In particular
   `generateQuoteNumber` now calls `increment_quote_counter` with the
   service-role client; if the migration runs before that deploy, quote
   creation breaks. The other code changes are safe before or after.
2. **Confirm server-side plan activation works** (Razorpay webhook /
   service-role sets `profiles.plan`). The migration deliberately breaks
   the old client-trusted upgrade (browser `profiles.update({plan})` +
   `subscriptions.insert` in billing-settings). If server-side activation
   is not live yet, paid upgrades will fail closed — do not apply until
   it is, or accept that upgrades pause.
3. **Set the operator's admin role** in the Supabase SQL editor (admin
   pages/policies no longer treat `plan='pro'/'enterprise'` as admin):

   ```sql
   UPDATE public.profiles SET role = 'admin'
    WHERE user_id = '<operator auth user uuid>';
   ```

   Also check for anyone who already self-escalated before the fix:

   ```sql
   SELECT user_id, plan, role, subscription_status, plan_expiry
     FROM public.profiles
    WHERE role = 'admin' OR plan IN ('pro', 'enterprise', 'growth');
   ```

   Cross-check against real payments/subscriptions; downgrade rows with
   no matching payment before/after applying.
4. **(Optional) CRM:** set `CRM_SYNC_OWNER_USER_ID` in Vercel env to the
   operator's auth user uuid if the operator's own quotes should keep
   syncing to the operator HubSpot/Pipedrive. Leave unset to disable CRM
   sync entirely. Tenant quotes never sync to the operator CRM anymore.
5. **Run the migration:** Supabase dashboard → SQL Editor → paste the
   whole `20261225_security_lockdown.sql` → Run. It runs in one
   transaction and is idempotent-ish (safe to re-run). Watch the NOTICE
   output listing each locked-down function — if a function you expect
   (`process_razorpay_payment`, `accept_quote`, …) is missing, it does
   not exist under that name in prod; investigate before proceeding.
6. **Run the verification queries** at the bottom of the migration file
   (also summarised below).
7. **Smoke test:** signup → create quote (counter RPC) → send quote →
   open `/q/<token>` (view `X-Robots-Tag: noindex`, page source has no
   `internal_notes`/client phone) → accept/sign → Razorpay webhook marks
   paid → free user gets 403 on AI follow-up/voice/CRM/team invite.

## Verification queries

```sql
-- 1. Leftover USING(true)/WITH CHECK(true) policies.
--    Expected: only leads_insert_policy (insert-only) and read-only
--    reference tables (quote_templates, achievement_definitions,
--    feature_flags). Anything else needs review.
SELECT tablename, policyname, cmd, roles, qual, with_check
  FROM pg_policies WHERE schemaname = 'public'
   AND (qual = 'true' OR with_check = 'true')
 ORDER BY tablename, policyname;

-- 2. No policy treats a paid plan as admin. Expected: 0 rows.
SELECT tablename, policyname, qual FROM pg_policies
 WHERE schemaname = 'public' AND qual ILIKE '%plan%';

-- 3. SECURITY DEFINER functions: anon/authenticated must NOT execute the
--    locked RPCs; service_role must. Also eyeball for definer functions
--    that exist in prod but not in migrations — lock those down too:
--    REVOKE EXECUTE ON FUNCTION public.<fn>(<args>) FROM PUBLIC, anon, authenticated;
--    GRANT EXECUTE ON FUNCTION public.<fn>(<args>) TO service_role;
--    ALTER FUNCTION public.<fn>(<args>) SET search_path = public;
SELECT p.proname,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_exec,
       has_function_privilege('service_role', p.oid, 'EXECUTE') AS svc_exec,
       p.proconfig
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public' AND p.prosecdef
 ORDER BY p.proname;
--    (is_admin intentionally allows authenticated; it only answers
--    "is the caller an admin".)

-- 4. Profiles guard trigger present.
SELECT tgname FROM pg_trigger
 WHERE tgrelid = 'public.profiles'::regclass AND NOT tgisinternal;

-- 5. Tables with RLS disabled. Expected: none holding user data.
SELECT tablename FROM pg_tables
 WHERE schemaname = 'public' AND rowsecurity = false;

-- 6. Any INSERT/UPDATE policies left on financial tables for
--    anon/authenticated (expected: none on subscriptions/payments;
--    invoices select-only for owners).
SELECT tablename, policyname, cmd, roles FROM pg_policies
 WHERE schemaname = 'public'
   AND tablename IN ('subscriptions', 'payments', 'invoices', 'profiles')
 ORDER BY tablename, cmd;
```

Functional check with a normal test user's JWT (PostgREST/browser):
`UPDATE profiles SET plan='enterprise'` must fail (42501), updating
`business_name` must succeed, and `POST /rest/v1/rpc/process_razorpay_payment`
with the anon key must return 403.

## Rollback notes

There is no down-migration; rolling back re-opens C1/C2, so prefer
fixing forward. If a flow breaks and you must temporarily revert a piece:

- **Profiles guard:** `DROP TRIGGER guard_profile_privileged_columns ON public.profiles;`
  (re-opens self-upgrade/admin escalation immediately).
- **RPC revoke:** `GRANT EXECUTE ON FUNCTION public.<fn>(<args>) TO authenticated;`
  per function (re-opens C2 for that function).
- **A dropped policy:** recreate it from the original migration file
  named in the lockdown migration comments.
- **CRM scope:** unset/re-set `CRM_SYNC_OWNER_USER_ID`; there is
  deliberately no "sync everyone" switch.
- **Plan gates / rate limits:** code-only; revert the route changes.

## Known residual risks (not fixed here)

- `deal_room_messages` buyer-insert policy still allows inserting as
  "buyer" for any quote id (buyer chat workstream owns this).
- Counters on `profiles` (`quote_counter` etc.) are not trigger-guarded
  (see migration comment); a user can reset their own counter.
- Email/plan rate limits are in-memory per serverless instance (plus the
  middleware IP limit) — a speed bump, not a hard quota.
- Voice gate uses "paid plan" because there is no voice limit key in
  `plan-limits.ts`; add one if voice becomes its own tier feature.
- Team seats count owner + invited/joined members; accounts already over
  their seat limit keep existing members but cannot invite more.
