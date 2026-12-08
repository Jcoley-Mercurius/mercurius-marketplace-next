-- Phase 7 closeout item 2 / TRACE-162 (DEC-2026-077, card line K-2; governance/PHASE-7-VENDOR-PRICING-NOTICES-K2.md).
-- admin_publish_package_draft and admin_suspend_package stop copying the operator's free-text reason into the
-- vendor's new notice (migration 20261213001000). The stored body keeps the package name and points to the
-- reason's access-checked home: the vendor's price-change history (vendor_my_package_price_corrections,
-- rendered as "Price changes by Mercurius" on /vendor/packages, the notice's link). Existing rows are unchanged.
-- Recipients, refusals and replays, permissions, pricing state, history and email behaviour are pinned as before.
-- SQL 080, 091 and 099 pin the same body in their own flows. Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Users: 1 operator X; 2 vendor V (provider 1); 3 vendor W (provider 2, isolation peer); 4 homeowner H.
-- Provider 3 has no account.
insert into auth.users(id,email,email_confirmed_at) select ('c2c10000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
  'k2-'||n||'@example.invalid', now() from unnest(array[1,2,3,4]) n;
delete from public.user_roles where user_id in (select ('c2c10000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid from unnest(array[1,2,3]) n);
insert into public.user_roles(user_id,role) values
 ('c2c10000-0000-4000-8000-000000000001','admin'),
 ('c2c10000-0000-4000-8000-000000000002','vendor'),
 ('c2c10000-0000-4000-8000-000000000003','vendor');
insert into public.contractors(id,name,is_active,marketing_enabled,user_id) values
 ('c2c20000-0000-4000-8000-000000000001','Synthetic K2 vendor V',true,true,'c2c10000-0000-4000-8000-000000000002'),
 ('c2c20000-0000-4000-8000-000000000002','Synthetic K2 vendor W',true,true,'c2c10000-0000-4000-8000-000000000003'),
 ('c2c20000-0000-4000-8000-000000000003','Synthetic K2 unlinked vendor',true,true,null);
insert into public.service_categories(id,name) values ('synthetic-k2-cat','Synthetic K2 category');
insert into public.services_catalog(id,name,category_id,one_time_price,monthly_price,default_frequency,available_frequencies,is_active) values
 ('synthetic-k2-svc','Synthetic K2 service','synthetic-k2-cat',100,60,'monthly','{one-time,monthly}',true);

-- A vendor row written before this migration, in the old shape. It must not change.
insert into public.notifications(id,user_id,type,severity,title,body,link,related_contractor_id,created_at) values
 ('c2c50000-0000-4000-8000-000000000001','c2c10000-0000-4000-8000-000000000002','pricing','warning',
  'Mercurius paused one of your prices','Synthetic legacy plan: Synthetic legacy reason','/vendor/packages',
  'c2c20000-0000-4000-8000-000000000001','2026-12-01T12:00:00+00');
create temp table legacy as select * from public.notifications where id = 'c2c50000-0000-4000-8000-000000000001';

-- Helpers -----------------------------------------------------------------------------------------------
create function pg_temp.u(n integer) returns uuid language sql immutable as $$ select ('c2c10000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.c(n integer) returns uuid language sql immutable as $$ select ('c2c20000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.call(who integer, statement text) returns text language plpgsql as $$
declare result text;
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', pg_temp.u(who))::text, true);
  perform set_config('role', 'authenticated', true);
  execute statement into result;
  perform set_config('role', 'postgres', true);
  return result;
exception when others then
  perform set_config('role', 'postgres', true);
  raise;
end $$;
-- The SQLSTATE a call raises, or 'ok'. A refused call changes nothing (its subtransaction is rolled back).
create function pg_temp.refused(who integer, statement text) returns text language plpgsql as $$
begin
  perform pg_temp.call(who, statement);
  return 'ok';
exception when others then
  return sqlstate;
end $$;
create function pg_temp.anon(statement text) returns text language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('role', 'anon', true);
  execute statement;
  perform set_config('role', 'postgres', true);
  return 'ok';
exception when others then
  perform set_config('role', 'postgres', true);
  return sqlstate;
end $$;
create function pg_temp.dstamp(p_draft uuid) returns timestamptz language sql stable as $$
  select updated_at from private.operator_package_drafts where id = p_draft $$;
create function pg_temp.drev(p_draft uuid) returns text language sql stable as $$
  select content_hash from private.operator_package_drafts where id = p_draft $$;
create function pg_temp.pstamp(p_package uuid) returns timestamptz language sql stable as $$
  select updated_at from public.vendor_packages where id = p_package $$;
create function pg_temp.save(p_provider integer, p_name text) returns uuid language sql as $$
  select (pg_temp.call(1, format($q$select public.admin_save_package_draft(null, null, %L, 'synthetic-k2-svc', %L, 'Synthetic scope',
    jsonb_build_array(jsonb_build_object('frequency','monthly','price',60)))->>'id'$q$, pg_temp.c(p_provider), p_name)))::uuid $$;
create function pg_temp.publish(p_draft uuid, p_reason text) returns jsonb language sql as $$
  select pg_temp.call(1, format('select public.admin_publish_package_draft(%L, %L, %L)', p_draft, pg_temp.dstamp(p_draft), p_reason))::jsonb $$;
create function pg_temp.suspend(p_package uuid, p_reason text) returns jsonb language sql as $$
  select pg_temp.call(1, format('select public.admin_suspend_package(%L, %L, %L)', p_package, pg_temp.pstamp(p_package), p_reason))::jsonb $$;
create function pg_temp.emails() returns integer language sql stable as $$
  select count(*)::int from private.package_draft_email_notices $$;
-- Rows written since the last mark().
create temp table seen(id uuid primary key);
create function pg_temp.mark() returns void language sql as $$
  delete from seen; insert into seen select id from public.notifications $$;
create function pg_temp.fresh() returns text[] language sql stable as $$
  select coalesce(array_agg(concat_ws('|', n.user_id, n.type, n.severity, n.title, n.body, n.link, n.related_contractor_id,
    coalesce(n.related_request_id::text, '-')) order by n.created_at, n.id), '{}')
  from public.notifications n where not exists (select 1 from seen s where s.id = n.id) $$;
create function pg_temp.reasons(p_package uuid) returns text[] language sql stable as $$
  select coalesce(array_agg(reason order by id), '{}') from private.vendor_package_price_corrections where package_id = p_package $$;
create temp table ids(name text primary key, id uuid);
create temp table results(name text primary key, r jsonb);
create temp table counts(name text primary key, n integer);

-- Fixed text the migration stores after the package name.
create function pg_temp.fixed(p_name text) returns text language sql immutable as $$
  select p_name || ': the reason is under Price changes by Mercurius in Pricing & Packages.' $$;

insert into ids values
  ('plain', pg_temp.save(1, 'Synthetic K2 plain plan')),
  ('approved', pg_temp.save(1, 'Synthetic K2 approved plan')),
  ('unlinked', pg_temp.save(3, 'Synthetic K2 unlinked plan')),
  ('peer', pg_temp.save(2, 'Synthetic K2 peer plan'));

-- A. Publish without the vendor's approval ------------------------------------------------------------------
select is(pg_temp.refused(1, format('select public.admin_publish_package_draft(%L, %L, %L)',
  (select id from ids where name='plain'), '2000-01-01', 'K2 stale reason')), '40001', 'A: a stale read is still refused');
select is(pg_temp.refused(1, format('select public.admin_publish_package_draft(%L, %L, %L)',
  (select id from ids where name='plain'), pg_temp.dstamp((select id from ids where name='plain')), '  ')), 'P0001',
  'A: a reason is still required');
insert into counts values ('emails0', pg_temp.emails());
select pg_temp.mark();
insert into results values ('plain', pg_temp.publish((select id from ids where name='plain'), 'K2 publish reason alpha'));
select is((select array_agg(k order by k) from jsonb_object_keys((select r from results where name='plain')) k),
  array['needs_review','package_id','replaced_package_id','revision_number','vendor_approved','vendor_notified'],
  'A: the result keeps its shape');
select is((select r->>'vendor_notified' || '/' || (r->>'vendor_approved') || '/' || (r->>'needs_review') || '/' || (r->>'revision_number')
  from results where name='plain'), 'true/false/false/1', 'A: notified, not vendor-approved, no review flag, first revision');
select is(pg_temp.fresh(), array[concat_ws('|', pg_temp.u(2), 'pricing', 'info', 'Mercurius published a price for you',
  pg_temp.fixed('Synthetic K2 plain plan'), '/vendor/packages', pg_temp.c(1), '-')],
  'A: one row, to the bound vendor only, with fixed text after the package name');
select is(pg_temp.reasons((select (r->>'package_id')::uuid from results where name='plain')), array['K2 publish reason alpha'],
  'A: the price history keeps the reason');
select is((select publish_reason || '/' || status from private.operator_package_drafts where id = (select id from ids where name='plain')),
  'K2 publish reason alpha/published', 'A: the draft keeps the publish reason');
select is((select note from private.package_draft_events where draft_id = (select id from ids where name='plain') and kind = 'published'),
  'K2 publish reason alpha', 'A: the draft event keeps the reason');
select is((select is_active::text || '/' || needs_review::text from public.vendor_packages
  where id = (select (r->>'package_id')::uuid from results where name='plain')), 'true/false', 'A: the package is live as before');
-- Replay: a second publish of the same draft is refused and writes nothing.
select pg_temp.mark();
select is(pg_temp.refused(1, format('select public.admin_publish_package_draft(%L, %L, %L)',
  (select id from ids where name='plain'), pg_temp.dstamp((select id from ids where name='plain')), 'K2 publish reason alpha')),
  'P0001', 'A: a repeated publish is refused (already published)');
select is(pg_temp.fresh(), '{}'::text[], 'A: the refused repeat writes no notice');
select is((select count(*)::int from public.vendor_packages where contractor_id = pg_temp.c(1) and name = 'Synthetic K2 plain plan'), 1,
  'A: and no second package');

-- B. Publish with the vendor's approval ---------------------------------------------------------------------
select is(pg_temp.refused(1, format('select public.admin_send_package_draft(%L, %L)',
  (select id from ids where name='approved'), pg_temp.drev((select id from ids where name='approved')))), 'ok', 'B: the draft is sent');
select is(pg_temp.refused(2, format('select public.vendor_approve_package_draft(%L, %L)',
  (select id from ids where name='approved'), pg_temp.drev((select id from ids where name='approved')))), 'ok', 'B: the vendor approves it');
update counts set n = pg_temp.emails() where name = 'emails0';
select pg_temp.mark();
insert into results values ('approved', pg_temp.publish((select id from ids where name='approved'), 'K2 approved reason gamma'));
select is((select (r->>'vendor_approved')::boolean from results where name='approved'), true, 'B: the result says vendor-approved');
select is(pg_temp.fresh(), array[concat_ws('|', pg_temp.u(2), 'pricing', 'info', 'Your approved price is live',
  pg_temp.fixed('Synthetic K2 approved plan'), '/vendor/packages', pg_temp.c(1), '-')], 'B: the approved title, fixed text');
select is(pg_temp.emails(), (select n from counts where name='emails0'), 'B: publishing claims no email');

-- C. A provider with no account -----------------------------------------------------------------------------
select pg_temp.mark();
insert into results values ('unlinked', pg_temp.publish((select id from ids where name='unlinked'), 'K2 unlinked reason delta'));
select is((select (r->>'vendor_notified')::boolean from results where name='unlinked'), false, 'C: no account, not notified');
select is(pg_temp.fresh(), '{}'::text[], 'C: and no row');
select is(pg_temp.reasons((select (r->>'package_id')::uuid from results where name='unlinked')), array['K2 unlinked reason delta'],
  'C: the history still keeps the reason');

-- The peer's own package, for isolation.
insert into results values ('peer', pg_temp.publish((select id from ids where name='peer'), 'K2 peer reason epsilon'));

-- D. Suspend ------------------------------------------------------------------------------------------------
select is(pg_temp.refused(1, format('select public.admin_suspend_package(%L, %L, %L)',
  (select (r->>'package_id')::uuid from results where name='plain'), '2000-01-01', 'K2 stale reason')), '40001', 'D: a stale read is still refused');
select is(pg_temp.refused(1, format('select public.admin_suspend_package(%L, %L, %L)',
  (select (r->>'package_id')::uuid from results where name='plain'),
  pg_temp.pstamp((select (r->>'package_id')::uuid from results where name='plain')), ' ')), '22023', 'D: a reason is still required');
update counts set n = pg_temp.emails() where name = 'emails0';
select pg_temp.mark();
insert into results values ('pause', pg_temp.suspend((select (r->>'package_id')::uuid from results where name='plain'), 'K2 pause reason beta'));
select is((select array_agg(k order by k) from jsonb_object_keys((select r from results where name='pause')) k),
  array['package_id','updated_at','vendor_notified'], 'D: the result keeps its shape');
select is((select (r->>'vendor_notified')::boolean from results where name='pause'), true, 'D: the vendor is notified');
select is(pg_temp.fresh(), array[concat_ws('|', pg_temp.u(2), 'pricing', 'warning', 'Mercurius paused one of your prices',
  pg_temp.fixed('Synthetic K2 plain plan'), '/vendor/packages', pg_temp.c(1), '-')],
  'D: one row, to the bound vendor only, with fixed text after the package name');
select is(pg_temp.reasons((select (r->>'package_id')::uuid from results where name='plain')),
  array['K2 publish reason alpha', 'K2 pause reason beta'], 'D: the history keeps both reasons');
select is((select changes from private.vendor_package_price_corrections where reason = 'K2 pause reason beta'),
  '[{"kind":"suspended"}]'::jsonb, 'D: recorded as a suspension');
select is((select is_active from public.vendor_packages where id = (select (r->>'package_id')::uuid from results where name='plain')),
  false, 'D: the listing is paused');
select is(pg_temp.emails(), (select n from counts where name='emails0'), 'D: suspending claims no email');
-- Replay: a second suspension is refused and writes nothing.
select pg_temp.mark();
select is(pg_temp.refused(1, format('select public.admin_suspend_package(%L, %L, %L)',
  (select (r->>'package_id')::uuid from results where name='plain'),
  pg_temp.pstamp((select (r->>'package_id')::uuid from results where name='plain')), 'K2 pause reason beta')), '55000',
  'D: a repeated suspension is refused (already paused)');
select is(pg_temp.refused(1, format('select public.admin_suspend_package(%L, %L, %L)',
  (select (r->>'package_id')::uuid from results where name='plain'), (select r->>'updated_at' from results where name='plain'),
  'K2 pause reason beta')), '40001', 'D: a repeat from the earlier read is refused as stale');
select is(pg_temp.fresh(), '{}'::text[], 'D: the refused repeats write no notice');
select is(cardinality(pg_temp.reasons((select (r->>'package_id')::uuid from results where name='plain'))), 2, 'D: and no history row');

-- E. Permissions --------------------------------------------------------------------------------------------
select pg_temp.mark();
select is(pg_temp.refused(2, format('select public.admin_suspend_package(%L, %L, %L)',
  (select (r->>'package_id')::uuid from results where name='approved'),
  pg_temp.pstamp((select (r->>'package_id')::uuid from results where name='approved')), 'K2 vendor attempt')), '42501',
  'E: a vendor cannot suspend');
select is(pg_temp.refused(4, format('select public.admin_suspend_package(%L, %L, %L)',
  (select (r->>'package_id')::uuid from results where name='approved'),
  pg_temp.pstamp((select (r->>'package_id')::uuid from results where name='approved')), 'K2 homeowner attempt')), '42501',
  'E: a homeowner cannot suspend');
insert into ids values ('late', pg_temp.save(1, 'Synthetic K2 late plan'));
select is(pg_temp.refused(2, format('select public.admin_publish_package_draft(%L, %L, %L)',
  (select id from ids where name='late'), pg_temp.dstamp((select id from ids where name='late')), 'K2 vendor attempt')), '42501',
  'E: a vendor cannot publish');
select is(pg_temp.refused(4, format('select public.admin_publish_package_draft(%L, %L, %L)',
  (select id from ids where name='late'), pg_temp.dstamp((select id from ids where name='late')), 'K2 homeowner attempt')), '42501',
  'E: a homeowner cannot publish');
select is(pg_temp.anon(format('select public.admin_publish_package_draft(%L, %L, %L)',
  (select id from ids where name='late'), pg_temp.dstamp((select id from ids where name='late')), 'K2 anon attempt')), '42501',
  'E: anon cannot call publish');
select is(pg_temp.fresh(), '{}'::text[], 'E: refused calls write no notice');

-- F. Where the vendor reads each reason, and who else can ---------------------------------------------------
select is(pg_temp.call(2, $q$select array_agg(e->>'package_name' || ' | ' || (e->>'reason') order by (e->>'id')::bigint)::text
  from jsonb_array_elements(public.vendor_my_package_price_corrections()) e$q$),
  array['Synthetic K2 plain plan | K2 publish reason alpha', 'Synthetic K2 approved plan | K2 approved reason gamma',
        'Synthetic K2 plain plan | K2 pause reason beta']::text,
  'F: the vendor reads the publish, approved-publish and pause reasons on its own price history');
select is(pg_temp.call(2, $q$select count(*)::text from jsonb_array_elements(public.vendor_my_package_price_corrections()) e
  where e ? 'actor' or e ? 'actor_email'$q$), '0', 'F: what and why, not who');
select is(pg_temp.call(3, $q$select array_agg(e->>'reason')::text from jsonb_array_elements(public.vendor_my_package_price_corrections()) e$q$),
  array['K2 peer reason epsilon']::text, 'F: another vendor reads only its own reason');
select is(pg_temp.call(4, 'select public.vendor_my_package_price_corrections()::text'), '[]', 'F: a homeowner reads nothing');
select is(pg_temp.anon('select public.vendor_my_package_price_corrections()'), '42501', 'F: anon is refused');
select is(pg_temp.call(1, format($q$select count(*)::text from jsonb_array_elements(public.admin_package_price_corrections(%L)) e
  where e->>'reason' in ('K2 publish reason alpha','K2 approved reason gamma','K2 pause reason beta')$q$, pg_temp.c(1))), '3',
  'F: the operator history still has all three');
select is(pg_temp.call(3, format($q$select count(*)::text from public.notifications where user_id = %L$q$, pg_temp.u(2))), '0',
  'F: another vendor cannot read the vendor''s notices');

-- G. Sweep and existing rows --------------------------------------------------------------------------------
-- Every synthetic reason is "K2 <word> reason ..." or "K2 <word> attempt"; package names are "Synthetic K2 <word> plan".
select is((select count(*)::int from public.notifications where body ~ 'K2 [a-z]+ (reason|attempt)' or title ~ 'K2 [a-z]+ (reason|attempt)'),
  0, 'G: no notice carries an operator''s reason');
select is((select count(*)::int from public.notifications where body ~ 'K2 [a-z]+ plan: the reason is under Price changes by Mercurius'),
  4, 'G: the four new rows name the package and point to the history');
select is((select count(*)::int from private.vendor_package_price_corrections where reason ~ '^K2 '), 5, 'G: the price history does');
select is((select row(n.*)::text from public.notifications n where n.id = 'c2c50000-0000-4000-8000-000000000001'),
  (select row(l.*)::text from legacy l), 'G: an existing reason-bearing row is unchanged');

-- Z. Restated functions, grants, money fingerprint ----------------------------------------------------------
select is((select array_agg(p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')=' || md5(pg_get_functiondef(p.oid))
    || '|' || p.proacl::text order by p.proname)
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('admin_publish_package_draft', 'admin_suspend_package')),
  array[
    'admin_publish_package_draft(p_draft uuid, p_expected_updated_at timestamp with time zone, p_reason text)=31cc3d179dd11cd3e6c07d7994070d4f|{postgres=X/postgres,authenticated=X/postgres}',
    'admin_suspend_package(p_package uuid, p_expected_updated_at timestamp with time zone, p_reason text)=a6718123b84331f60d8710ab448ffc40|{postgres=X/postgres,authenticated=X/postgres}'],
  'Z: the two restated functions match the reviewed migration, one overload each, with their grants unchanged');
-- admin_suspend_package is pinned at its Phase 7 M1-A definition (20261215001000, TRACE-162: capture lines only;
-- SQL 143 compares its output old against new).
-- Copied from scripts/promotion-money-fingerprint.sql (as SQL 140 Z): K-2 restates no money function.
select is((select count(*)::text || '|' || md5(string_agg(pg_get_functiondef(p.oid), E'\n' order by n.nspname, p.proname, pg_get_function_identity_arguments(p.oid)))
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
  '61|eb3f9702d45f9f22e61f6a7da17349c4', 'Z: the promotion-money fingerprint is unchanged (61 functions)');

select * from finish();
rollback;
