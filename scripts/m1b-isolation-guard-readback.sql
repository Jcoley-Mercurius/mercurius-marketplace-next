-- TRACE-162 (Phase 7 M1-B isolation guard): read-only release readback for migration 20261217001000
-- (record governance/PHASE-7-AUDIT-COMPLETENESS-M1B.md §12.7). It reads migration history (version and
-- name in supabase_migrations.schema_migrations), catalog definitions (as md5 only), grants and
-- transaction-isolation settings only: never an application table row, an account id, an email, or a
-- whole role or database setting array (those can hold secrets; only default_transaction_isolation
-- entries are extracted). One statement, one result: (step, check, observed, expected). Every row
-- should have observed = expected.
-- Isolation, kept apart (record §12.7, "Four things V-3 keeps apart"):
--   H3a server default; H3b database/role overrides; H3c function configuration.
--   NOT READ HERE: the effective isolation of a PostgREST request. This connection does not go through
--   PostgREST, so "none" in H3b/H3c means "no override found", not "PostgREST requests run in READ
--   COMMITTED". Observing that needs a request through PostgREST (record §12.7 V-3b, not authorized).
-- Usage: npx supabase db query --linked -f scripts/m1b-isolation-guard-readback.sql
--    or: psql "$DB_URL" -At -f scripts/m1b-isolation-guard-readback.sql
-- If H1 shows 20261217001000 absent, H2 reads M1-B's c6670054… with no guard; do not push without the
-- owner's instruction (DEC-2026-037) and a dry run listing only 20261217001000.
with
fn as (
  select p.oid, pg_get_functiondef(p.oid) as def, p.proacl, p.proconfig from pg_proc p
  where p.oid = 'public.admin_decide_dispute(uuid,uuid,dispute_status,integer,dispute_status,text)'::regprocedure
),
guard as (select $g$  -- M1-B isolation guard (20261217001000): S1/S3 are fresh only when each statement takes a new snapshot after L1-L4.
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'Deciding a dispute requires READ COMMITTED isolation' using errcode = '55000';
  end if;
$g$::text as g),
iso_role_db as (
  -- Every role- or database-level default_transaction_isolation, for any role and any database.
  -- PostgreSQL applies the login role's (authenticator's) and the database's at connection; PostgREST
  -- applies the impersonated role's (authenticated's) per transaction.
  select coalesce(r.rolname, '*') || '@' || coalesce(d.datname, '*') || '=' || split_part(c.cfg, '=', 2) as e
  from pg_db_role_setting s
  left join pg_roles r on r.oid = s.setrole
  left join pg_database d on d.oid = s.setdatabase
  cross join lateral unnest(s.setconfig) c(cfg)
  where c.cfg like 'default\_transaction\_isolation=%'
),
iso_fn as (
  -- Function-level settings PostgREST hoists into the transaction (any schema, so nothing is missed).
  select p.oid::regprocedure::text || '=' || split_part(c.cfg, '=', 2) as e
  from pg_proc p cross join lateral unnest(p.proconfig) c(cfg)
  where c.cfg like 'default\_transaction\_isolation=%'
)
select 'H1' as step, 'migration 20261216001000 (M1-B) recorded' as check,
  (select count(*)::text from supabase_migrations.schema_migrations where version = '20261216001000') as observed, '1' as expected
union all select 'H1', 'migration 20261217001000 (isolation guard) recorded',
  (select count(*)::text from supabase_migrations.schema_migrations where version = '20261217001000'), '1'
union all select 'H1', 'migration 20261217001000 name',
  coalesce((select name from supabase_migrations.schema_migrations where version = '20261217001000'), 'absent'),
  'phase7_m1b_dispute_decision_isolation_guard'
union all select 'H1', 'latest migration', (select max(version) from supabase_migrations.schema_migrations), '20261217001000'
union all select 'H1', 'migrations recorded', (select count(*)::text from supabase_migrations.schema_migrations), '253'
union all select 'H2', 'admin_decide_dispute md5 | grants',
  (select md5(def) || '|' || proacl::text from fn),
  '1c34dbd5d68f92c5b7a9696240dbb31c|{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}'
union all select 'H2', 'guard lines present (count)',
  (select ((length(def) - length(replace(def, g, ''))) / length(g))::text from fn, guard), '1'
union all select 'H2', 'definition without the guard lines (M1-B text) md5',
  (select md5(replace(def, g, '')) from fn, guard), 'c667005495e34c4f3069b7f6c6825a82'
union all select 'H2', 'admin_decide_dispute function-level settings',
  coalesce((select array_to_string(proconfig, ',') from fn), 'none'), 'search_path=""'
union all select 'H3a', 'server default: default_transaction_isolation (boot | reset for this CLI session | source)',
  (select boot_val || '|' || reset_val || '|' || source from pg_settings where name = 'default_transaction_isolation'),
  'read committed|read committed|default'
union all select 'H3b', 'database/role overrides: default_transaction_isolation entries (any role, any database)',
  coalesce((select string_agg(e, ',' order by e) from iso_role_db), 'none'), 'none'
union all select 'H3c', 'function configuration: default_transaction_isolation entries (any schema)',
  coalesce((select string_agg(e, ',' order by e) from iso_fn), 'none'), 'none'
union all select 'H3', 'roles: authenticator can log in and is a member of authenticated',
  (select (select rolcanlogin from pg_roles where rolname = 'authenticator')::text || '|'
    || pg_has_role('authenticator', 'authenticated', 'MEMBER')::text), 'true|true'
union all select 'H4', 'copied blocker private.dispute_lifecycle_blocker',
  md5(pg_get_functiondef('private.dispute_lifecycle_blocker(uuid)'::regprocedure)), 'c1d9e85184a991ed86519a7b763a844b'
union all select 'H4', 'public.money_payable',
  md5(pg_get_functiondef('public.money_payable(uuid)'::regprocedure)), '93afc272a3e52fc285a0410f9a041fa0'
union all select 'H4', 'public.admin_resolve_dispute',
  md5(pg_get_functiondef('public.admin_resolve_dispute(uuid,public.dispute_status,text)'::regprocedure)), 'c5572fbd1c5ffae7bb79cfbd23b36011'
union all select 'H4', 'private.dispute_record_decision',
  md5(pg_get_functiondef('private.dispute_record_decision()'::regprocedure)), '57fc2f7146dd3434090878add8ee90f3'
union all select 'H4', 'traced money writers and lock helpers (14)',
  (select count(*)::text || '|' || md5(string_agg(pg_get_functiondef(p.oid), E'\n' order by n.nspname, p.proname, pg_get_function_identity_arguments(p.oid)))
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where (n.nspname, p.proname) in (
    ('public','money_place_hold'), ('public','money_resolve_hold'), ('public','money_authorize_refund'), ('public','money_release_refund'),
    ('public','money_release_late_refund'), ('public','money_operator_execute_review'), ('public','money_publish_snapshot'), ('public','money_prepare_ach'),
    ('public','money_authorize_cancellation_refund'), ('public','money_operator_place_hold'), ('public','money_operator_release_hold'),
    ('public','money_process_event'), ('private','money_lock_lifecycle'), ('private','money_lock_dispute_write'))),
  '14|490aa31fad597db3a6ccdd0d6e37b55e'
union all select 'H4', 'matcher definition pin (11)',
  (select count(*)::text || '|' || md5(string_agg(pg_get_functiondef(p.oid), E'\n' order by p.proname, pg_get_function_identity_arguments(p.oid)))
  from pg_proc p where p.pronamespace = 'private'::regnamespace and p.proname in ('offer_next_for_request_internal', 'create_job_offer_internal',
    'find_eligible_packages_core', 'find_eligible_packages_with_answers', 'find_eligible_packages_without_onboarding', 'vendor_matching_eligible',
    'one_time_offer_basis', 'fallback_permitted', 'replacement_search_closed', 'matching_version', 'ranking_version')),
  '11|4d495843117f4e713bd914acb55d589c'
-- Copied from scripts/promotion-money-fingerprint.sql (as SQL 145 G3).
union all select 'H4', 'promotion-money fingerprint (61)',
  (select count(*)::text || '|' || md5(string_agg(pg_get_functiondef(p.oid), E'\n' order by n.nspname, p.proname, pg_get_function_identity_arguments(p.oid)))
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where (n.nspname, p.proname) in (
  ('private','promotion_economics'), ('private','promotion_discount'), ('private','promotion_usage'), ('private','promotion_evaluate'),
  ('private','promotion_request_context'), ('private','promotion_reserve'), ('private','promotion_finalize'), ('private','promotion_commit'),
  ('private','promotion_restore_after_refund'), ('private','promotion_release_on_cancel'), ('private','promotion_release_unpaid'),
  ('private','run_promotion_release_sweep'), ('private','promotion_has_completed_service'), ('private','promotion_redemption_problem'),
  ('private','promotion_request_locked'), ('private','money_gate'), ('private','money_split'), ('private','money_provider_proceeds'),
  ('private','money_source'), ('private','money_publish_snapshot'), ('private','money_payable'), ('private','money_payout_proceeds'),
  ('private','money_ach_payable'), ('private','money_ach_exceeds_proceeds'), ('private','money_prepare_ach'), ('private','money_refund_reversal'),
  ('private','money_obligation_reconciliation'), ('private','price_selection'), ('private','package_content'), ('private','package_revision_hash'),
  ('private','find_eligible_packages_core'),
  ('public','money_publish_snapshot'), ('public','money_check_journal'), ('public','money_process_payment_event'),
  ('public','money_resolve_chargeback_loss'), ('public','admin_restore_promotion'), ('public','submit_service_requests'),
  ('public','homeowner_choose_request_promotion'), ('public','create_service_occurrence'),
  ('public','admin_create_recurring_visit'),
  ('private','create_recurring_visit_core'), ('public','admin_create_cadence_visit'),
  ('private','recurring_visit_terms'), ('private','recurring_visit_source_check'), ('private','recurring_visit_payment_problem'),
  ('public','vendor_accept_job'), ('private','recurring_visit_offer_problem'), ('private','bound_offering_problem'),
  ('private','one_time_bound_problem'),
  ('private','create_job_offer_internal'), ('private','offer_terms_build'), ('private','one_time_offer_basis'),
  ('private','offer_terms_consent_hash'), ('private','offer_terms_problem'), ('private','offer_terms_current'),
  ('public','homeowner_respond_offer_terms'), ('public','homeowner_respond_replacement'),
  ('private','offer_terms_required_work'),
  ('private','money_standard_commission_bps'), ('private','money_promotional_commission_bps'),
  ('private','money_commission_effective_at'))),
  '61|eb3f9702d45f9f22e61f6a7da17349c4';
