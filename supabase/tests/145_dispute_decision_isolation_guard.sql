-- Phase 7 M1-B isolation guard (TRACE-162; M1 defect D-2): public.admin_decide_dispute refuses any
-- transaction isolation other than READ COMMITTED. Migration 20261217001000 (forward fix of
-- 20261216001000); record governance/PHASE-7-AUDIT-COMPLETENESS-M1B.md §12.
--
-- A pgTAP file is one READ COMMITTED transaction, so it cannot call the command at another level. The
-- refusals under REPEATABLE READ, SERIALIZABLE and READ UNCOMMITTED, the stale-snapshot case the guard
-- exists for, and "refused before any lock and without writes" are case C-B7 of
-- scripts/m1b-dispute-context-concurrency.mjs. This file proves the rest:
--   G0  it runs in READ COMMITTED;
--   G1  the M1-B definition (20261216001000, md5 c6670054…) stored here and md5-checked;
--   G2  the live definition is the M1-B text plus the four guard lines and nothing else; the guard sits
--       after the authorization and request-key checks and before the first read, lock and replay lookup;
--   G3  money_payable, the dispute functions, the copied blocker, the traced writers, the matcher pin and
--       the promotion-money fingerprint are unchanged;
--   G4  under READ COMMITTED, M1-B and the guarded definition give the same answers on twin worlds:
--       refusals (authorization, request key, unknown dispute, stale, key reuse), decisions with and
--       without money records (return value, context row, participant-visible state), and replays
--       (same answer, no row written).
-- Synthetic example.invalid users only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- ===================================================================================================
-- G0  Isolation of this file.
-- ===================================================================================================
select is(current_setting('transaction_isolation'), 'read committed', 'G0 this file runs in READ COMMITTED');

-- ===================================================================================================
-- G1  admin_decide_dispute as 20261216001000 left it, md5-checked, then created as
-- pg_temp.m1b_admin_decide_dispute for G4. The guard lines are stored exactly as the migration adds them.
-- ===================================================================================================
create temp table m1b_def(baseline text not null, def text not null);
insert into m1b_def values ('c667005495e34c4f3069b7f6c6825a82', $m1b$CREATE OR REPLACE FUNCTION public.admin_decide_dispute(_dispute_id uuid, _request_key uuid, _expected_status dispute_status, _expected_version integer, _status dispute_status, _notes text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare d public.disputes; prior public.dispute_decisions; why text := btrim(coalesce(_notes, ''));
  cap uuid; decision uuid;
  obl uuid; holds uuid[]; refunds uuid[]; items uuid[]; blocker_before boolean; blocker_after boolean;
begin
  if not private.support_is_operator() then raise exception 'Only operations can decide disputes' using errcode = '42501'; end if;
  if _request_key is null then raise exception 'Request key required' using errcode = '22023'; end if;
  select * into d from public.disputes where id = _dispute_id;
  if d.id is null then raise exception 'Dispute not found' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(d.job_id::text, 0));
  select * into d from public.disputes where id = _dispute_id for update;
  select * into prior from public.dispute_decisions where actor_id = auth.uid() and request_key = _request_key;
  if prior.id is not null then
    if (prior.dispute_id, prior.to_status, prior.notes) is distinct from (d.id, _status, why) then
      raise exception 'This request key was already used for a different decision' using errcode = '22023';
    end if;
    return jsonb_build_object('dispute_id', d.id, 'status', d.status, 'resolution_version', d.resolution_version, 'replayed', true);
  end if;
  if (d.status, d.resolution_version) is distinct from (_expected_status, _expected_version) then
    raise exception 'This dispute changed since you opened it. Reload and try again' using errcode = '40001';
  end if;
  -- M1-B (D-2): lock the job's money state in the lifecycle -> obligation order, then read it.
  perform 1 from public.service_requests where id = d.job_id for update;
  perform 1 from public.money_obligations where service_request_id = d.job_id for share;
  obl := (select o.id from public.money_obligations o where o.service_request_id = d.job_id);
  holds := array(select h.id from public.money_holds h where h.obligation_id = obl
    and not exists (select 1 from public.money_hold_resolutions x where x.hold_id = h.id) order by h.id);
  refunds := array(select a.id from public.money_refund_authorizations a where a.obligation_id = obl
    and not exists (select 1 from public.money_refunds f where f.authorization_id = a.id)
    and not exists (select 1 from public.money_refund_releases z where z.authorization_id = a.id) order by a.id);
  items := array(select i.id from public.money_ach_items i where i.obligation_id = obl order by i.id);
  blocker_before := private.dispute_lifecycle_blocker(d.job_id);
  -- M1-A (D-1): bind the homeowner's message to this decision. admin_resolve_dispute notifies the homeowner
  -- once; transition_job_status has no notice for 'resolved'.
  cap := private.audit_capture_begin('dispute_decisions');
  perform set_config('mercurius.dispute_key', _request_key::text, true);
  perform public.admin_resolve_dispute(_dispute_id, _status, why);
  perform set_config('mercurius.dispute_key', '', true);
  decision := (select x.id from public.dispute_decisions x where x.actor_id = auth.uid() and x.request_key = _request_key);
  perform private.audit_capture_end(cap, 'dispute_decisions', decision::text, 1, 1);
  -- M1-B (D-2): the blocker after the decision, and the references unchanged since they were read.
  blocker_after := private.dispute_lifecycle_blocker(d.job_id);
  if (select o.id from public.money_obligations o where o.service_request_id = d.job_id) is distinct from obl
    or array(select h.id from public.money_holds h where h.obligation_id = obl
      and not exists (select 1 from public.money_hold_resolutions x where x.hold_id = h.id) order by h.id) <> holds
    or array(select a.id from public.money_refund_authorizations a where a.obligation_id = obl
      and not exists (select 1 from public.money_refunds f where f.authorization_id = a.id)
      and not exists (select 1 from public.money_refund_releases z where z.authorization_id = a.id) order by a.id) <> refunds
    or array(select i.id from public.money_ach_items i where i.obligation_id = obl order by i.id) <> items then
    raise exception 'dispute money context changed during the decision' using errcode = '55000';
  end if;
  insert into private.dispute_decision_money_context(decision_id, dispute_id, job_id, obligation_id, open_hold_ids,
    pending_refund_authorization_ids, payout_item_ids, copied_lifecycle_blocker_before, copied_lifecycle_blocker_after,
    copied_from, context_version)
  values (decision, d.id, d.job_id, obl, holds, refunds, items, blocker_before, blocker_after,
    'public.money_payable lifecycle dispute/completion clause, md5 93afc272a3e52fc285a0410f9a041fa0', 'dispute-money-context-v1');
  select * into d from public.disputes where id = _dispute_id;
  return jsonb_build_object('dispute_id', d.id, 'status', d.status, 'resolution_version', d.resolution_version, 'replayed', false);
end $function$
$m1b$);
create temp table guard(g text not null);
insert into guard values ($g$  -- M1-B isolation guard (20261217001000): S1/S3 are fresh only when each statement takes a new snapshot after L1-L4.
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'Deciding a dispute requires READ COMMITTED isolation' using errcode = '55000';
  end if;
$g$);
select is((select md5(def) from m1b_def), (select baseline from m1b_def), 'G1 the stored M1-B definition has its baseline md5');
do $$ begin
  execute replace((select def from m1b_def), 'CREATE OR REPLACE FUNCTION public.admin_decide_dispute(', 'CREATE FUNCTION pg_temp.m1b_admin_decide_dispute(');
end $$;

-- ===================================================================================================
-- G2  The guard is the only change, and where it sits.
-- ===================================================================================================
create function pg_temp.live() returns text language sql stable as $$
  select pg_get_functiondef('public.admin_decide_dispute(uuid,uuid,dispute_status,integer,dispute_status,text)'::regprocedure) $$;
select is((select md5(pg_get_functiondef(p.oid)) || '|' || p.proacl::text from pg_proc p
    where p.oid = 'public.admin_decide_dispute(uuid,uuid,dispute_status,integer,dispute_status,text)'::regprocedure),
  '1c34dbd5d68f92c5b7a9696240dbb31c|{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}',
  'G2 admin_decide_dispute matches 20261217001000; grants unchanged');
select is((length(pg_temp.live()) - length(replace(pg_temp.live(), (select g from guard), ''))) / length((select g from guard)), 1,
  'G2 the guard lines appear exactly once');
select is(md5(replace(pg_temp.live(), (select g from guard), '')), 'c667005495e34c4f3069b7f6c6825a82',
  'G2 without the guard lines the live definition is the M1-B definition byte for byte');
select is((select g from guard) ~ $re$if current_setting\('transaction_isolation'\) <> 'read committed' then\s+raise exception 'Deciding a dispute requires READ COMMITTED isolation' using errcode = '55000';\s+end if;$re$,
  true, 'G2 the guard refuses every level other than read committed (READ UNCOMMITTED, REPEATABLE READ, SERIALIZABLE) with 55000 and a fixed text');
create function pg_temp.at_(needle text) returns integer language sql stable as $$ select strpos(pg_temp.live(), needle) $$;
select is((select string_agg((pg_temp.at_(a) > 0 and pg_temp.at_(a) < pg_temp.at_(b))::text, ',' order by n) from (values
    (1, 'Only operations can decide disputes', 'Request key required'),
    (2, 'Request key required', $s$current_setting('transaction_isolation')$s$),
    (3, $s$current_setting('transaction_isolation')$s$, 'select * into d from public.disputes where id = _dispute_id;'),
    (4, 'select * into d from public.disputes where id = _dispute_id;', 'pg_advisory_xact_lock('),
    (5, 'pg_advisory_xact_lock(', 'from public.dispute_decisions where actor_id = auth.uid() and request_key = _request_key'),
    (6, 'from public.dispute_decisions where actor_id = auth.uid() and request_key = _request_key', $s$'replayed', true$s$)) v(n, a, b)),
  'true,true,true,true,true,true',
  'G2 order: authorization, request key, isolation guard, then the first read, L1 and the replay lookup');

-- ===================================================================================================
-- G3  Pins the guard must not move (as SQL 144 T-B8).
-- ===================================================================================================
select is(md5(pg_get_functiondef('private.dispute_lifecycle_blocker(uuid)'::regprocedure)), 'c1d9e85184a991ed86519a7b763a844b', 'G3 the copied blocker is unchanged');
select is((select string_agg(p.oid::regprocedure::text || '=' || md5(pg_get_functiondef(p.oid)), E'\n' order by p.oid::regprocedure::text collate "C") from pg_proc p
    where p.oid in ('public.money_payable(uuid)'::regprocedure, 'public.admin_resolve_dispute(uuid,public.dispute_status,text)'::regprocedure,
      'private.dispute_record_decision()'::regprocedure)),
  E'admin_resolve_dispute(uuid,dispute_status,text)=c5572fbd1c5ffae7bb79cfbd23b36011\n'
  || E'money_payable(uuid)=93afc272a3e52fc285a0410f9a041fa0\n'
  || E'private.dispute_record_decision()=57fc2f7146dd3434090878add8ee90f3',
  'G3 public.money_payable, admin_resolve_dispute and dispute_record_decision are unchanged');
select is((select count(*)::text || '|' || md5(string_agg(pg_get_functiondef(p.oid), E'\n' order by n.nspname, p.proname, pg_get_function_identity_arguments(p.oid)))
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where (n.nspname, p.proname) in (
    ('public','money_place_hold'), ('public','money_resolve_hold'), ('public','money_authorize_refund'), ('public','money_release_refund'),
    ('public','money_release_late_refund'), ('public','money_operator_execute_review'), ('public','money_publish_snapshot'), ('public','money_prepare_ach'),
    ('public','money_authorize_cancellation_refund'), ('public','money_operator_place_hold'), ('public','money_operator_release_hold'),
    ('public','money_process_event'), ('private','money_lock_lifecycle'), ('private','money_lock_dispute_write'))),
  '14|490aa31fad597db3a6ccdd0d6e37b55e', 'G3 the traced money writers and lock helpers (14 functions) are unchanged');
select is((select count(*)::text || '|' || md5(string_agg(pg_get_functiondef(p.oid), E'\n' order by p.proname, pg_get_function_identity_arguments(p.oid)))
  from pg_proc p where p.pronamespace = 'private'::regnamespace and p.proname in ('offer_next_for_request_internal', 'create_job_offer_internal',
    'find_eligible_packages_core', 'find_eligible_packages_with_answers', 'find_eligible_packages_without_onboarding', 'vendor_matching_eligible',
    'one_time_offer_basis', 'fallback_permitted', 'replacement_search_closed', 'matching_version', 'ranking_version')),
  '11|4d495843117f4e713bd914acb55d589c', 'G3 the matcher definition pin (11 functions) is unchanged');
-- Copied from scripts/promotion-money-fingerprint.sql (as SQL 142 H and 143 T-A12): the guard restates no money function.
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
  '61|eb3f9702d45f9f22e61f6a7da17349c4', 'G3 the promotion-money fingerprint is unchanged (61 functions)');

-- ===================================================================================================
-- G4  READ COMMITTED behaviour, M1-B against the guarded definition. X (u 3) is an operator; a world w is a
-- homeowner, a provider with a user, a request disputed after completion and one open dispute. World w
-- runs the guarded definition and its twin w + 50 the M1-B one; keys n and n + 50 likewise.
-- ===================================================================================================
create function pg_temp.u(n integer) returns uuid language sql immutable as $$ select ('a1550000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.c(n integer) returns uuid language sql immutable as $$ select ('a1551000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.r(n integer) returns uuid language sql immutable as $$ select ('a1552000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.k(n integer) returns uuid language sql immutable as $$ select ('a1554000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.o(n integer) returns uuid language sql immutable as $$ select ('a1555000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.m(n integer) returns uuid language sql immutable as $$ select ('a1556000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.d(w integer) returns uuid language sql immutable as $$ select pg_temp.k(8000 + w) $$;

insert into auth.users(id, email) values (pg_temp.u(3), 'm1b-iso-x@example.invalid'), (pg_temp.u(4), 'm1b-iso-y@example.invalid');
delete from public.user_roles where user_id in (pg_temp.u(3), pg_temp.u(4));
insert into public.user_roles(user_id, role) values (pg_temp.u(3), 'admin'), (pg_temp.u(4), 'admin');

create function pg_temp.call(who uuid, statement text) returns text language plpgsql as $$
declare result text;
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', who)::text, true);
  perform set_config('role', 'authenticated', true);
  execute statement into result;
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
  return result;
exception when others then
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
  raise;
end $$;
create function pg_temp.world(w integer) returns void language plpgsql as $$
begin
  insert into auth.users(id, email) values (pg_temp.u(1000 + w), 'm1b-iso-h-' || w || '@example.invalid'), (pg_temp.u(2000 + w), 'm1b-iso-a-' || w || '@example.invalid');
  delete from public.user_roles where user_id = pg_temp.u(2000 + w);
  insert into public.user_roles(user_id, role) values (pg_temp.u(2000 + w), 'vendor');
  insert into public.contractors(id, user_id, name, is_active) values (pg_temp.c(1000 + w), pg_temp.u(2000 + w), 'Synthetic M1-B guard provider', true);
  insert into public.service_requests(id, customer_id, contractor_id, service_type, address, matching_status)
    values (pg_temp.r(w), pg_temp.u(1000 + w), pg_temp.c(1000 + w), 'Synthetic M1-B guard service', 'Synthetic address', 'matched');
  update public.service_requests set status = 'vendor_completed', vendor_completed_at = now() - interval '3 days' where id = pg_temp.r(w);
  update public.service_requests set status = 'disputed', disputed = true where id = pg_temp.r(w);
  insert into public.disputes(id, job_id, homeowner_id, vendor_id, reason, status)
    values (pg_temp.d(w), pg_temp.r(w), pg_temp.u(1000 + w), pg_temp.c(1000 + w), 'Synthetic M1-B guard dispute', 'open');
end $$;
-- As SQL 144: an obligation with an open and a released hold, and pending, completed and released refund
-- authorizations, inserted as the database owner.
create function pg_temp.money_items(w integer) returns void language plpgsql as $$
begin
  insert into public.money_obligations(id, service_request_id, customer_id, contractor_id)
    values (pg_temp.o(w), pg_temp.r(w), pg_temp.u(1000 + w), pg_temp.c(1000 + w));
  insert into public.money_holds(id, obligation_id, business_key, reason, actor, evidence) values
    (pg_temp.m(100 + w), pg_temp.o(w), 'm1b-iso-hold-open-' || w, 'Synthetic hold', pg_temp.u(3), 'synthetic'),
    (pg_temp.m(200 + w), pg_temp.o(w), 'm1b-iso-hold-released-' || w, 'Synthetic hold', pg_temp.u(3), 'synthetic');
  insert into public.money_hold_resolutions(hold_id, actor, reason, evidence) values (pg_temp.m(200 + w), pg_temp.u(3), 'Synthetic release', 'synthetic');
  insert into public.money_refund_authorizations(id, obligation_id, payment_id, service, tax, tip, business_key, created_by, approved_by, policy_evidence, reason)
    select pg_temp.m(n * 100 + w), pg_temp.o(w), 'pi_m1b_iso_' || w, 1000, 0, 0, 'm1b-iso-refund-' || n || '-' || w, pg_temp.u(3), pg_temp.u(4), 'synthetic', 'Synthetic refund'
    from unnest(array[3, 4, 5]) n;
  insert into public.money_webhook_events(event_id, event_type, payload, status, processed_at) values ('evt_m1b_iso_' || w, 'refund', '{}', 'processed', now());
  insert into public.money_refunds(provider_ref, authorization_id, event_id) values ('re_m1b_iso_done_' || w, pg_temp.m(400 + w), 'evt_m1b_iso_' || w);
  insert into public.money_refund_attempts(authorization_id, payment_id, amount, idempotency_key, provider_reference, status)
    values (pg_temp.m(500 + w), 'pi_m1b_iso_' || w, 1000, 'm1b-iso-attempt-' || w, 're_m1b_iso_failed_' || w, 'failed');
  insert into public.money_refund_readbacks(id, authorization_id, actor, found, provider_reference, provider_status)
    values (pg_temp.m(600 + w), pg_temp.m(500 + w), pg_temp.u(3), true, 're_m1b_iso_failed_' || w, 'failed');
  insert into public.money_refund_releases(authorization_id, obligation_id, amount, failed_reference, readback_id, reason, evidence, requested_by, approved_by)
    values (pg_temp.m(500 + w), pg_temp.o(w), 1000, 're_m1b_iso_failed_' || w, pg_temp.m(600 + w), 'Synthetic release', 'synthetic', pg_temp.u(3), pg_temp.u(4));
end $$;
create function pg_temp.label(id uuid, w integer) returns text language sql stable as $$
  select case when id is null then null
    when id = pg_temp.o(w) then 'O'
    when id = pg_temp.m(100 + w) then 'hold-open' when id = pg_temp.m(200 + w) then 'hold-released'
    when id = pg_temp.m(300 + w) then 'refund-pending' when id = pg_temp.m(400 + w) then 'refund-completed'
    when id = pg_temp.m(500 + w) then 'refund-released' else 'other' end $$;
create function pg_temp.ctx(w integer, p_key integer) returns text language sql stable as $$
  select coalesce((select concat_ws('|',
      'obl=' || coalesce(pg_temp.label(x.obligation_id, w), '-'),
      'holds=' || coalesce((select string_agg(pg_temp.label(h, w), ',' order by pg_temp.label(h, w)) from unnest(x.open_hold_ids) h), ''),
      'refunds=' || coalesce((select string_agg(pg_temp.label(a, w), ',' order by pg_temp.label(a, w)) from unnest(x.pending_refund_authorization_ids) a), ''),
      'items=' || coalesce((select string_agg(pg_temp.label(i, w), ',' order by pg_temp.label(i, w)) from unnest(x.payout_item_ids) i), ''),
      'before=' || x.copied_lifecycle_blocker_before, 'after=' || x.copied_lifecycle_blocker_after)
    from private.dispute_decision_money_context x join public.dispute_decisions d on d.id = x.decision_id
    where d.request_key = pg_temp.k(p_key) and d.actor_id = pg_temp.u(3)), 'none') $$;
-- World IDs replaced by labels, every other ID by "ID".
create function pg_temp.norm(t text, w integer) returns text language sql immutable as $$
  select regexp_replace(regexp_replace(
    replace(replace(replace(replace(replace(t, pg_temp.r(w)::text, 'R'), pg_temp.u(1000 + w)::text, 'H'), pg_temp.u(2000 + w)::text, 'A'),
      pg_temp.c(1000 + w)::text, 'cA'), pg_temp.d(w)::text, 'D'),
    '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', 'ID', 'g'), '"ticket_number": "?[A-Za-z0-9-]+"?', '"ticket_number": N', 'g') $$;
-- A call by `who` on world w's dispute through the guarded definition, or through M1-B's (twin). Returns
-- the normalized result, or "error <SQLSTATE> <message>".
create function pg_temp.decide(who uuid, w integer, dispute uuid, p_key uuid, from_status text, version integer, to_status text, twin boolean)
returns text language plpgsql as $$
declare res text;
begin
  res := pg_temp.call(who, format('select %s(%L, %L, %L, %s, %L, ''Synthetic M1-B guard decision'')::text',
    case when twin then 'pg_temp.m1b_admin_decide_dispute' else 'public.admin_decide_dispute' end,
    dispute, p_key, from_status, version, to_status));
  return pg_temp.norm(res, w);
exception when others then
  return 'error ' || sqlstate || ' ' || sqlerrm;
end $$;
-- The same call on world w (guarded) and w + 50 (M1-B). Returns the guarded answer; agree() compares.
create temp table answers(label text primary key, guarded text, m1b text);
create function pg_temp.both(label text, who_new uuid, who_old uuid, w integer, p_key integer, from_status text, version integer, to_status text,
  dispute_new uuid default null, dispute_old uuid default null, null_key boolean default false) returns text language plpgsql as $$
declare a text; b text;
begin
  a := pg_temp.decide(who_new, w, coalesce(dispute_new, pg_temp.d(w)), case when null_key then null else pg_temp.k(p_key) end, from_status, version, to_status, false);
  b := pg_temp.decide(who_old, w + 50, coalesce(dispute_old, pg_temp.d(w + 50)), case when null_key then null else pg_temp.k(p_key + 50) end, from_status, version, to_status, true);
  insert into answers values (label, a, b);
  return a;
end $$;
create function pg_temp.agree(p_label text) returns boolean language sql stable as $$ select guarded = m1b from answers where label = p_label $$;
-- What participants can see of world w (as SQL 144 T-B6, without the dispute_detail readers), normalized.
create function pg_temp.view(w integer) returns text language sql as $$
  select pg_temp.norm(concat_ws(E'\n',
    'notifications: ' || coalesce((select string_agg(line, ' ; ' order by line collate "C") from (
      select concat_ws('~', case n.user_id when pg_temp.u(1000 + w) then 'H' when pg_temp.u(2000 + w) then 'A' else 'admin' end,
        n.type, n.severity, n.title, n.body, n.link, (n.read_at is null)::text) as line
      from public.notifications n where n.related_request_id = pg_temp.r(w)) x), ''),
    'events: ' || coalesce((select string_agg(line, ' ; ' order by line collate "C") from (
      select concat_ws('~', e.event_type::text, e.actor_id::text, e.metadata::text) as line from public.job_events e where e.job_id = pg_temp.r(w)) x), ''),
    'request: ' || (select concat_ws('~', s.status::text, s.disputed::text, s.needs_admin_review::text, s.dispute_resolution)
      from public.service_requests s where s.id = pg_temp.r(w)),
    'dispute: ' || (select concat_ws('~', d.status::text, d.resolution_notes, d.resolution_version::text, (d.resolved_at is null)::text)
      from public.disputes d where d.id = pg_temp.d(w)),
    'tickets: ' || coalesce((select string_agg(line, ' ; ' order by line collate "C") from (
      select concat_ws('~', t.subject, t.issue_type, t.status, t.next_action) as line
      from public.support_tickets t where t.job_id = pg_temp.r(w)::text) x), '')
  ), w) $$;
create function pg_temp.views_equal(w integer) returns boolean language sql as $$ select pg_temp.view(w) = pg_temp.view(w + 50) $$;
-- Rows a decision writes: decisions, context rows, notifications, job events, capture sessions.
create function pg_temp.written() returns text language sql stable as $$
  select concat_ws('|', (select count(*) from public.dispute_decisions), (select count(*) from private.dispute_decision_money_context),
    (select count(*) from public.notifications), (select count(*) from public.job_events), (select count(*) from private.audit_capture_sessions)) $$;
-- Every money table's row count and the two obligations' content.
create function pg_temp.money_counts() returns text language plpgsql as $$
declare t record; n bigint; out text := '';
begin
  for t in select c.relnamespace::regnamespace::text as s, c.relname from pg_class c
      where c.relkind = 'r' and c.relnamespace in ('public'::regnamespace, 'private'::regnamespace) and c.relname like 'money\_%' order by 1, 2 loop
    execute format('select count(*) from %I.%I', t.s, t.relname) into n;
    out := out || t.s || '.' || t.relname || '=' || n || ',';
  end loop;
  return out || coalesce((select string_agg(md5(o::text), ',' order by o.id) from public.money_obligations o where o.id in (pg_temp.o(11), pg_temp.o(61))), '-');
end $$;

select pg_temp.world(10); select pg_temp.world(60);
select pg_temp.world(11); select pg_temp.world(61);
select pg_temp.money_items(11); select pg_temp.money_items(61);
select set_config('t.written', pg_temp.written(), true);

-- Refusals: authorization, request key, unknown dispute, stale.
select is(pg_temp.both('non-operator', pg_temp.u(1010), pg_temp.u(1060), 10, 1, 'open', 0, 'vendor_contacted'),
  'error 42501 Only operations can decide disputes', 'G4 a non-operator is refused (42501)');
select ok(pg_temp.agree('non-operator'), 'G4 as by M1-B: the authorization check is unchanged and still first');
select is(pg_temp.both('null key', pg_temp.u(3), pg_temp.u(3), 10, 1, 'open', 0, 'vendor_contacted', null_key => true),
  'error 22023 Request key required', 'G4 a missing request key is refused (22023)');
select ok(pg_temp.agree('null key'), 'G4 as by M1-B');
select is(pg_temp.both('unknown dispute', pg_temp.u(3), pg_temp.u(3), 10, 1, 'open', 0, 'vendor_contacted', pg_temp.k(9999), pg_temp.k(9998)),
  'error 22023 Dispute not found', 'G4 an unknown dispute is refused (22023)');
select ok(pg_temp.agree('unknown dispute'), 'G4 as by M1-B');
select is(pg_temp.both('stale', pg_temp.u(3), pg_temp.u(3), 10, 1, 'open', 7, 'vendor_contacted'),
  'error 40001 This dispute changed since you opened it. Reload and try again', 'G4 a stale decision is refused (40001)');
select ok(pg_temp.agree('stale'), 'G4 as by M1-B');
select is(pg_temp.written(), current_setting('t.written'), 'G4 the refusals write nothing');

-- Decisions without money records: vendor_contacted, its replay and a key reuse, then resolved and its replay.
select is(pg_temp.both('contacted', pg_temp.u(3), pg_temp.u(3), 10, 2, 'open', 0, 'vendor_contacted'),
  '{"status": "vendor_contacted", "replayed": false, "dispute_id": "D", "resolution_version": 0}', 'G4 vendor_contacted decides');
select ok(pg_temp.agree('contacted'), 'G4 with M1-B''s return value');
select is(pg_temp.ctx(10, 2), 'obl=-|holds=|refunds=|items=|before=true|after=true', 'G4 its context row is written');
select is(pg_temp.ctx(10, 2), pg_temp.ctx(60, 52), 'G4 equal to M1-B''s');
select ok(pg_temp.views_equal(10), 'G4 participant-visible state equals M1-B''s after vendor_contacted');
select set_config('t.written', pg_temp.written(), true);
select is(pg_temp.both('replay', pg_temp.u(3), pg_temp.u(3), 10, 2, 'open', 0, 'vendor_contacted'),
  '{"status": "vendor_contacted", "replayed": true, "dispute_id": "D", "resolution_version": 0}', 'G4 a replay returns the recorded decision');
select ok(pg_temp.agree('replay'), 'G4 as M1-B''s replay does');
select is(pg_temp.written(), current_setting('t.written'), 'G4 replays write no decision, context, notification, event or capture');
select ok(pg_temp.views_equal(10), 'G4 participant-visible state is unchanged by the replays');
select is(pg_temp.both('key reuse', pg_temp.u(3), pg_temp.u(3), 10, 2, 'open', 0, 'escalated'),
  'error 22023 This request key was already used for a different decision', 'G4 reusing the key for a different decision is refused (22023)');
select ok(pg_temp.agree('key reuse'), 'G4 as by M1-B');
select is(pg_temp.written(), current_setting('t.written'), 'G4 and writes nothing');
select is(pg_temp.both('resolved', pg_temp.u(3), pg_temp.u(3), 10, 3, 'vendor_contacted', 0, 'resolved'),
  '{"status": "resolved", "replayed": false, "dispute_id": "D", "resolution_version": 1}', 'G4 resolved decides');
select ok(pg_temp.agree('resolved'), 'G4 with M1-B''s return value');
select is(pg_temp.ctx(10, 3), 'obl=-|holds=|refunds=|items=|before=true|after=false', 'G4 its context records the copied blocker clearing');
select is(pg_temp.ctx(10, 3), pg_temp.ctx(60, 53), 'G4 equal to M1-B''s');
select ok(pg_temp.views_equal(10), 'G4 participant-visible state equals M1-B''s after resolution');
select set_config('t.written', pg_temp.written(), true);
select is(pg_temp.both('resolved replay', pg_temp.u(3), pg_temp.u(3), 10, 3, 'vendor_contacted', 0, 'resolved'),
  '{"status": "resolved", "replayed": true, "dispute_id": "D", "resolution_version": 1}', 'G4 a replay of the resolution returns it');
select ok(pg_temp.agree('resolved replay'), 'G4 as M1-B''s replay does');
select is(pg_temp.written(), current_setting('t.written'), 'G4 and writes nothing');

-- A decision with money records: the same open hold and pending refund authorization, and no money write.
select set_config('t.money', pg_temp.money_counts(), true);
select is(pg_temp.both('money resolved', pg_temp.u(3), pg_temp.u(3), 11, 4, 'open', 0, 'resolved'),
  '{"status": "resolved", "replayed": false, "dispute_id": "D", "resolution_version": 1}', 'G4 with money records, resolved decides');
select ok(pg_temp.agree('money resolved'), 'G4 with M1-B''s return value');
select is(pg_temp.ctx(11, 4), 'obl=O|holds=hold-open|refunds=refund-pending|items=|before=true|after=false',
  'G4 its context names the open hold and the pending refund authorization only');
select is(pg_temp.ctx(11, 4), pg_temp.ctx(61, 54), 'G4 equal to M1-B''s');
select is(pg_temp.money_counts(), current_setting('t.money'), 'G4 neither definition writes a money table or changes an obligation');
select ok(pg_temp.views_equal(11), 'G4 participant-visible state equals M1-B''s with money records');

set constraints all immediate;
set constraints all deferred;
select pass('G4 the M1-A commit check is satisfied');

select * from finish();
rollback;
