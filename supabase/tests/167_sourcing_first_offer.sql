-- Phase 9 (TRACE-196, DEC-2026-105, #332): requests awaiting a first offer in the sourcing queue
-- (20270108001000). Rules: governance/PHASE-7-SOURCING-QUEUE-PLAN-7-5G-2.md X-2 and section 14.
--
-- Requests are saved through public.submit_service_requests as the signed-in homeowner, and moved by the
-- real matching, offer, answer, release, cancellation and deposit-review commands. States no live command
-- leaves on their own (N group) are written as the owner in replica mode, each differing from a listed
-- control row in one condition only. One transaction has one now(). Synthetic data only.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Users: 1 homeowner, 3 provider A, 4 provider B, 5 admin.
insert into auth.users(id, email, email_confirmed_at) select ('16700000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
  'first-offer-' || n || '@example.invalid', now() from unnest(array[1, 3, 4, 5]) n;
delete from public.user_roles where user_id in (select ('16700000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid from unnest(array[3, 4, 5]) n);
insert into public.user_roles(user_id, role) values ('16700000-0000-4000-8000-000000000003', 'vendor'),
  ('16700000-0000-4000-8000-000000000004', 'vendor'), ('16700000-0000-4000-8000-000000000005', 'admin');
insert into public.service_categories(id, name) values ('p9-cat', 'P9 synthetic');
insert into public.services_catalog(id, name, category_id, one_time_price, weekly_price, monthly_price, default_frequency, available_frequencies, is_active, pricing_mode) values
  ('p9-fixed', 'P9 fixed', 'p9-cat', 60, 40, 120, 'one-time', '{one-time,weekly,monthly}', true, 'fixed'),
  ('p9-quote', 'P9 quote', 'p9-cat', 60, 40, 120, 'one-time', '{one-time,weekly,monthly}', true, 'custom_quote');
-- ZIPs: 00167 A and B; 00168 A only; 00169 A only, until A stops serving it (E2).
insert into public.coverage_areas(zip_code, city, is_active, has_waitlist) select z, 'Synthetic', true, false from unnest(array['00167', '00168', '00169']) z;
insert into private.r0_lee_zips select z from unnest(array['00167', '00168', '00169']) z;
insert into private.r0_trial_admissions(homeowner_id, zip_code, service_id, granted_by)
  select '16700000-0000-4000-8000-000000000001', z, s, '16700000-0000-4000-8000-000000000005'
  from unnest(array['00167', '00168', '00169']) z, unnest(array['p9-fixed', 'p9-quote']) s;
insert into public.contractors(id, user_id, name, is_active, marketing_enabled) values
  ('16710000-0000-4000-8000-000000000001', '16700000-0000-4000-8000-000000000003', 'P9 provider A', true, true),
  ('16710000-0000-4000-8000-000000000002', '16700000-0000-4000-8000-000000000004', 'P9 provider B', true, true);
insert into public.contractor_service_zips(contractor_id, zip_code) values ('16710000-0000-4000-8000-000000000001', '00167'),
  ('16710000-0000-4000-8000-000000000002', '00167'), ('16710000-0000-4000-8000-000000000001', '00168'),
  ('16710000-0000-4000-8000-000000000001', '00169');
-- A: fixed (1), custom quote (2), deposit quote (3). B: custom quote (4).
insert into public.vendor_packages(id, contractor_id, service_id, name, pricing_mode, default_frequency, is_active, needs_review) values
  ('16720000-0000-4000-8000-000000000001', '16710000-0000-4000-8000-000000000001', 'p9-fixed', 'P9 fixed', 'fixed', 'one-time', true, false),
  ('16720000-0000-4000-8000-000000000002', '16710000-0000-4000-8000-000000000001', 'p9-quote', 'P9 quote A', 'custom_quote', 'one-time', true, false),
  ('16720000-0000-4000-8000-000000000003', '16710000-0000-4000-8000-000000000001', 'p9-quote', 'P9 deposit A', 'deposit_quote', 'one-time', true, false),
  ('16720000-0000-4000-8000-000000000004', '16710000-0000-4000-8000-000000000002', 'p9-quote', 'P9 quote B', 'custom_quote', 'one-time', true, false);
-- The deposit offering states an amount. Without one the review item depends on pricing_mode alone, and any
-- offer rewrites that to 'custom_quote' (create_job_offer_internal, unchanged here): see the record, F-1.
update public.vendor_packages set deposit_amount = 20 where id = '16720000-0000-4000-8000-000000000003';
insert into public.package_tiers(id, package_id, name, price, frequency, sort_order, rule_conditions) values
  ('16730000-0000-4000-8000-000000000001', '16720000-0000-4000-8000-000000000001', 'One time', 60, 'one-time', 0, '[]');

create temp table fx(key text primary key, id uuid);
create function pg_temp.u(n integer) returns uuid language sql immutable as $$ select ('16700000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.c(n integer) returns uuid language sql immutable as $$ select ('16710000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.pkg(n integer) returns uuid language sql immutable as $$ select ('16720000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.k(n integer) returns uuid language sql immutable as $$ select ('16740000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.id(k text) returns uuid language sql as $$ select id from fx where key = k $$;
create function pg_temp.call(who integer, statement text) returns text language plpgsql as $$
declare result text;
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', pg_temp.u(who))::text, true);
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
create function pg_temp.submit(key text, zip text, selection jsonb) returns jsonb language sql as $$
  select pg_temp.call(1, format('select public.submit_service_requests(%L, %L::jsonb)::text', 'p9-synthetic-key-' || key, jsonb_build_object(
    'location', jsonb_build_object('address', '1 Synthetic Way', 'city', 'Synthetic', 'state', 'FL', 'zip_code', zip),
    'preferred_time', 'Synthetic window', 'selections', jsonb_build_array(selection))))::jsonb $$;
create function pg_temp.quote_sel(package integer default null) returns jsonb language sql as $$
  select jsonb_strip_nulls(jsonb_build_object('service_id', 'p9-quote', 'frequency', 'one-time', 'package_id', pg_temp.pkg(package),
    'expected', jsonb_build_object('pricing_mode', 'quote'))) $$;
create function pg_temp.fixed_sel() returns jsonb language sql as $$
  select jsonb_build_object('service_id', 'p9-fixed', 'frequency', 'one-time', 'package_id', pg_temp.pkg(1),
    'tier_id', '16730000-0000-4000-8000-000000000001', 'preferred_contractor_id', pg_temp.c(1),
    'expected', jsonb_build_object('pricing_mode', 'fixed', 'total', 60)) $$;
create function pg_temp.save(key text, zip text, selection jsonb) returns void language sql as $$
  insert into fx select key, (pg_temp.submit(key, zip, selection) #>> '{requests,0,request_id}')::uuid $$;
create function pg_temp.items(k text) returns table(kind text, related_event text, related_event_at timestamptz, plan_visit boolean, offer_terms_block boolean)
language sql as $$
  select i->>'kind', i->>'related_event', (i->>'related_event_at')::timestamptz, (i->>'plan_visit')::boolean, (i->>'offer_terms_block')::boolean
  from jsonb_array_elements(pg_temp.call(5, 'select public.admin_sourcing_queue()::text')::jsonb->'items') i where (i->>'request_id')::uuid = pg_temp.id(k) $$;
-- Every kind listed for the request, in one string: 'none', or 'a' for one entry, or 'a,b' for two.
create function pg_temp.kinds(k text) returns text language sql as $$ select coalesce(string_agg(kind, ',' order by kind), 'none') from pg_temp.items(k) $$;
create function pg_temp.others(k text) returns text language sql as $$
  select coalesce(string_agg(i->>'kind', ',' order by i->>'kind'), 'none')
  from jsonb_array_elements(pg_temp.call(5, 'select public.admin_offer_terms_queue()::text')::jsonb->'items') i where (i->>'request_id')::uuid = pg_temp.id(k) $$;
create function pg_temp.quotes(k text) returns text language sql as $$
  select coalesce(string_agg(i->>'kind', ',' order by i->>'kind'), 'none')
  from jsonb_array_elements(pg_temp.call(5, 'select public.admin_quote_queue()::text')::jsonb->'items') i where (i->>'request_id')::uuid = pg_temp.id(k) $$;
create function pg_temp.state(k text) returns text language sql as $$ select status || '/' || matching_status from public.service_requests where id = pg_temp.id(k) $$;
create function pg_temp.match(k text) returns text language sql as $$ select pg_temp.call(1, format('select public.offer_next_for_request(%L)::text', pg_temp.id(k))) $$;
create function pg_temp.answer(who integer, k text, how text) returns text language sql as $$
  select pg_temp.call(who, case how when 'decline' then format('select public.vendor_decline_job(%L, ''Synthetic decline'')::text', pg_temp.id(k))
    else format('select public.vendor_accept_job(%L)::text', pg_temp.id(k)) end) $$;

-- E Entry -----------------------------------------------------------------------------------------
select pg_temp.save('quote', '00167', pg_temp.quote_sel());
select pg_temp.save('fixed', '00167', pg_temp.fixed_sel());
select pg_temp.save('nobody', '00169', pg_temp.quote_sel());
-- Submission refuses a request nobody can serve, so the provider stops serving the ZIP after it is saved.
delete from public.contractor_service_zips where zip_code = '00169';
select is((select count(*)::int from fx where id is not null), 3, 'E0 the submission command saved each request');
select is((select array_agg(pg_temp.state(key) order by key) from fx), array['pending/awaiting_match', 'pending/awaiting_match', 'pending/awaiting_match'],
  'E0 each is saved pending and awaiting_match, matching never started');
select results_eq(format('select * from pg_temp.items(%L)', k), $$values ('awaiting_first_offer', 'request_created', now(), false, false)$$,
  format('E1 the %s request is listed once, at once, with its creation time and no flags', k)) from unnest(array['quote', 'fixed']) k;
select is(pg_temp.kinds('nobody'), 'awaiting_first_offer', 'E2 a request with no eligible provider is listed: eligibility is not checked');
select is((select count(*)::int from private.find_eligible_packages_core(pg_temp.id('nobody'))), 0, 'E2 that request really has no eligible provider');
select is(pg_temp.submit('quote', '00167', pg_temp.quote_sel())->>'reused', 'true', 'E3 the same submission again is a replay');
select is(pg_temp.kinds('quote'), 'awaiting_first_offer', 'E3 and adds no second entry');
select is((select count(*)::int from public.service_requests where customer_id = pg_temp.u(1)), 3, 'E3 or request');

-- S The overview count follows; reading writes nothing; non-admins are refused --------------------------
create function pg_temp.parity() returns text language sql as $$
  select (r->>'state') || ':' || ((r->>'count')::int = jsonb_array_length(pg_temp.call(5, 'select public.admin_sourcing_queue()::text')::jsonb->'items'))::text
  from jsonb_array_elements(pg_temp.call(5, 'select public.admin_operations_summary()::text')::jsonb->'queues') r where r->>'queue' = 'sourcing' $$;
create temp table w as select coalesce(sum(n_tup_ins + n_tup_upd + n_tup_del), 0)::bigint as n from pg_stat_xact_all_tables
  where schemaname <> 'pg_toast' and schemaname not like 'pg_temp%';
select is(pg_temp.parity(), 'ready:true', 'S1 the overview count equals the number of items');
select is((select coalesce(sum(n_tup_ins + n_tup_upd + n_tup_del), 0)::bigint from pg_stat_xact_all_tables
  where schemaname <> 'pg_toast' and schemaname not like 'pg_temp%'), (select n from w), 'S2 reading the queue and the overview writes no row');
select throws_ok($$select pg_temp.call(1, 'select public.admin_sourcing_queue()::text')$$, '42501', null, 'S3 a homeowner is refused');
select throws_ok($$select pg_temp.call(3, 'select public.admin_sourcing_queue()::text')$$, '42501', null, 'S3 a provider is refused');

-- M Exit and movement ----------------------------------------------------------------------------------
select pg_temp.match('quote');
select is(pg_temp.state('quote') || ' ' || pg_temp.kinds('quote'), 'matched/offered none', 'M1 matching makes an offer: the entry leaves');
select pg_temp.call(5, format('select public.create_job_offer(%L, %L, null, null, false, ''Synthetic operator offer'')::text', pg_temp.id('fixed'), pg_temp.c(1)));
select is(pg_temp.state('fixed') || ' ' || pg_temp.kinds('fixed'), 'matched/offered none', 'M2 an operator''s offer on the fixed-price request: the entry leaves');
select pg_temp.save('cancel', '00167', pg_temp.quote_sel());
select is(pg_temp.kinds('cancel'), 'awaiting_first_offer', 'M3 listed before it is cancelled');
select pg_temp.call(1, format('select public.record_job_operation(%L, %L, ''customer_cancel'', ''Synthetic cancel'')::text', pg_temp.id('cancel'), pg_temp.k(1)));
select is(pg_temp.kinds('cancel'), 'none', 'M3 cancelling before any offer removes the entry');
select is(split_part(pg_temp.state('cancel'), '/', 1), 'cancelled', 'M3 the request is cancelled');
select is(pg_temp.kinds('nobody'), 'awaiting_first_offer', 'M4 exactly one entry before the search');
select pg_temp.match('nobody');
select is(pg_temp.state('nobody') || ' ' || pg_temp.kinds('nobody'), 'pending/exhausted exhausted', 'M4 an exhausted search moves it to one "exhausted" entry');

-- C A closed offer never becomes a first offer again ---------------------------------------------------
-- Declined: A declines, nobody else serves 00168. Expired and withdrawn: the same request shape.
select pg_temp.save(k, '00168', pg_temp.quote_sel()) from unnest(array['declined', 'expired', 'released']) k;
select pg_temp.match(k) from unnest(array['declined', 'expired', 'released']) k;
select pg_temp.answer(3, 'declined', 'decline');
update public.job_match_attempts set expires_at = now() - interval '1 hour' where service_request_id = pg_temp.id('expired') and outcome = 'pending';
select pg_temp.match('expired');
-- No signed-in session may execute release_job_match; the service role does.
create temp table rel as select pg_temp.id('released') as x, pg_temp.c(1) as c;
grant select on rel to service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
set local role service_role;
select public.release_job_match((select x from rel), (select c from rel), 'withdrawn', 'Synthetic release');
reset role;
select set_config('request.jwt.claims', '', true);
select is((select string_agg(outcome, ',') from public.job_match_attempts where service_request_id = pg_temp.id(k)), o, format('C1 %s: the offer closed as %s', k, o))
  from (values ('declined', 'declined'), ('expired', 'expired'), ('released', 'withdrawn')) v(k, o);
select is(pg_temp.kinds(k), 'exhausted', format('C1 %s: listed once as exhausted, not as a first offer', k)) from unnest(array['declined', 'expired', 'released']) k;
-- Even if such a request returns to awaiting_match (as a failed rematch leaves it), it is not a first offer.
set local session_replication_role = replica;
update public.service_requests set matching_status = 'awaiting_match' where id in (pg_temp.id('declined'), pg_temp.id('expired'), pg_temp.id('released'));
set local session_replication_role = origin;
select is(pg_temp.kinds(k), 'none', format('C2 %s, back in awaiting_match: never "awaiting first offer"', k)) from unnest(array['declined', 'expired', 'released']) k;

-- N One condition at a time. Each row is the listed control with a single difference --------------------
set local session_replication_role = replica;
insert into fx select k, gen_random_uuid() from unnest(array['control', 'n_status', 'n_matching', 'n_assigned', 'n_visit', 'n_count', 'n_failure', 'n_failure_history',
  'n_pending', 'n_accepted', 'n_declined', 'n_expired', 'n_withdrawn', 'n_reassigned']) k;
insert into public.service_requests(id, customer_id, service_type, address, service_catalog_id, frequency, zip_code, status, matching_status,
  contractor_id, recurrence_parent_id, match_attempt_count)
select id, pg_temp.u(1), 'P9 ' || key, 'Synthetic address', 'p9-quote', 'one-time', '00167',
  (case key when 'n_status' then 'cancelled' else 'pending' end)::public.request_status,
  case key when 'n_matching' then 'quote_pending' else 'awaiting_match' end,
  case key when 'n_assigned' then pg_temp.c(1) end,
  case key when 'n_visit' then pg_temp.id('quote') end,
  case key when 'n_count' then 1 else 0 end
from fx where key = 'control' or key like 'n\_%';
insert into private.offer_terms_rematch_failures(request_id, terms_id, via, last_attempt, sqlstate, message, created_at)
  select pg_temp.id(k), null, 'terms', case k when 'n_failure' then 0 else 1 end, 'P0001', 'Synthetic re-match failure', now() - interval '1 hour'
  from unnest(array['n_failure', 'n_failure_history']) k;
insert into public.job_match_attempts(service_request_id, contractor_id, attempt_number, outcome, offered_at, expires_at)
  select pg_temp.id('n_' || o), pg_temp.c(1), 1, o, now(), now() + interval '4 hours' from unnest(array['pending', 'accepted', 'declined', 'expired', 'withdrawn', 'reassigned']) o;
insert into public.job_match_attempts(service_request_id, contractor_id, attempt_number, outcome, offered_at, expires_at)
  values (pg_temp.id('n_failure_history'), pg_temp.c(1), 1, 'declined', now(), now() + interval '4 hours');
set local session_replication_role = origin;
select is(pg_temp.kinds('control'), 'awaiting_first_offer', 'N0 the control row is listed');
select is(pg_temp.kinds('n_status'), 'none', 'N1 status: not pending is excluded');
select is(pg_temp.kinds('n_matching'), 'none', 'N2 matching state: only awaiting_match enters this way');
select is(pg_temp.kinds('n_assigned'), 'none', 'N3 assigned provider is excluded');
select is(pg_temp.kinds('n_visit'), 'none', 'N4 plan visit is excluded');
select is(pg_temp.kinds('n_count'), 'none', 'N5 a nonzero offer count without offer rows is excluded');
select is(pg_temp.kinds('n_' || o), 'none', format('N6 an offer row with outcome %s is excluded', o))
  from unnest(array['pending', 'accepted', 'declined', 'expired', 'withdrawn', 'reassigned']) o;
select is(pg_temp.kinds(k) || ' / ' || pg_temp.others(k), 'none / rematch_failed', format('N7 %s: only in offers at other terms', k))
  from unnest(array['n_failure', 'n_failure_history']) k;

-- D A deposit quote: two queues, two pieces of work ------------------------------------------------------
select pg_temp.save(k, '00167', pg_temp.quote_sel(3)) from unnest(array['deposit_review', 'deposit_offer']) k;
select is(pg_temp.kinds(k) || ' / ' || pg_temp.quotes(k), 'awaiting_first_offer / deposit_review', format('D1 %s: once in Sourcing and once in the quote queue', k))
  from unnest(array['deposit_review', 'deposit_offer']) k;
select pg_temp.call(5, format('select public.admin_record_quote_review(%L, ''deposit_review'', ''Synthetic review'')::text', pg_temp.id('deposit_review')));
select is(pg_temp.kinds('deposit_review') || ' / ' || pg_temp.quotes('deposit_review'), 'awaiting_first_offer / none', 'D2 recording the review clears only the quote item');
-- The offer is for the chosen deposit offering (matching may choose one that asks for no deposit).
select pg_temp.call(5, format('select public.create_job_offer(%L, %L, %L, null, false, ''Synthetic operator offer'')::text', pg_temp.id('deposit_offer'), pg_temp.c(1), pg_temp.pkg(3)));
select is(pg_temp.kinds('deposit_offer') || ' / ' || pg_temp.quotes('deposit_offer'), 'none / deposit_review', 'D3 making the offer clears only the Sourcing entry');

-- Z Whole-queue checks after every movement --------------------------------------------------------------
select is((select count(*)::int from (select i->>'request_id' from jsonb_array_elements(pg_temp.call(5, 'select public.admin_sourcing_queue()::text')::jsonb->'items') i
  group by 1 having count(*) > 1) d), 0, 'Z1 no request has two entries in Sourcing');
select is(pg_temp.parity(), 'ready:true', 'Z2 the overview count still equals the number of items');
select is((select array_agg(distinct key order by key) from jsonb_array_elements(pg_temp.call(5, 'select public.admin_sourcing_queue()::text')::jsonb->'items') i, jsonb_object_keys(i) key),
  array['kind', 'offer_terms_block', 'plan_visit', 'related_event', 'related_event_at', 'request_id'], 'Z3 the item fields are unchanged');
select is((select p.proacl::text || p.provolatile::text || p.prosecdef || p.proconfig::text || pg_get_userbyid(p.proowner) from pg_proc p
  where p.oid = 'public.admin_sourcing_queue()'::regprocedure), '{postgres=X/postgres,authenticated=X/postgres}strue{"search_path=\"\""}postgres',
  'Z4 grants, volatility, security mode, search path and owner are unchanged');

select * from finish();
rollback;
