-- Phase 7 M1-B (TRACE-162, closeout checklist item 6; M1 defect D-2): the financial context of each admin
-- dispute decision. Migration 20261216001000 (and its isolation guard, 20261217001000, SQL 145); plan governance/PHASE-7-AUDIT-COMPLETENESS-M1-REPAIR-PLAN.md
-- revision 3, §4; record governance/PHASE-7-AUDIT-COMPLETENESS-M1B.md.
--
-- Parts: C0 the stored M1-A definition of admin_decide_dispute (the "old" for T-B6); T-B1 no obligation;
-- T-B2 an obligation with open and resolved holds, pending, completed and released refund authorizations,
-- a real ACH payout item, and an earlier appeal ticket left open; T-B3 no money side effect; T-B4 replay,
-- stale, key reuse and caught exceptions; T-B5 the copied blocker against public.money_payable itself;
-- T-B6 participant-visible output, old against new on equivalent fixtures; T-B7 permitted writers and no
-- client reader; T-B8 pins; T-B9 statement order. Two-connection lock behaviour is
-- scripts/m1b-dispute-context-concurrency.mjs.
--
-- "copied_lifecycle_blocker" is a copy of the first condition of public.money_payable. It is not payout
-- eligibility, and nothing here treats it as one. Every expected value is a literal written from the
-- fixture. Synthetic example.invalid users only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- ===================================================================================================
-- C0  admin_decide_dispute as it was before 20261216001000 (M1-A, 20261215001000), md5-checked, then
-- created as pg_temp.old_admin_decide_dispute for T-B6.
-- ===================================================================================================
create temp table old_defs(name text primary key, baseline text not null, def text not null);
insert into old_defs values ('admin_decide_dispute', 'dbc768aac3507351accce9fd5e0894fd', $old$CREATE OR REPLACE FUNCTION public.admin_decide_dispute(_dispute_id uuid, _request_key uuid, _expected_status dispute_status, _expected_version integer, _status dispute_status, _notes text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare d public.disputes; prior public.dispute_decisions; why text := btrim(coalesce(_notes, ''));
  cap uuid; decision uuid;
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
  -- M1-A (D-1): bind the homeowner's message to this decision. admin_resolve_dispute notifies the homeowner
  -- once; transition_job_status has no notice for 'resolved'.
  cap := private.audit_capture_begin('dispute_decisions');
  perform set_config('mercurius.dispute_key', _request_key::text, true);
  perform public.admin_resolve_dispute(_dispute_id, _status, why);
  perform set_config('mercurius.dispute_key', '', true);
  decision := (select x.id from public.dispute_decisions x where x.actor_id = auth.uid() and x.request_key = _request_key);
  perform private.audit_capture_end(cap, 'dispute_decisions', decision::text, 1, 1);
  select * into d from public.disputes where id = _dispute_id;
  return jsonb_build_object('dispute_id', d.id, 'status', d.status, 'resolution_version', d.resolution_version, 'replayed', false);
end $function$
$old$);
select is((select md5(def) = baseline from old_defs where name = 'admin_decide_dispute'), true, 'C0: the stored M1-A definition has its baseline md5');
select isnt(md5(pg_get_functiondef('public.admin_decide_dispute(uuid,uuid,dispute_status,integer,dispute_status,text)'::regprocedure)),
  'dbc768aac3507351accce9fd5e0894fd', 'C0: and the live definition is no longer it');
do $$ begin
  execute replace((select def from old_defs), 'CREATE OR REPLACE FUNCTION public.admin_decide_dispute(', 'CREATE FUNCTION pg_temp.old_admin_decide_dispute(');
end $$;

-- ===================================================================================================
-- Fixtures. Two finance admins: X (u 3) decides disputes and requests finance commands, Y (u 4) approves
-- them. A dispute world w is a homeowner H, a provider A with a user, a request disputed after completion
-- and one open dispute D. Worlds w (new definition) and w + 50 (old) are equivalent for T-B6.
-- ===================================================================================================
create function pg_temp.u(n integer) returns uuid language sql immutable as $$ select ('a1540000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.c(n integer) returns uuid language sql immutable as $$ select ('a1541000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.r(n integer) returns uuid language sql immutable as $$ select ('a1542000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.k(n integer) returns uuid language sql immutable as $$ select ('a1544000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.o(n integer) returns uuid language sql immutable as $$ select ('a1545000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.m(n integer) returns uuid language sql immutable as $$ select ('a1546000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.d(w integer) returns uuid language sql immutable as $$ select pg_temp.k(8000 + w) $$;

insert into auth.users(id, email) values (pg_temp.u(3), 'm1b-x@example.invalid'), (pg_temp.u(4), 'm1b-y@example.invalid');
delete from public.user_roles where user_id in (pg_temp.u(3), pg_temp.u(4));
insert into public.user_roles(user_id, role) values (pg_temp.u(3), 'admin'), (pg_temp.u(4), 'admin');
insert into public.money_authorities(user_id, granted_by, reason) values
  (pg_temp.u(3), pg_temp.u(4), 'Synthetic M1-B'), (pg_temp.u(4), pg_temp.u(3), 'Synthetic M1-B');

-- Runs `statement` as user `who` (role authenticated) and returns its text result.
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
create function pg_temp.err(statement text) returns text language plpgsql as $$
begin
  execute statement; return 'ok';
exception when others then return sqlstate;
end $$;
create function pg_temp.errm(statement text) returns text language plpgsql as $$
begin
  execute statement; return 'ok';
exception when others then return sqlstate || ' ' || sqlerrm;
end $$;
-- Y approves X's exact finance command (two-person review), as SQL 024.
create function pg_temp.approve(command jsonb) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', pg_temp.u(4))::text, true);
  perform public.money_approve_review(pg_temp.u(3), command, 'Synthetic second-person review');
  perform set_config('request.jwt.claims', '', true);
end $$;

create function pg_temp.people(w integer, provider_active boolean) returns void language plpgsql as $$
begin
  insert into auth.users(id, email) values (pg_temp.u(1000 + w), 'm1b-h-' || w || '@example.invalid'), (pg_temp.u(2000 + w), 'm1b-a-' || w || '@example.invalid');
  delete from public.user_roles where user_id = pg_temp.u(2000 + w);
  insert into public.user_roles(user_id, role) values (pg_temp.u(2000 + w), 'vendor');
  insert into public.contractors(id, user_id, name, is_active) values (pg_temp.c(1000 + w), pg_temp.u(2000 + w), 'Synthetic M1-B provider', provider_active);
end $$;
create function pg_temp.dispute(w integer) returns void language plpgsql as $$
begin
  update public.service_requests set status = 'disputed', disputed = true where id = pg_temp.r(w);
  insert into public.disputes(id, job_id, homeowner_id, vendor_id, reason, status)
    values (pg_temp.d(w), pg_temp.r(w), pg_temp.u(1000 + w), pg_temp.c(1000 + w), 'Synthetic M1-B dispute', 'open');
end $$;
-- A dispute world with no money record.
create function pg_temp.world(w integer) returns void language plpgsql as $$
begin
  perform pg_temp.people(w, true);
  insert into public.service_requests(id, customer_id, contractor_id, service_type, address, matching_status)
    values (pg_temp.r(w), pg_temp.u(1000 + w), pg_temp.c(1000 + w), 'Synthetic M1-B service', 'Synthetic address', 'matched');
  update public.service_requests set status = 'vendor_completed', vendor_completed_at = now() - interval '3 days' where id = pg_temp.r(w);
  perform pg_temp.dispute(w);
end $$;
-- An obligation (o w) carrying an open hold, a released hold, and pending, completed and released refund
-- authorizations, inserted as the database owner. M1-B reads these rows' IDs only.
create function pg_temp.money_items(w integer) returns void language plpgsql as $$
begin
  insert into public.money_obligations(id, service_request_id, customer_id, contractor_id)
    values (pg_temp.o(w), pg_temp.r(w), pg_temp.u(1000 + w), pg_temp.c(1000 + w));
  insert into public.money_holds(id, obligation_id, business_key, reason, actor, evidence) values
    (pg_temp.m(100 + w), pg_temp.o(w), 'm1b-hold-open-' || w, 'Synthetic M1-B hold', pg_temp.u(3), 'synthetic'),
    (pg_temp.m(200 + w), pg_temp.o(w), 'm1b-hold-released-' || w, 'Synthetic M1-B hold', pg_temp.u(3), 'synthetic');
  insert into public.money_hold_resolutions(hold_id, actor, reason, evidence) values (pg_temp.m(200 + w), pg_temp.u(3), 'Synthetic release', 'synthetic');
  insert into public.money_refund_authorizations(id, obligation_id, payment_id, service, tax, tip, business_key, created_by, approved_by, policy_evidence, reason)
    select pg_temp.m(n * 100 + w), pg_temp.o(w), 'pi_m1b_' || w, 1000, 0, 0, 'm1b-refund-' || n || '-' || w, pg_temp.u(3), pg_temp.u(4), 'synthetic', 'Synthetic M1-B refund'
    from unnest(array[3, 4, 5]) n;
  insert into public.money_webhook_events(event_id, event_type, payload, status, processed_at) values ('evt_m1b_' || w, 'refund', '{}', 'processed', now());
  insert into public.money_refunds(provider_ref, authorization_id, event_id) values ('re_m1b_done_' || w, pg_temp.m(400 + w), 'evt_m1b_' || w);
  insert into public.money_refund_attempts(authorization_id, payment_id, amount, idempotency_key, provider_reference, status)
    values (pg_temp.m(500 + w), 'pi_m1b_' || w, 1000, 'm1b-attempt-' || w, 're_m1b_failed_' || w, 'failed');
  insert into public.money_refund_readbacks(id, authorization_id, actor, found, provider_reference, provider_status)
    values (pg_temp.m(600 + w), pg_temp.m(500 + w), pg_temp.u(3), true, 're_m1b_failed_' || w, 'failed');
  insert into public.money_refund_releases(authorization_id, obligation_id, amount, failed_reference, readback_id, reason, evidence, requested_by, approved_by)
    values (pg_temp.m(500 + w), pg_temp.o(w), 1000, 're_m1b_failed_' || w, pg_temp.m(600 + w), 'Synthetic release', 'synthetic', pg_temp.u(3), pg_temp.u(4));
end $$;
-- A funded world, as SQL 024: an onboarded provider, a published two-person snapshot, captured payment,
-- homeowner confirmation 49 hours ago and a real ACH statement item; then the homeowner disputes.
create function pg_temp.terms() returns jsonb language sql as $$ select jsonb_build_object(
 'service',10000,'addons',0,'discount',0,'adjustment',0,'subtotal',10000,'tax',700,'tip',1000,'deposit',0,'total',11700,'currency','usd',
 'source_version','synthetic-offering-v1','policy_version','CFG-005','tax_evidence','synthetic-tax-decision','reason','Synthetic reviewed quote','expires_at',now()+interval '1 day') $$;
create function pg_temp.funded_world(w integer) returns void language plpgsql as $$
declare kind text; ob uuid; period date := date '2090-01-01' + w;
begin
  perform pg_temp.people(w, false);
  insert into public.vendor_applications(id, business_name, first_name, last_name, email, phone, contractor_id)
    values (pg_temp.m(900 + w), 'Synthetic M1-B provider', 'Test', 'Fixture', 'm1b-vendor-' || w || '@example.invalid', 'synthetic', pg_temp.c(1000 + w));
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', pg_temp.u(3))::text, true);
  perform public.vendor_begin_review(pg_temp.c(1000 + w),
    (select v.id from public.vendor_application_versions v where v.application_id = pg_temp.m(900 + w) order by v.revision desc limit 1));
  foreach kind in array array['identity','agreement','coverage','license','insurance','bank_authorization','profile_pricing','availability','test_notification'] loop
    perform public.vendor_record_evidence(pg_temp.c(1000 + w), kind, 'synthetic-rule', 'private-synthetic-' || kind, now() - interval '1 hour', now() + interval '1 year');
  end loop;
  perform public.vendor_decide_onboarding(pg_temp.c(1000 + w), 1, 'activate', 'Synthetic review', 'm1b-activate-' || w);
  perform set_config('request.jwt.claims', '', true);
  insert into public.service_requests(id, customer_id, contractor_id, service_type, address, matching_status)
    values (pg_temp.r(w), pg_temp.u(1000 + w), pg_temp.c(1000 + w), 'house-cleaning', 'Synthetic address', 'matched');
  perform pg_temp.approve(jsonb_build_object('operation', 'snapshot', 'request', pg_temp.r(w), 'terms', pg_temp.terms()));
  perform private.money_publish_snapshot(pg_temp.r(w), pg_temp.terms(), pg_temp.u(3), pg_temp.u(4));
  update public.money_obligations set captured = 11700 where service_request_id = pg_temp.r(w);
  update public.service_requests set status = 'vendor_completed', vendor_completed_at = now() - interval '4 days', photo_proof_urls = array['synthetic-proof']
    where id = pg_temp.r(w);
  update public.service_requests set status = 'completed', homeowner_confirmed_at = now() - interval '49 hours' where id = pg_temp.r(w);
  insert into public.money_lifecycle_confirmations(request_id, homeowner_id, contractor_id, confirmed_at)
    select id, customer_id, contractor_id, homeowner_confirmed_at from public.service_requests where id = pg_temp.r(w);
  ob := (select id from public.money_obligations where service_request_id = pg_temp.r(w));
  perform pg_temp.approve(jsonb_build_object('operation', 'ach', 'period', period, 'obligations', array[ob], 'bank_ref', 'private-form', 'reason', 'Synthetic M1-B ACH'));
  perform public.money_prepare_ach(period, array[ob], pg_temp.u(3), pg_temp.u(4), 'private-form', 'Synthetic M1-B ACH');
  perform pg_temp.dispute(w);
end $$;

-- Labels for money rows, independent of the world.
create function pg_temp.label(id uuid, w integer) returns text language sql stable as $$
  select case when id is null then null
    when id = (select o.id from public.money_obligations o where o.service_request_id = pg_temp.r(w)) then 'O'
    when id = pg_temp.m(100 + w) then 'hold-open' when id = pg_temp.m(200 + w) then 'hold-released'
    when id = pg_temp.m(300 + w) then 'refund-pending' when id = pg_temp.m(400 + w) then 'refund-completed'
    when id = pg_temp.m(500 + w) then 'refund-released'
    when id in (select i.id from public.money_ach_items i join public.money_obligations o on o.id = i.obligation_id where o.service_request_id = pg_temp.r(w)) then 'item'
    else 'other' end $$;

-- A decision by X on world w's dispute, through the new (or the old) definition. Returns the context row
-- of that decision: obl|holds|refunds|items|before|after, or "none". A failure is returned as a value.
create temp table rets(key integer primary key, w integer, result jsonb);
create function pg_temp.ctx(w integer, p_key integer) returns text language sql stable as $$
  select coalesce((select concat_ws('|',
      'obl=' || coalesce(pg_temp.label(x.obligation_id, w), '-'),
      'holds=' || coalesce((select string_agg(pg_temp.label(h, w), ',' order by pg_temp.label(h, w)) from unnest(x.open_hold_ids) h), ''),
      'refunds=' || coalesce((select string_agg(pg_temp.label(a, w), ',' order by pg_temp.label(a, w)) from unnest(x.pending_refund_authorization_ids) a), ''),
      'items=' || coalesce((select string_agg(pg_temp.label(i, w), ',' order by pg_temp.label(i, w)) from unnest(x.payout_item_ids) i), ''),
      'before=' || x.copied_lifecycle_blocker_before, 'after=' || x.copied_lifecycle_blocker_after)
    from private.dispute_decision_money_context x join public.dispute_decisions d on d.id = x.decision_id
    where d.request_key = pg_temp.k(p_key) and d.actor_id = pg_temp.u(3)), 'none') $$;
create function pg_temp.decide(w integer, p_key integer, from_status text, version integer, to_status text, old boolean default false)
returns text language plpgsql as $$
declare res text;
begin
  begin
    res := pg_temp.call(pg_temp.u(3), format('select %s(%L, %L, %L, %s, %L, ''Synthetic M1-B decision'')::text',
      case when old then 'pg_temp.old_admin_decide_dispute' else 'public.admin_decide_dispute' end,
      pg_temp.d(w), pg_temp.k(p_key), from_status, version, to_status));
  exception when others then
    return 'error ' || sqlstate || ' ' || sqlerrm;
  end;
  insert into rets values (p_key, w, res::jsonb) on conflict (key) do update set result = excluded.result;
  return pg_temp.ctx(w, p_key);
end $$;
create function pg_temp.contexts() returns bigint language sql stable as $$ select count(*) from private.dispute_decision_money_context $$;

-- Every money table's row count, and the content of the world's obligation (T-B3).
create function pg_temp.money_state(w integer) returns text language plpgsql as $$
declare t record; n bigint; out text := '';
begin
  for t in select c.relnamespace::regnamespace::text as s, c.relname from pg_class c
      where c.relkind = 'r' and c.relnamespace in ('public'::regnamespace, 'private'::regnamespace) and c.relname like 'money\_%' order by 1, 2 loop
    execute format('select count(*) from %I.%I', t.s, t.relname) into n;
    out := out || t.s || '.' || t.relname || '=' || n || ',';
  end loop;
  return out || 'obligation=' || coalesce((select md5(o::text) from public.money_obligations o where o.service_request_id = pg_temp.r(w)), '-');
end $$;

-- What participants can see of world w (T-B6), world IDs replaced by labels and every other ID by "ID".
create function pg_temp.norm(t text, w integer) returns text language sql immutable as $$
  select regexp_replace(regexp_replace(
    replace(replace(replace(replace(replace(t, pg_temp.r(w)::text, 'R'), pg_temp.u(1000 + w)::text, 'H'), pg_temp.u(2000 + w)::text, 'A'),
      pg_temp.c(1000 + w)::text, 'cA'), pg_temp.d(w)::text, 'D'),
    '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', 'ID', 'g'), '"ticket_number": "?[A-Za-z0-9-]+"?', '"ticket_number": N', 'g') $$;
create function pg_temp.reader(who uuid, fn text, job uuid) returns text language plpgsql as $$
begin
  return pg_temp.call(who, format('select public.%I(%L)::text', fn, job));
exception when others then return 'refused ' || sqlstate;
end $$;
create function pg_temp.view(w integer) returns text language sql as $$
  select pg_temp.norm(concat_ws(E'\n',
    'notifications: ' || coalesce((select string_agg(line, ' ; ' order by line collate "C") from (
      select concat_ws('~', case n.user_id when pg_temp.u(1000 + w) then 'H' when pg_temp.u(2000 + w) then 'A' else 'admin' end,
        n.type, n.severity, n.title, n.body, n.link, n.related_request_id::text, n.related_contractor_id::text, (n.read_at is null)::text) as line
      from public.notifications n where n.related_request_id = pg_temp.r(w)) x), ''),
    'events: ' || coalesce((select string_agg(line, ' ; ' order by line collate "C") from (
      select concat_ws('~', e.event_type::text, e.actor_id::text, e.metadata::text) as line from public.job_events e where e.job_id = pg_temp.r(w)) x), ''),
    'request: ' || (select concat_ws('~', s.status::text, s.disputed::text, s.needs_admin_review::text, s.dispute_resolution, s.contractor_id::text,
        s.matching_status, s.homeowner_confirmed_at::text, s.vendor_completed_at::text) from public.service_requests s where s.id = pg_temp.r(w)),
    'dispute: ' || (select concat_ws('~', d.status::text, d.resolution_notes, d.resolution_version::text, d.resolved_at::text) from public.disputes d where d.id = pg_temp.d(w)),
    'tickets: ' || coalesce((select string_agg(line, ' ; ' order by line collate "C") from (
      select concat_ws('~', t.user_id::text, t.subject, t.description, t.issue_type, t.status, t.next_action) as line
      from public.support_tickets t where t.job_id = pg_temp.r(w)::text) x), ''),
    'dispute_detail H: ' || pg_temp.reader(pg_temp.u(1000 + w), 'dispute_detail', pg_temp.r(w)),
    'dispute_detail A: ' || pg_temp.reader(pg_temp.u(2000 + w), 'dispute_detail', pg_temp.r(w))
  ), w) $$;
create function pg_temp.ret(p_key integer) returns text language sql stable as $$
  select pg_temp.norm((select result::text from rets where key = p_key), (select w from rets where key = p_key)) $$;
create function pg_temp.same(w integer, a integer, b integer) returns boolean language sql as $$
  select pg_temp.view(w) = pg_temp.view(w + 50) and pg_temp.ret(a) = pg_temp.ret(b) $$;

-- ===================================================================================================
-- T-B1  No obligation (the case today: payments are not active). Each admin decision records the job, no
-- obligation and empty arrays. Old-against-new twins run alongside (T-B6).
-- ===================================================================================================
select pg_temp.world(10); select pg_temp.world(60);
select is(pg_temp.decide(10, 101, 'open', 0, 'vendor_contacted'), 'obl=-|holds=|refunds=|items=|before=true|after=true',
  'T-B1 vendor_contacted, no obligation: blocker true before and after');
select is(pg_temp.decide(60, 151, 'open', 0, 'vendor_contacted', true), 'none', 'T-B6 the old definition writes no context');
select ok(pg_temp.same(10, 101, 151), 'T-B6 vendor_contacted, no obligation: participant views and returns equal, old against new');
select is(pg_temp.decide(10, 102, 'vendor_contacted', 0, 'escalated'), 'obl=-|holds=|refunds=|items=|before=true|after=true',
  'T-B1 an admin escalation is recorded too (every admin decision; appeals are out, B-1)');
select pg_temp.decide(60, 152, 'vendor_contacted', 0, 'escalated', true);
select ok(pg_temp.same(10, 102, 152), 'T-B6 escalated, no obligation: participant views and returns equal');
select is(pg_temp.decide(10, 103, 'escalated', 0, 'resolved'), 'obl=-|holds=|refunds=|items=|before=true|after=false',
  'T-B1 resolved, no obligation: blocker true before, false after');
select pg_temp.decide(60, 153, 'escalated', 0, 'resolved', true);
select ok(pg_temp.same(10, 103, 153), 'T-B6 resolved, no obligation: participant views and returns equal');
select is((select concat_ws('|', (x.dispute_id = pg_temp.d(10))::text, (x.job_id = pg_temp.r(10))::text, x.copied_from, x.context_version, (x.read_at is not null)::text)
    from private.dispute_decision_money_context x join public.dispute_decisions d on d.id = x.decision_id where d.request_key = pg_temp.k(103)),
  'true|true|public.money_payable lifecycle dispute/completion clause, md5 93afc272a3e52fc285a0410f9a041fa0|dispute-money-context-v1|true',
  'T-B1 the row names the dispute, the job, what was copied and the context version');
select is((select count(*)::int from private.dispute_decision_money_context x join public.dispute_decisions d on d.id = x.decision_id
    where d.dispute_id = pg_temp.d(10)), 3, 'T-B1 one context row per decision');

-- ===================================================================================================
-- T-B2  With money records. Only open items are listed: the open hold (not the released one), the pending
-- refund authorization (not the completed or released ones), and every payout item.
-- ===================================================================================================
select pg_temp.world(11); select pg_temp.money_items(11);
select pg_temp.world(61); select pg_temp.money_items(61);
select set_config('t.money11', pg_temp.money_state(11), true);
select is(pg_temp.decide(11, 111, 'open', 0, 'vendor_contacted'), 'obl=O|holds=hold-open|refunds=refund-pending|items=|before=true|after=true',
  'T-B2 vendor_contacted: the open hold and the pending refund authorization; true/true');
select is(pg_temp.money_state(11), current_setting('t.money11'), 'T-B3 vendor_contacted changed no money table and not the obligation');
select pg_temp.decide(61, 161, 'open', 0, 'vendor_contacted', true);
select ok(pg_temp.same(11, 111, 161), 'T-B6 vendor_contacted, with an obligation: participant views and returns equal');
select is(pg_temp.decide(11, 112, 'vendor_contacted', 0, 'resolved'), 'obl=O|holds=hold-open|refunds=refund-pending|items=|before=true|after=false',
  'T-B2 resolved: the same references; true/false');
select is(pg_temp.money_state(11), current_setting('t.money11'), 'T-B3 resolved changed no money table and not the obligation');
select pg_temp.decide(61, 162, 'vendor_contacted', 0, 'resolved', true);
select ok(pg_temp.same(11, 112, 162), 'T-B6 resolved, with an obligation: participant views and returns equal');

select pg_temp.funded_world(12); select pg_temp.funded_world(62);
select is((select count(*)::int from public.money_ach_items i join public.money_obligations o on o.id = i.obligation_id
    where o.service_request_id in (pg_temp.r(12), pg_temp.r(62))), 2, 'fixture: each funded world has one prepared ACH item');
select set_config('t.money12', pg_temp.money_state(12), true);
select set_config('t.journals', (select count(*) from public.money_journals)::text || '|' || (select count(*) from public.money_completion_evidence)::text, true);
select is(pg_temp.decide(12, 121, 'open', 0, 'resolved'), 'obl=O|holds=|refunds=|items=item|before=true|after=false',
  'T-B2 resolved on a job whose payout is already on a statement: the item is listed; true/false');
select is(pg_temp.money_state(12), current_setting('t.money12'), 'T-B3 the decision changed no money table and not the obligation');
select is((select count(*) from public.money_journals)::text || '|' || (select count(*) from public.money_completion_evidence)::text,
  current_setting('t.journals'), 'T-B3 no journal entry and no completion evidence written');
select pg_temp.decide(62, 171, 'open', 0, 'resolved', true);
select ok(pg_temp.same(12, 121, 171), 'T-B6 resolved, funded with a payout item: participant views and returns equal');

-- An earlier appeal ticket still open. Resolve (v1); the homeowner appeals (ticket T1); resolve (v2, which
-- resolves T1); the homeowner appeals again (T2); T1 is reopened (as SQL 024); resolve (v3) resolves T2 only.
create function pg_temp.appeal(w integer, reason text) returns void language sql as $$
  select pg_temp.call(pg_temp.u(1000 + w), format('select public.appeal_dispute_resolution(%L, %L)::text', pg_temp.d(w), reason)) $$;
create function pg_temp.appeal_world(w integer, base integer, old boolean) returns text language plpgsql as $$
declare a text; b text; c text;
begin
  a := pg_temp.decide(w, base + 1, 'open', 0, 'resolved', old);
  perform pg_temp.appeal(w, 'Synthetic M1-B appeal one');
  b := pg_temp.decide(w, base + 2, 'escalated', 1, 'resolved', old);
  perform pg_temp.appeal(w, 'Synthetic M1-B appeal two');
  update public.support_tickets set status = 'open' where id = (select ticket_id from public.dispute_appeals where dispute_id = pg_temp.d(w) and resolution_version = 1);
  c := pg_temp.decide(w, base + 3, 'escalated', 2, 'resolved', old);
  return a || E'\n' || b || E'\n' || c;
end $$;
select pg_temp.world(13); select pg_temp.world(63);
select is(pg_temp.appeal_world(13, 130, false),
  E'obl=-|holds=|refunds=|items=|before=true|after=false\nobl=-|holds=|refunds=|items=|before=true|after=false\nobl=-|holds=|refunds=|items=|before=true|after=true',
  'T-B2 appeals: resolved true/false; after the first appeal true/false; with the earlier appeal ticket still open true/true');
select is(pg_temp.appeal_world(63, 180, true), E'none\nnone\nnone', 'T-B6 the old definition writes no context on the appeal path');
select ok(pg_temp.same(13, 133, 183), 'T-B6 appeal path: participant views and the last returns equal');
select ok(pg_temp.ret(131) = pg_temp.ret(181) and pg_temp.ret(132) = pg_temp.ret(182), 'T-B6 appeal path: the earlier returns equal');
select is((select count(*)::int from private.dispute_decision_money_context x join public.dispute_decisions d on d.id = x.decision_id
    where d.dispute_id = pg_temp.d(13)), 3, 'T-B2 homeowner appeals write no context row (B-1: appeals out); three admin decisions, three rows');

-- ===================================================================================================
-- T-B4  Replay, stale, key reuse and caught exceptions leave no row.
-- ===================================================================================================
select set_config('t.contexts', pg_temp.contexts()::text, true);
-- Guarded, so a replay that tries to write a second context row fails here, by name.
create function pg_temp.replay(w integer, p_key integer) returns text language plpgsql as $$
begin
  return pg_temp.call(pg_temp.u(3), format('select (public.admin_decide_dispute(%L, %L, ''escalated'', 0, ''resolved'', ''Synthetic M1-B decision'')->>''replayed'')',
    pg_temp.d(w), pg_temp.k(p_key)));
exception when others then return 'error ' || sqlstate || ' ' || sqlerrm;
end $$;
select is(pg_temp.replay(10, 103), 'true', 'T-B4 replay with the same key returns the recorded decision');
select is(pg_temp.contexts()::text, current_setting('t.contexts'), 'T-B4 a replay writes no context row');
select pg_temp.world(14);
select is(pg_temp.decide(14, 141, 'open', 3, 'vendor_contacted'), 'error 40001 This dispute changed since you opened it. Reload and try again',
  'T-B4 a stale decision is refused as before');
select is(pg_temp.decide(10, 103, 'escalated', 0, 'vendor_contacted'), 'error 22023 This request key was already used for a different decision',
  'T-B4 reusing a key for a different decision is refused as before');
select is(pg_temp.contexts()::text, current_setting('t.contexts'), 'T-B4 neither writes a context row');
-- A fault after the context row is written: the caller's subtransaction undoes the decision with it.
create function pg_temp.fault() returns trigger language plpgsql as $$ begin raise exception 'synthetic M1-B fault'; end $$;
create trigger m1b_fault after insert on private.dispute_decision_money_context for each row execute function pg_temp.fault();
select set_config('t.notes', (select count(*) from public.notifications)::text, true);
select set_config('t.sessions', (select count(*) from private.audit_capture_sessions)::text, true);
select is(pg_temp.decide(14, 142, 'open', 0, 'resolved'), 'error P0001 synthetic M1-B fault', 'T-B4 a fault on the context insert fails the command');
drop trigger m1b_fault on private.dispute_decision_money_context;
select is(concat_ws('|', pg_temp.contexts()::text, (select count(*) from public.dispute_decisions where dispute_id = pg_temp.d(14)),
    (select status::text from public.disputes where id = pg_temp.d(14)), (select status::text || '/' || disputed from public.service_requests where id = pg_temp.r(14)),
    (select count(*) from public.notifications)::text, (select count(*) from private.audit_capture_sessions)::text),
  concat_ws('|', current_setting('t.contexts'), '0', 'open', 'disputed/true', current_setting('t.notes'), current_setting('t.sessions')),
  'T-B4 caught: no context, decision, status change, message or capture remains');
-- An exception after a successful decision, caught by the caller.
create function pg_temp.then_fail(w integer, p_key integer) returns text language plpgsql as $$
begin
  begin
    perform pg_temp.call(pg_temp.u(3), format('select public.admin_decide_dispute(%L, %L, ''open'', 0, ''resolved'', ''Synthetic M1-B decision'')::text',
      pg_temp.d(w), pg_temp.k(p_key)));
    if pg_temp.ctx(w, p_key) = 'none' then return 'no context inside'; end if;
    raise exception 'synthetic M1-B caller failure';
  exception when others then
    return sqlerrm;
  end;
end $$;
select is(pg_temp.then_fail(14, 143), 'synthetic M1-B caller failure', 'T-B4 the context row existed inside the caller''s block, then its exception was caught');
select is(pg_temp.contexts()::text || '|' || pg_temp.ctx(14, 143), current_setting('t.contexts') || '|none', 'T-B4 and the row was rolled back with the decision');
select is(pg_temp.decide(14, 144, 'open', 0, 'resolved'), 'obl=-|holds=|refunds=|items=|before=true|after=false', 'T-B4 the outer transaction then decides normally');
set constraints all immediate;
set constraints all deferred;
select pass('T-B4 the M1-A commit check is satisfied after the caught failures');

-- ===================================================================================================
-- T-B5  Equivalence: private.dispute_lifecycle_blocker is true exactly when public.money_payable raises
-- "Lifecycle dispute or completion hold". World 40 has an obligation whose lifecycle confirmation is
-- valid, so money_payable reaches its lifecycle clause; every call runs in a subtransaction that is
-- rolled back. Fixture states are set as the owner with service_requests' user triggers off (restored).
-- ===================================================================================================
select pg_temp.people(40, true); select pg_temp.people(41, true);
insert into public.service_requests(id, customer_id, contractor_id, service_type, address, matching_status)
  select pg_temp.r(n), pg_temp.u(1000 + n), pg_temp.c(1000 + n), 'Synthetic M1-B service', 'Synthetic address', 'matched' from unnest(array[40, 41]) n;
update public.service_requests set status = 'vendor_completed', vendor_completed_at = now() - interval '4 days' where id in (pg_temp.r(40), pg_temp.r(41));
update public.service_requests set status = 'completed', homeowner_confirmed_at = now() - interval '50 hours' where id in (pg_temp.r(40), pg_temp.r(41));
insert into public.money_obligations(id, service_request_id, customer_id, contractor_id) values (pg_temp.o(40), pg_temp.r(40), pg_temp.u(1040), pg_temp.c(1040));
insert into public.money_lifecycle_confirmations(request_id, homeowner_id, contractor_id, confirmed_at)
  select id, customer_id, contractor_id, homeowner_confirmed_at from public.service_requests where id = pg_temp.r(40);
create function pg_temp.payable_says() returns text language plpgsql as $$
declare m text;
begin
  begin
    perform public.money_payable(pg_temp.o(40));
    raise exception 'm1b probe: no exception';
  exception when others then m := sqlerrm;
  end;
  return case when m = 'Lifecycle dispute or completion hold' then 'hold' else 'other' end;
end $$;
-- One state: the helper's answer, money_payable's answer, and whether they agree.
create function pg_temp.matrix() returns text language sql as $$
  select private.dispute_lifecycle_blocker(pg_temp.r(40))::text || '/' || pg_temp.payable_says() $$;
select set_config('t.evidence', (select count(*) from public.money_completion_evidence)::text, true);
alter table public.service_requests disable trigger user;
create function pg_temp.status_sweep() returns text language plpgsql as $$
declare s public.request_status; out text := '';
begin
  for s in select unnest(enum_range(null::public.request_status)) loop
    update public.service_requests set status = s, disputed = false where id = pg_temp.r(40);
    out := out || s::text || '=' || pg_temp.matrix() || ',';
  end loop;
  update public.service_requests set status = 'completed' where id = pg_temp.r(40);
  return out;
end $$;
select is(pg_temp.status_sweep(),
  'pending=true/hold,matched=true/hold,quoted=true/hold,scheduled=true/hold,in_progress=true/hold,pending_review=true/hold,'
  || 'completed=false/other,cancelled=true/hold,vendor_completed=true/hold,homeowner_confirmed=false/other,disputed=true/hold,'
  || 'resolved=false/other,review_requested=false/other,reviewed=false/other,closed=false/other,',
  'T-B5 every request status, no dispute: the helper is true exactly when money_payable holds (the completed set)');
select is(pg_temp.matrix(), 'false/other', 'T-B5 all clear: false, and money_payable does not hold for the lifecycle');
update public.service_requests set disputed = true where id = pg_temp.r(40);
select is(pg_temp.matrix(), 'true/hold', 'T-B5 the disputed flag: true/hold');
update public.service_requests set disputed = false where id = pg_temp.r(40);
insert into public.disputes(id, job_id, homeowner_id, vendor_id, reason, status)
  values (pg_temp.d(40), pg_temp.r(40), pg_temp.u(1040), pg_temp.c(1040), 'Synthetic M1-B dispute', 'open');
create function pg_temp.dispute_sweep() returns text language plpgsql as $$
declare s public.dispute_status; out text := '';
begin
  for s in select unnest(enum_range(null::public.dispute_status)) loop
    update public.disputes set status = s where id = pg_temp.d(40);
    out := out || s::text || '=' || pg_temp.matrix() || ',';
  end loop;
  return out;
end $$;
select is(pg_temp.dispute_sweep(), 'open=true/hold,vendor_contacted=true/hold,resolved=false/other,escalated=true/hold,',
  'T-B5 a dispute on the job in each status: only resolved clears it');
update public.disputes set status = 'resolved', resolution_notes = 'Synthetic resolution', resolution_version = 1 where id = pg_temp.d(40);
select pg_temp.call(pg_temp.u(1040), format('select public.appeal_dispute_resolution(%L, ''Synthetic M1-B appeal'')::text', pg_temp.d(40)));
update public.disputes set status = 'resolved' where id = pg_temp.d(40);
update public.service_requests set disputed = false where id = pg_temp.r(40);
select is(pg_temp.matrix(), 'true/hold', 'T-B5 a resolved dispute with an open appeal ticket: true/hold');
update public.support_tickets set status = 'resolved' where id = (select ticket_id from public.dispute_appeals where dispute_id = pg_temp.d(40));
select is(pg_temp.matrix(), 'false/other', 'T-B5 the appeal ticket resolved: false/other');
-- Another job's unresolved dispute and open appeal do not count.
insert into public.disputes(id, job_id, homeowner_id, vendor_id, reason, status, resolution_notes, resolution_version)
  values (pg_temp.d(41), pg_temp.r(41), pg_temp.u(1041), pg_temp.c(1041), 'Synthetic M1-B dispute', 'resolved', 'Synthetic resolution', 1);
select pg_temp.call(pg_temp.u(1041), format('select public.appeal_dispute_resolution(%L, ''Synthetic M1-B appeal'')::text', pg_temp.d(41)));
select is(pg_temp.matrix(), 'false/other', 'T-B5 another job''s escalated dispute and open appeal ticket: false/other');
select is(private.dispute_lifecycle_blocker(pg_temp.r(41)), true, 'T-B5 (and they do count for that job)');
select is(private.dispute_lifecycle_blocker(pg_temp.k(1)), null, 'T-B5 an unknown job gives null (admin_decide_dispute only asks about a locked, existing job)');
alter table public.service_requests enable trigger user;
select is((select count(*) from public.money_completion_evidence)::text, current_setting('t.evidence'), 'T-B5 every money_payable probe was rolled back');

-- ===================================================================================================
-- T-B7  Permitted writers (exact sets, comments stripped, pg_temp excluded) and no client reader.
-- ===================================================================================================
create function pg_temp.src(t text) returns text language sql immutable as $$
  select regexp_replace(regexp_replace(t, '/\*.*?\*/', '', 'g'), '--[^\n]*', '', 'g') $$;
create function pg_temp.refs(pattern text) returns text language sql stable as $$
  select coalesce(string_agg(n.nspname || '.' || p.proname, ',' order by n.nspname || '.' || p.proname collate "C"), '')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname !~ '^pg_' and n.nspname <> 'information_schema' and p.prokind in ('f', 'p') and pg_temp.src(p.prosrc) ~* pattern $$;
select is(pg_temp.refs('insert\s+into\s+private\.dispute_decision_money_context\M'), 'public.admin_decide_dispute', 'T-B7 W the only writer of the context');
select is(pg_temp.refs('(update|delete\s+from|truncate)\s+(table\s+)?private\.dispute_decision_money_context\M'), '', 'T-B7 W nothing updates, deletes or truncates it');
select is(pg_temp.refs('private\.dispute_decision_money_context\M'), 'public.admin_decide_dispute', 'T-B7 W every function that references the table');
select is(pg_temp.refs('dispute_lifecycle_blocker\s*\('), 'public.admin_decide_dispute', 'T-B7 W the only caller of the copied blocker');
select is((select string_agg(t.tgname || ':' || p.proname || ':' || t.tgenabled::text, ',' order by t.tgname collate "C")
    from pg_trigger t join pg_proc p on p.oid = t.tgfoid where t.tgrelid = 'private.dispute_decision_money_context'::regclass and not t.tgisinternal),
  'dispute_money_context_append_only:refuse_history_change:O,dispute_money_context_no_truncate:refuse_history_change:O', 'T-B7 W the table''s triggers, exactly');
-- N-1  The table: owner-only grants, RLS on, no policies, a direct read refused to every client role.
select is((select relacl::text || '/' || relrowsecurity::text from pg_class where oid = 'private.dispute_decision_money_context'::regclass),
  '{postgres=arwdDxtm/postgres}/true', 'T-B7 N-1 owner-only grants and RLS on');
select is((select count(*)::int from pg_policies where schemaname = 'private' and tablename = 'dispute_decision_money_context'), 0, 'T-B7 N-1 no policies');
create function pg_temp.as_role(r text, statement text) returns text language plpgsql as $$
begin
  execute format('set local role %I', r); execute statement; reset role; return 'ok';
exception when others then reset role; return sqlstate;
end $$;
select is(string_agg(x, ',' order by x), '42501,42501,42501,42501,42501', 'T-B7 N-1 a direct SELECT is refused to anon, service_role, and homeowner, provider and admin sessions')
from (select pg_temp.as_role(r, 'select count(*) from private.dispute_decision_money_context') x from unnest(array['anon', 'service_role']) r
  union all select pg_temp.err(format('select pg_temp.call(%L, %L)', who, 'select count(*)::text from private.dispute_decision_money_context'))
    from unnest(array[pg_temp.u(1010), pg_temp.u(2010), pg_temp.u(3)]) who) q;
-- N-2  The helper: owner-only execute, refused to every client role.
select is((select proacl::text from pg_proc where oid = 'private.dispute_lifecycle_blocker(uuid)'::regprocedure), '{postgres=X/postgres}', 'T-B7 N-2 the helper is executable by the owner only');
select is(string_agg(x, ',' order by x), '42501,42501,42501', 'T-B7 N-2 a direct call is refused to anon, authenticated and service_role')
from (select pg_temp.as_role(r, format('select private.dispute_lifecycle_blocker(%L)', pg_temp.r(10))) x from unnest(array['anon', 'authenticated', 'service_role']) r) q;
-- N-3..N-5
select is((select count(*)::int from pg_depend d join pg_rewrite w on w.oid = d.objid where d.classid = 'pg_rewrite'::regclass
    and d.refobjid = 'private.dispute_decision_money_context'::regclass), 0, 'T-B7 N-3 no view or materialized view reads the table');
select is((select count(*)::int from pg_publication_tables where schemaname = 'private' and tablename = 'dispute_decision_money_context')
  + (select count(*)::int from pg_publication where puballtables), 0, 'T-B7 N-4 no publication carries it, and none is FOR ALL TABLES');
select is((select count(*)::int from pg_constraint k join pg_class c on c.oid = k.conrelid where k.contype = 'f'
    and k.confrelid = 'private.dispute_decision_money_context'::regclass), 0, 'T-B7 N-5 no foreign key points at it');
-- N-6  The command returns the same type, and its only new errors are fixed texts with no value in them: M1-B's
-- context check and the isolation guard of 20261217001000 (SQL 145).
select is(pg_get_function_result('public.admin_decide_dispute(uuid,uuid,dispute_status,integer,dispute_status,text)'::regprocedure),
  (select pg_get_function_result(p.oid) from pg_proc p where p.proname = 'old_admin_decide_dispute' and p.pronamespace = pg_my_temp_schema()),
  'T-B7 N-6 admin_decide_dispute returns the same type as before');
select is((select string_agg(m[1], E'\n' order by m[1]) from regexp_matches(
      (select prosrc from pg_proc where oid = 'public.admin_decide_dispute(uuid,uuid,dispute_status,integer,dispute_status,text)'::regprocedure),
      'raise exception ''([^'']*)''', 'g') m
    where m[1] not in (select n[1] from pg_proc p, regexp_matches(p.prosrc, 'raise exception ''([^'']*)''', 'g') n
      where p.proname = 'old_admin_decide_dispute' and p.pronamespace = pg_my_temp_schema())),
  E'Deciding a dispute requires READ COMMITTED isolation\ndispute money context changed during the decision',
  'T-B7 N-6 the only new error texts, fixed, with no ID or amount in them');
-- N-7  The reader check: no other function executable by anon or authenticated touches the context or the helper.
select is((select coalesce(string_agg(n.nspname || '.' || p.proname, ',' order by n.nspname || '.' || p.proname collate "C"), '') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname !~ '^pg_' and n.nspname <> 'information_schema' and p.prokind in ('f', 'p')
      and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))
      and pg_temp.src(p.prosrc) ~* 'private\.dispute_decision_money_context\M|dispute_lifecycle_blocker\s*\('
      and n.nspname || '.' || p.proname <> 'public.admin_decide_dispute'), '',
  'T-B7 N-7 no other client-executable function reads the context or calls the helper');
select is((select string_agg(x, ',' order by x) from (select pg_temp.err(format(s, 'private.dispute_decision_money_context')) x
    from unnest(array['update %s set job_id = job_id', 'delete from %s', 'truncate %s']) s) q), '42501,42501,42501',
  'T-B7 UPDATE, DELETE and TRUNCATE are refused, as the owner too');

-- ===================================================================================================
-- T-B8  Pins.
-- ===================================================================================================
select is((select md5(pg_get_functiondef(p.oid)) || '|' || p.proacl::text from pg_proc p
    where p.oid = 'public.admin_decide_dispute(uuid,uuid,dispute_status,integer,dispute_status,text)'::regprocedure),
  -- 20261217001000 (isolation guard) restates it; SQL 145 checks that only the guard differs from M1-B's c6670054….
  '1c34dbd5d68f92c5b7a9696240dbb31c|{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}',
  'T-B8 admin_decide_dispute matches the reviewed migrations; grants unchanged');
select is(md5(pg_get_functiondef('private.dispute_lifecycle_blocker(uuid)'::regprocedure)), 'c1d9e85184a991ed86519a7b763a844b', 'T-B8 the copied blocker matches the reviewed migration');
select is((select string_agg(p.oid::regprocedure::text || '=' || md5(pg_get_functiondef(p.oid)), E'\n' order by p.oid::regprocedure::text collate "C") from pg_proc p
    where p.oid in ('public.money_payable(uuid)'::regprocedure, 'public.admin_resolve_dispute(uuid,public.dispute_status,text)'::regprocedure,
      'private.dispute_record_decision()'::regprocedure)),
  E'admin_resolve_dispute(uuid,dispute_status,text)=c5572fbd1c5ffae7bb79cfbd23b36011\n'
  || E'money_payable(uuid)=93afc272a3e52fc285a0410f9a041fa0\n'
  || E'private.dispute_record_decision()=57fc2f7146dd3434090878add8ee90f3',
  'T-B8 public.money_payable (the copied source), admin_resolve_dispute and dispute_record_decision are unchanged');
-- The writers whose lock order plan §4.2 and record §4 trace. If one changes, the lock analysis and the
-- concurrency script must be revisited. Revisited for TRACE-172 b (20261220001000: money_process_event
-- routes plan events, money_authorize_refund sums refunds per obligation; locks unchanged) in
-- docs/agent/PLAN-CHECKOUT-LOCK-ORDER.md. Revisited again for #376 (20270111001000: money_operator_execute_review
-- gains the price branch) in docs/agent/PRICE-PUBLICATION-LOCK-ORDER.md.
select is((select count(*)::text || '|' || md5(string_agg(pg_get_functiondef(p.oid), E'\n' order by n.nspname, p.proname, pg_get_function_identity_arguments(p.oid)))
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where (n.nspname, p.proname) in (
    ('public','money_place_hold'), ('public','money_resolve_hold'), ('public','money_authorize_refund'), ('public','money_release_refund'),
    ('public','money_release_late_refund'), ('public','money_operator_execute_review'), ('public','money_publish_snapshot'), ('public','money_prepare_ach'),
    ('public','money_authorize_cancellation_refund'), ('public','money_operator_place_hold'), ('public','money_operator_release_hold'),
    ('public','money_process_event'), ('private','money_lock_lifecycle'), ('private','money_lock_dispute_write'))),
  '14|b5131489b34dd38ef3189d4faf694d71', 'T-B8 drift guard: the traced money writers and lock helpers (14 functions) are unchanged');
select is((select count(*)::text || '|' || md5(string_agg(pg_get_functiondef(p.oid), E'\n' order by p.proname, pg_get_function_identity_arguments(p.oid)))
  from pg_proc p where p.pronamespace = 'private'::regnamespace and p.proname in ('offer_next_for_request_internal', 'create_job_offer_internal',
    'find_eligible_packages_core', 'find_eligible_packages_with_answers', 'find_eligible_packages_without_onboarding', 'vendor_matching_eligible',
    'one_time_offer_basis', 'fallback_permitted', 'replacement_search_closed', 'matching_version', 'ranking_version')),
  '11|4d495843117f4e713bd914acb55d589c', 'T-B8 the matcher definition pin (11 functions) is unchanged');
-- Copied from scripts/promotion-money-fingerprint.sql (as SQL 142 H and 143 T-A12): M1-B restates no money function.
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
  '61|eb3f9702d45f9f22e61f6a7da17349c4', 'T-B8 the promotion-money fingerprint is unchanged (61 functions)');

-- ===================================================================================================
-- T-B9  Statement order in admin_decide_dispute (plan §4.2): the replay and stale returns come before any
-- M1-B lock; L1 < L2 < L3 < L4 (FOR SHARE, B-5) < S1 < admin_resolve_dispute < S2 < S3 < the row.
-- ===================================================================================================
create function pg_temp.at_(needle text) returns integer language sql stable as $$
  select strpos(pg_temp.src((select prosrc from pg_proc where oid = 'public.admin_decide_dispute(uuid,uuid,dispute_status,integer,dispute_status,text)'::regprocedure)), needle) $$;
select is((select string_agg((pg_temp.at_(a) > 0 and pg_temp.at_(a) < pg_temp.at_(b))::text, ',' order by n) from (values
    (1, 'pg_advisory_xact_lock(hashtextextended(d.job_id::text, 0))', 'from public.disputes where id = _dispute_id for update'),
    (2, 'from public.disputes where id = _dispute_id for update', '''replayed'', true'),
    (3, '''replayed'', true', 'This dispute changed since you opened it'),
    (4, 'This dispute changed since you opened it', 'from public.service_requests where id = d.job_id for update'),
    (5, 'from public.service_requests where id = d.job_id for update', 'from public.money_obligations where service_request_id = d.job_id for share'),
    (6, 'from public.money_obligations where service_request_id = d.job_id for share', 'obl := '),
    (7, 'blocker_before := ', 'perform public.admin_resolve_dispute('),
    (8, 'perform public.admin_resolve_dispute(', 'blocker_after := '),
    (9, 'blocker_after := ', 'dispute money context changed during the decision'),
    (10, 'dispute money context changed during the decision', 'insert into private.dispute_decision_money_context')) v(n, a, b)),
  'true,true,true,true,true,true,true,true,true,true', 'T-B9 the M1-B statements run in the planned order, after the replay and stale checks');
select is(pg_temp.at_('from public.money_obligations where service_request_id = d.job_id for update'), 0, 'T-B9 L4 is a share lock, not FOR UPDATE (B-5)');

select * from finish();
rollback;
