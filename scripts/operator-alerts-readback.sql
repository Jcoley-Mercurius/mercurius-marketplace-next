-- TRACE-162 (Phase 7 O2): read-only readback for migration 20261207001000, run before and after an
-- independently owner-authorized push, and after each later owner-authorized rollout step (record
-- governance/PHASE-7-OPERATOR-ALERTS-O2.md §5). It reads catalog shapes, definition hashes and row
-- counts only: never a row's content, an account id or an email. One statement, one result:
-- (step, check, observed). Compare each `observed` with the record's §5 expected values.
-- Usage: npx supabase db query --linked -f scripts/operator-alerts-readback.sql
--    or: psql "$DB_URL" -At -f scripts/operator-alerts-readback.sql
-- Before the push the O2 objects read as absent; every value that does not depend on O2 must equal
-- its value after the push.
with
o2 as (select to_regclass('private.operations_alerts') is not null as present),
cnt as (
  select (xpath('/row/v/text()', query_to_xml(
    'select (select count(*) from private.operations_alerts) || ''/'' || (select count(*) from private.operations_alert_acknowledgements)'
    || ' || ''/'' || (select count(*) from private.operations_alert_recipient) || ''/'' || (select count(*) from private.operations_alert_recipient_history) as v',
    false, true, '')))[1]::text as rows_ar_ack_rec_hist,
  (xpath('/row/v/text()', query_to_xml(
    'select coalesce(retention::text, ''null'') || '' | '' || coalesce(decision_ref, ''null'') as v from private.operations_alert_retention', false, true, '')))[1]::text as retention,
  (xpath('/row/v/text()', query_to_xml(
    'select (select count(*) from private.operations_alerts where rule_id = ''TEST'') || ''/'' || (select count(*) from private.operations_alerts where rule_id <> ''TEST'')'
    || ' || ''/'' || (select count(*) from private.operations_alert_acknowledgements) as v', false, true, '')))[1]::text as alerts_test_other_ack,
  (xpath('/row/v/text()', query_to_xml(
    'select (select count(*) from private.operations_alert_recipient r join public.user_roles u on u.user_id = r.user_id and u.role = ''admin'')'
    || ' || ''/'' || (select count(*) from private.operations_alert_recipient_history) as v', false, true, '')))[1]::text as recipient_admin_hist
  from o2 where o2.present
),
o2fn as (
  select p.oid, n.nspname, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where (n.nspname = 'private' and p.proname like 'operations\_alert%')
     or (n.nspname = 'public' and p.proname in ('admin_operations_alert_status','admin_operations_alerts','admin_acknowledge_operations_alert','admin_check_webhook_alerts'))
)
select 'R1' as step, 'migration 20261207001000 recorded' as check,
  (select count(*)::text from supabase_migrations.schema_migrations where version = '20261207001000') as observed
union all select 'R1', 'latest migration', (select max(version) from supabase_migrations.schema_migrations)
union all select 'R2', 'O2 tables: RLS on, no policy, no client privilege',
  coalesce((select string_agg(c.relname, ',' order by c.relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'private' and c.relname like 'operations\_alert%' and c.relkind = 'r' and c.relrowsecurity
      and not exists(select 1 from pg_policy p where p.polrelid = c.oid)
      and not has_table_privilege('authenticated', c.oid, 'select,insert,update,delete') and not has_table_privilege('anon', c.oid, 'select,insert,update,delete')
      and not has_table_privilege('service_role', c.oid, 'select,insert,update,delete')), 'absent')
union all select 'R2', 'O2 functions: name, security definer, client execute',
  coalesce((select string_agg(f.nspname || '.' || f.proname || ':' || p.prosecdef::text || ':'
      || has_function_privilege('authenticated', p.oid, 'execute')::text || ':' || has_function_privilege('anon', p.oid, 'execute')::text || ':'
      || has_function_privilege('service_role', p.oid, 'execute')::text, ',' order by f.nspname, f.proname)
    from o2fn f join pg_proc p on p.oid = f.oid), 'absent')
union all select 'R2', 'O2 function definitions (one md5 over all twelve)',
  coalesce((select count(*)::text || '|' || md5(string_agg(pg_get_functiondef(f.oid), E'\n' order by f.nspname, f.proname)) from o2fn f having count(*) > 0), 'absent')
union all select 'R2', 'O2 triggers',
  coalesce((select string_agg(t.tgrelid::regclass::text || ' ' || t.tgname, ',' order by t.tgrelid::regclass::text, t.tgname) from pg_trigger t
    where not t.tgisinternal and t.tgfoid in (select oid from o2fn)), 'absent')
union all select 'R3', 'rows: alerts/acknowledgements/recipient/history',
  coalesce((select rows_ar_ack_rec_hist from cnt), 'absent')
union all select 'R3', 'retention | decision_ref', coalesce((select retention from cnt), 'absent')
union all select 'R3', 'T-5/T-8 observations stored (no backfill: they get no alert)',
  (select count(*)::text from private.operations_sla_observations where rule_id in ('T-5','T-8'))
union all select 'R4', 'recipient rows holding admin / history rows', coalesce((select recipient_admin_hist from cnt), 'absent')
union all select 'R5', 'alerts TEST/other, acknowledgements', coalesce((select alerts_test_other_ack from cnt), 'absent')
union all select 'Z', 'promotion-money fingerprint',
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
  ('private','money_commission_effective_at')))
union all select 'Z', 'webhook, money, queue, summary, detector, purge, batch and has_role definitions',
  (select string_agg(p.oid::regprocedure::text || '=' || md5(pg_get_functiondef(p.oid)), ',' order by p.oid::regprocedure::text)
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where (n.nspname, p.proname) in (('public','admin_detect_sla_breaches'),('public','money_process_event'),('public','money_process_payment_event'),
    ('public','money_replay_event'),('public','money_exclude_event'),('public','money_receive_event'),('public','money_finance_reconciliation'),
    ('public','admin_operations_summary'),('public','admin_quote_queue'),('public','admin_fulfillment_queue'),('public','admin_support_queue'),
    ('public','admin_offer_terms_queue'),('public','run_lifecycle_batch'),('public','admin_purge_sla_records'),('public','admin_sla_observations'),
    ('public','has_role')))
union all select 'Z', 'triggers on 7.5F tables other than the 7.5F guard',
  coalesce((select string_agg(t.tgrelid::regclass::text || ' ' || t.tgname, ',' order by t.tgname) from pg_trigger t join pg_class c on c.oid = t.tgrelid
    where not t.tgisinternal and c.relnamespace = 'private'::regnamespace and c.relname like 'operations\_sla\_%'
      and t.tgfoid <> 'private.operations_sla_guard()'::regprocedure), 'none')
union all select 'Z', 'money tables: triggers | policies | ACLs (md5; must equal its pre-push value)',
  md5(coalesce((select string_agg(tgrelid::regclass || ' ' || tgname || ' ' || pg_get_triggerdef(t.oid), E'\n' order by tgrelid::regclass::text, tgname) from pg_trigger t join pg_class c on c.oid = t.tgrelid
    where not t.tgisinternal and c.relnamespace = 'public'::regnamespace and c.relname like 'money\_%'), '') || '|' ||
  coalesce((select string_agg(polrelid::regclass || ' ' || polname, E'\n' order by polrelid::regclass::text, polname) from pg_policy p join pg_class c on c.oid = p.polrelid
    where c.relnamespace = 'public'::regnamespace and c.relname like 'money\_%'), '') || '|' ||
  coalesce((select string_agg(relname || ' ' || coalesce(relacl::text, ''), E'\n' order by relname) from pg_class
    where relnamespace = 'public'::regnamespace and relname like 'money\_%' and relkind = 'r'), ''))
union all select 'Z', 'user_roles columns (M13 precondition)',
  (select string_agg(a.attname, ',' order by a.attnum) from pg_attribute a where a.attrelid = 'public.user_roles'::regclass and a.attnum > 0 and not a.attisdropped);
