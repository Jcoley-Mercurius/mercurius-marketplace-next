-- Phase 7 C2b / TRACE-162 (DEC-2026-076 rows 7 and 9; governance/PHASE-7-HOMEOWNER-NOTICES-C2B.md).
-- New notices to a homeowner or provider stop copying free-text reasons into the stored title and body;
-- operator rows keep them (DEC-2026-068). Every reason a homeowner no longer reads in a notice is on an
-- access-checked detail reader: job_schedule (waiver_reason), job_cancellation_outcome (cancel_reason),
-- job_fulfillment (the provider's withdrawal reason) and the review history. A provider does not gain them.
-- SQL 092 and 135 pin the appointment, dispute, waiver and plan-stop rows; this file covers the rest and
-- pins the restated functions, their grants and the money fingerprint. Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Users: 1 homeowner A, 2 homeowner B (isolation peer), 3 provider P, 5 admin X, 6 admin Y.
insert into auth.users(id,email) select ('c2b10000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'c2b-'||n||'@example.invalid'
  from unnest(array[1,2,3,5,6]) n;
delete from public.user_roles where user_id in (select ('c2b10000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid from unnest(array[3,5,6]) n);
insert into public.user_roles(user_id,role) values
 ('c2b10000-0000-4000-8000-000000000003','vendor'),
 ('c2b10000-0000-4000-8000-000000000005','admin'),('c2b10000-0000-4000-8000-000000000006','admin');
insert into public.money_authorities(user_id,granted_by,reason) values
 ('c2b10000-0000-4000-8000-000000000005','c2b10000-0000-4000-8000-000000000006','Synthetic'),
 ('c2b10000-0000-4000-8000-000000000006','c2b10000-0000-4000-8000-000000000005','Synthetic');
insert into public.contractors(id,user_id,name,is_active,marketing_enabled) values
 ('c2b20000-0000-4000-8000-000000000001','c2b10000-0000-4000-8000-000000000003','Synthetic C2b provider P',true,true);

-- Helpers -----------------------------------------------------------------------------------------------
create function pg_temp.u(n integer) returns uuid language sql immutable as $$ select ('c2b10000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.c(n integer) returns uuid language sql immutable as $$ select ('c2b20000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.r(n integer) returns uuid language sql immutable as $$ select ('c2b30000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.k(n integer) returns uuid language sql immutable as $$ select ('c2b40000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.at(hours numeric) returns timestamptz language sql stable as
  $$ select date_trunc('minute', now() + make_interval(mins => (hours * 60)::int)) $$;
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
create function pg_temp.refused(who integer, statement text) returns text language plpgsql as $$
begin
  perform pg_temp.call(who, statement);
  return 'ok';
exception when others then
  return sqlstate;
end $$;
create function pg_temp.admins() returns uuid[] language sql stable as $$
  select array_agg(user_id order by user_id) from public.user_roles where role = 'admin' $$;
-- The bodies of the new rows with this title that one account received since the last mark().
create temp table seen(id uuid primary key);
create function pg_temp.mark() returns void language sql as $$
  delete from seen; insert into seen select id from public.notifications $$;
create function pg_temp.bodies(who uuid, title text) returns text[] language sql stable as $$
  select coalesce(array_agg(n.body order by n.id), '{}') from public.notifications n
  where n.user_id = who and n.title = bodies.title and not exists (select 1 from seen s where s.id = n.id) $$;
create function pg_temp.each_admin(title text, expected text) returns boolean language sql stable as $$
  select bool_and(pg_temp.bodies(a, title) = array[expected]) from unnest(pg_temp.admins()) a $$;
create function pg_temp.op(who integer, job integer, key integer, kind text, reason text, starts timestamptz default null) returns jsonb
  language sql as $$
  select pg_temp.call(who, format('select public.record_job_operation(%L, %L, %L, %L, %L)::text',
    pg_temp.r(job), pg_temp.k(key), kind, reason, starts))::jsonb $$;
create function pg_temp.reader(who integer, fn text, job integer) returns jsonb language sql as $$
  select pg_temp.call(who, format('select public.%I(%L)::text', fn, pg_temp.r(job)))::jsonb $$;

-- Jobs assigned to P (fixtures as SQL 135 N-CXL-06): 10 at +30 h, 11 at +10 h, 12 at +100 h, 13 completed.
insert into public.service_requests(id, customer_id, contractor_id, service_type, address, status, matching_status, frequency,
  scheduled_start_at, payment_status)
select pg_temp.r(n), pg_temp.u(1), pg_temp.c(1), 'Synthetic C2b ' || n, 'Synthetic address',
  (case n when 13 then 'completed' else 'scheduled' end)::public.request_status, 'matched', 'one-time',
  pg_temp.at(case n when 10 then 30 when 11 then 10 when 12 then 100 else -48 end), 'pending'::public.job_payment_status
from unnest(array[10, 11, 12, 13]) n;

select ok(pg_temp.admins() @> array[pg_temp.u(5), pg_temp.u(6)] and pg_temp.u(3) <> all(pg_temp.admins())
  and pg_temp.u(1) <> all(pg_temp.admins()), 'fixture: X and Y are admins; homeowner A and provider P are not');

-- ===================================================================================================
-- A  record_job_operation (N-APT-02): the homeowner's and provider's rows carry fixed text; admin rows
-- keep the reason. Then a waiver (N-CXL-06): the homeowner's row carries fixed text, and job_schedule
-- returns the waiver reason to the homeowner and operations only.
-- ===================================================================================================
select pg_temp.mark();
select is(pg_temp.op(1, 10, 101, 'reschedule_request', 'Synthetic C2b: homeowner travelling', pg_temp.at(60))->>'fee', '25',
  'A fixture: a homeowner reschedule 30 h out assesses the $25 fee');
select is(pg_temp.bodies(pg_temp.u(1), 'Service update'), array['reschedule request recorded. The reason is shown with the service.'],
  'A: the homeowner''s row carries fixed text, not the reason');
select is(pg_temp.bodies(pg_temp.u(3), 'Service update'), array['reschedule request recorded. The reason is in the service''s schedule history.'],
  'A: provider P''s row carries fixed text, not the homeowner''s reason, and points to the schedule history');
select is((select h ->> 'reason' from jsonb_array_elements(pg_temp.reader(3, 'job_schedule', 10)->'history') h
    where h ->> 'kind' = 'reschedule_request'), 'Synthetic C2b: homeowner travelling',
  'A: provider P can read that reason in the schedule history (the pointer is true)');
select ok(pg_temp.each_admin('Service update', 'reschedule request: Synthetic C2b: homeowner travelling'),
  'A: every admin row keeps the reason (DEC-2026-068)');
select is((pg_temp.reader(1, 'job_schedule', 10)->'open_request'->>'reason'), 'Synthetic C2b: homeowner travelling',
  'A: the reason stays on the homeowner''s schedule');

select pg_temp.mark();
select is(pg_temp.call(5, format('select public.admin_record_waiver_adjustment(%L, %L, %L, %L)::text',
    (select id from public.job_operations where operation_key = pg_temp.k(101)), pg_temp.k(102), 'Synthetic C2b: storm waiver',
    private.waiver_expected((select o from public.job_operations o where operation_key = pg_temp.k(101)))))::jsonb->>'replayed', 'false',
  'A: operations waive the rescheduling fee');
select is(pg_temp.bodies(pg_temp.u(1), 'Exception accepted'),
  array['Mercurius accepted an exception, so the rescheduling fee no longer applies. The reason is shown with the service.'],
  'A: the waiver notice carries fixed text, not the reason (row 7)');
create function pg_temp.waiver_reason(who integer) returns text language sql as $$
  select h ->> 'waiver_reason' from jsonb_array_elements(pg_temp.reader(who, 'job_schedule', 10)->'history') h
  where h ->> 'kind' = 'reschedule_request' $$;
select is(pg_temp.waiver_reason(1), 'Synthetic C2b: storm waiver', 'A: job_schedule returns the waiver reason to the homeowner');
select is(pg_temp.waiver_reason(5), 'Synthetic C2b: storm waiver', 'A: and to operations');
select is(pg_temp.waiver_reason(3), null, 'A: but not to provider P');
select is(pg_temp.refused(2, format('select public.job_schedule(%L)', pg_temp.r(10))), '42501', 'A: another homeowner cannot read the schedule');

-- ===================================================================================================
-- B  A homeowner cancellation: fixed text on the party rows; job_cancellation_outcome returns the
-- cancellation reason to the homeowner and operations, and the provider still gets only the status.
-- ===================================================================================================
select pg_temp.mark();
select is(pg_temp.op(1, 11, 111, 'customer_cancel', 'Synthetic C2b: no longer needed')->>'refund_percent', '0',
  'B fixture: a cancellation 10 h out, nothing paid, is assessed at 0%');
select is(pg_temp.bodies(pg_temp.u(1), 'Service update'), array['customer cancel recorded. The reason is shown with the service.'],
  'B: the homeowner''s row carries fixed text');
select is(pg_temp.bodies(pg_temp.u(3), 'Service update'), array['customer cancel recorded.'],
  'B: provider P''s row carries fixed text and promises no reason (no reader gives it to the provider)');
select ok(pg_temp.each_admin('Service update', 'customer cancel: Synthetic C2b: no longer needed'), 'B: every admin row keeps the reason');
select is(pg_temp.reader(1, 'job_cancellation_outcome', 11)->>'cancel_reason', 'Synthetic C2b: no longer needed',
  'B: job_cancellation_outcome returns the cancellation reason to the homeowner');
select is(pg_temp.reader(6, 'job_cancellation_outcome', 11)->>'cancel_reason', 'Synthetic C2b: no longer needed', 'B: and to operations');
select is(pg_temp.reader(3, 'job_cancellation_outcome', 11), jsonb_build_object('job_id', pg_temp.r(11), 'status', 'cancelled', 'cancelled', true),
  'B: provider P still reads only the status');
select is(pg_temp.refused(2, format('select public.job_cancellation_outcome(%L)', pg_temp.r(11))), '42501',
  'B: another homeowner cannot read the outcome');
select is(pg_temp.reader(1, 'job_cancellation_outcome', 10)->'cancel_reason', 'null'::jsonb,
  'B: a service that was not cancelled has no cancellation reason');

-- ===================================================================================================
-- C  A provider withdrawal: fixed text on the homeowner's and the withdrawing provider's rows; the
-- reason stays on the homeowner's fulfillment reader.
-- ===================================================================================================
select pg_temp.mark();
select ok(pg_temp.op(3, 12, 121, 'provider_cancel', 'Synthetic C2b: truck broke down') ? 'operation_id', 'C: provider P withdraws');
select is(pg_temp.bodies(pg_temp.u(1), 'Service update'), array['provider cancel recorded. The reason is shown with the service.'],
  'C: the homeowner''s row carries fixed text, not the provider''s reason');
select is(pg_temp.bodies(pg_temp.u(3), 'Service update'), array['provider cancel recorded.'],
  'C: the withdrawing provider''s row carries fixed text and promises no reason');
select is(pg_temp.refused(3, format('select public.job_fulfillment(%L)', pg_temp.r(12))), '42501',
  'C: the withdrawn provider can no longer open the service''s fulfillment');
select is(pg_temp.refused(3, format('select public.job_schedule(%L)', pg_temp.r(12))), '42501',
  'C: nor its schedule');
select ok(pg_temp.each_admin('Service update', 'provider cancel: Synthetic C2b: truck broke down'), 'C: every admin row keeps the reason');
select ok(pg_temp.reader(1, 'job_fulfillment', 12)::text like '%Synthetic C2b: truck broke down%',
  'C: the reason stays on the homeowner''s fulfillment reader');
-- §10.4 reachability: the homeowner's dialog shows "Recorded updates" from this reader while the service is
-- pending with no assigned provider. The withdrawn provider is not the assignee and reads none of it.
select is((select status::text || '|' || (contractor_id is distinct from pg_temp.c(1))::text from public.service_requests where id = pg_temp.r(12)),
  'pending|true', 'C: the service is pending again and no longer the withdrawn provider''s');
select ok((select x->>'role' = 'homeowner' and x->>'status' = 'pending' and x->'started' = 'null'::jsonb
    and x->'operations' @> '[{"kind": "provider_cancel", "reason": "Synthetic C2b: truck broke down", "by": "provider"}]'::jsonb
  from pg_temp.reader(1, 'job_fulfillment', 12) x),
  'C: while pending, the homeowner''s reader returns the withdrawal and its reason, and no work start');
select is(pg_temp.call(3, format('select count(*)::text from public.service_requests where id = %L', pg_temp.r(12))), '0',
  'C: the withdrawn provider cannot read the service row');

-- ===================================================================================================
-- D  Review moderation (N-FUL-12): fixed text plus the criterion label; the reason stays in history.
-- ===================================================================================================
insert into public.reviews(id, service_request_id, customer_id, contractor_id, rating, comment, visibility, moderation_state)
  values ('c2b50000-0000-4000-8000-000000000001', pg_temp.r(13), pg_temp.u(1), pg_temp.c(1), 4, 'Synthetic C2b review',
    'eligible_for_google', 'published');
select pg_temp.mark();
select is(pg_temp.call(5, $$select public.moderate_job_review('c2b50000-0000-4000-8000-000000000001', 'rejected',
    'Synthetic C2b: moderation note', 'spam')->>'moderation_state'$$), 'rejected', 'D: operations hide the review');
select is(pg_temp.bodies(pg_temp.u(1), 'Review moderation updated'),
  array['Your review is not public: ' || private.review_criterion_label('spam')
    || '. The reason is in your review''s history. You can correct it or appeal from the service.'],
  'D: the homeowner''s row names the criterion, not the operator''s reason');
select is((select reason from public.review_history where review_id = 'c2b50000-0000-4000-8000-000000000001' order by moderation_version desc limit 1),
  'Synthetic C2b: moderation note', 'D: the reason is in the review''s history');
select pg_temp.mark();
select is(pg_temp.call(6, $$select public.moderate_job_review('c2b50000-0000-4000-8000-000000000001', 'published',
    'Synthetic C2b: restore note')->>'moderation_state'$$), 'published', 'D: operations publish it again');
select is(pg_temp.bodies(pg_temp.u(1), 'Review moderation updated'),
  array['Your review is public again. The reason is in your review''s history.'], 'D: the restore notice carries fixed text');

-- ===================================================================================================
-- F  An operator-recorded no-show (§10.4): it unassigns the provider like a withdrawal. Fixed text to the
-- homeowner and the provider; the reason stays on the homeowner's fulfillment reader while the service is
-- pending; the no-show provider loses the service.
-- ===================================================================================================
insert into public.service_requests(id, customer_id, contractor_id, service_type, address, status, matching_status, frequency,
  scheduled_start_at, payment_status)
values (pg_temp.r(14), pg_temp.u(1), pg_temp.c(1), 'Synthetic C2b 14', 'Synthetic address', 'scheduled', 'matched', 'one-time',
  pg_temp.at(100), 'pending');
select is(pg_temp.call(3, format('select count(*)::text from public.service_requests where id = %L', pg_temp.r(14)))
    || '|' || (pg_temp.reader(3, 'job_fulfillment', 14)->>'role'), '1|vendor',
  'F fixture: while assigned, the provider reads the service row and its fulfillment');
select pg_temp.mark();
select ok(pg_temp.op(5, 14, 141, 'no_show', 'Synthetic C2b: provider did not arrive') ? 'operation_id', 'F: operations record a no-show');
select is(pg_temp.bodies(pg_temp.u(1), 'Service update'), array['no show recorded. The reason is shown with the service.'],
  'F: the homeowner''s row carries fixed text, not the operator''s reason');
select is(pg_temp.bodies(pg_temp.u(3), 'Service update'), array['no show recorded.'],
  'F: the provider''s row carries fixed text and promises no reason');
select ok(pg_temp.each_admin('Service update', 'no show: Synthetic C2b: provider did not arrive'), 'F: every admin row keeps the reason');
select is((select status::text || '|' || (contractor_id is distinct from pg_temp.c(1))::text from public.service_requests where id = pg_temp.r(14)),
  'pending|true', 'F: the service is pending again and no longer the provider''s');
select ok((select x->>'role' = 'homeowner' and x->>'status' = 'pending' and x->'started' = 'null'::jsonb
    and x->'operations' @> '[{"kind": "no_show", "reason": "Synthetic C2b: provider did not arrive", "by": "operations"}]'::jsonb
  from pg_temp.reader(1, 'job_fulfillment', 14) x),
  'F: while pending, the homeowner''s reader returns the no-show and its reason, attributed to operations');
select is(pg_temp.refused(3, format('select public.job_fulfillment(%L)', pg_temp.r(14))), '42501',
  'F: the no-show provider can no longer open the service''s fulfillment');
select is(pg_temp.refused(3, format('select public.job_schedule(%L)', pg_temp.r(14))), '42501', 'F: nor its schedule');
select is(pg_temp.call(3, format('select count(*)::text from public.service_requests where id = %L', pg_temp.r(14))), '0',
  'F: nor the service row');
select is(pg_temp.refused(2, format('select public.job_fulfillment(%L)', pg_temp.r(14))), '42501',
  'F: another homeowner cannot read it');

-- ===================================================================================================
-- E  Sweep: no row written in this test to the homeowner or the provider carries a synthetic reason.
-- ===================================================================================================
select is((select count(*) from public.notifications where user_id in (pg_temp.u(1), pg_temp.u(3))
    and (coalesce(title, '') || ' ' || coalesce(body, '')) like '%Synthetic C2b:%'), 0::bigint,
  'E: no homeowner or provider row carries free text');
select ok((select count(*) from public.notifications where user_id = any(pg_temp.admins())
    and body like '%Synthetic C2b:%') >= 6, 'E: the operator rows do');

-- ===================================================================================================
-- Z  The restated functions, their grants, and the money fingerprint. record_job_operation is pinned at its
-- 20261212001000 definition (the provider body after the C2b review); the other seven at 20261211001000.
-- ===================================================================================================
select is((select array_agg(p.oid::regprocedure::text || '=' || md5(pg_get_functiondef(p.oid)) || '|' || coalesce(p.proacl::text, '-')
    order by p.oid::regprocedure::text)
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('admin_record_appointment', 'admin_record_waiver_adjustment', 'admin_resolve_dispute',
    'admin_close_plan_stop_request', 'record_job_operation', 'moderate_job_review', 'job_cancellation_outcome', 'job_schedule')),
  array[
    'admin_close_plan_stop_request(uuid,text)=054b9dc00697395ded851e2a810ff7b5|{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}',
    'admin_record_appointment(uuid,uuid,timestamp with time zone,timestamp without time zone,timestamp with time zone,text)=c7701a8ffd99dd7fa2a25a73c62bc919|{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}',
    'admin_record_waiver_adjustment(uuid,uuid,text,jsonb)=97317874c10d7448090d6ce8a0adb03d|{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}',
    'admin_resolve_dispute(uuid,dispute_status,text)=c5572fbd1c5ffae7bb79cfbd23b36011|{postgres=X/postgres,service_role=X/postgres}',
    'job_cancellation_outcome(uuid)=65e758fd9be7480f2855f94c6202ee97|{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}',
    'job_schedule(uuid)=043bd643a653dde95ea4380cd5debe93|{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}',
    'moderate_job_review(uuid,text,text,text,integer)=e2e5cd005a8985026d38fd1a558ab003|{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}',
    'record_job_operation(uuid,uuid,text,text,timestamp with time zone,boolean,jsonb,text)=615ad581c95a9454b5647d857ab63e27|{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}'],
  'Z: the eight restated functions match the reviewed migrations, one overload each, with their grants unchanged');
-- admin_record_waiver_adjustment, moderate_job_review and record_job_operation are pinned at their Phase 7 M1-A
-- definitions (20261215001000, TRACE-162: capture lines only; SQL 143 compares their output old against new).
-- Copied from scripts/promotion-money-fingerprint.sql (as SQL 138 Z): C2b restates no money function.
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
