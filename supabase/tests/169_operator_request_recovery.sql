-- #384 (L-35): what an operator can do with a request a provider has not answered, and the deposit review
-- that stays queued until it is recorded (20270110001000). Same fixture shape as SQL 167; synthetic data only.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Users: 1 homeowner, 3 provider A, 4 provider B, 5 admin.
insert into auth.users(id, email, email_confirmed_at) select ('16900000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
  'recovery-' || n || '@example.invalid', now() from unnest(array[1, 3, 4, 5, 6, 7]) n;
delete from public.user_roles where user_id in (select ('16900000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid from unnest(array[3, 4, 5]) n);
insert into public.user_roles(user_id, role) values ('16900000-0000-4000-8000-000000000003', 'vendor'),
  ('16900000-0000-4000-8000-000000000004', 'vendor'), ('16900000-0000-4000-8000-000000000005', 'admin'), ('16900000-0000-4000-8000-000000000007', 'vendor');
insert into public.service_categories(id, name) values ('l35-cat', 'L35 synthetic');
insert into public.services_catalog(id, name, category_id, one_time_price, weekly_price, monthly_price, default_frequency, available_frequencies, is_active, pricing_mode) values
  ('l35-fixed', 'L35 fixed', 'l35-cat', 60, 40, 120, 'one-time', '{one-time,weekly,monthly}', true, 'fixed'),
  ('l35-quote', 'L35 quote', 'l35-cat', 60, 40, 120, 'one-time', '{one-time,weekly,monthly}', true, 'custom_quote');
-- ZIPs: 00951 A and B; 00952 A only; 00953 A only, until A stops serving it (E2).
insert into public.coverage_areas(zip_code, city, is_active, has_waitlist) select z, 'Synthetic', true, false from unnest(array['00951', '00952', '00953']) z;
insert into private.r0_lee_zips select z from unnest(array['00951', '00952', '00953']) z;
insert into private.r0_trial_admissions(homeowner_id, zip_code, service_id, granted_by)
  select '16900000-0000-4000-8000-000000000001', z, s, '16900000-0000-4000-8000-000000000005'
  from unnest(array['00951', '00952', '00953']) z, unnest(array['l35-fixed', 'l35-quote']) s;
insert into public.contractors(id, user_id, name, is_active, marketing_enabled) values
  ('16910000-0000-4000-8000-000000000001', '16900000-0000-4000-8000-000000000003', 'L35 provider A', true, true),
  ('16910000-0000-4000-8000-000000000002', '16900000-0000-4000-8000-000000000004', 'L35 provider B', true, true);
insert into public.contractor_service_zips(contractor_id, zip_code) values ('16910000-0000-4000-8000-000000000001', '00951'),
  ('16910000-0000-4000-8000-000000000002', '00951'), ('16910000-0000-4000-8000-000000000001', '00952'),
  ('16910000-0000-4000-8000-000000000001', '00953');
-- A: fixed (1), custom quote (2), deposit quote (3). B: custom quote (4).
insert into public.vendor_packages(id, contractor_id, service_id, name, pricing_mode, default_frequency, is_active, needs_review) values
  ('16920000-0000-4000-8000-000000000001', '16910000-0000-4000-8000-000000000001', 'l35-fixed', 'L35 fixed', 'fixed', 'one-time', true, false),
  ('16920000-0000-4000-8000-000000000002', '16910000-0000-4000-8000-000000000001', 'l35-quote', 'L35 quote A', 'custom_quote', 'one-time', true, false),
  ('16920000-0000-4000-8000-000000000003', '16910000-0000-4000-8000-000000000001', 'l35-quote', 'L35 deposit A', 'deposit_quote', 'one-time', true, false),
  ('16920000-0000-4000-8000-000000000004', '16910000-0000-4000-8000-000000000002', 'l35-quote', 'L35 quote B', 'custom_quote', 'one-time', true, false);
-- The deposit offering (3) states no amount.
insert into public.package_tiers(id, package_id, name, price, frequency, sort_order, rule_conditions) values
  ('16930000-0000-4000-8000-000000000001', '16920000-0000-4000-8000-000000000001', 'One time', 60, 'one-time', 0, '[]');

create temp table fx(key text primary key, id uuid);
create function pg_temp.u(n integer) returns uuid language sql immutable as $$ select ('16900000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.c(n integer) returns uuid language sql immutable as $$ select ('16910000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.pkg(n integer) returns uuid language sql immutable as $$ select ('16920000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.k(n integer) returns uuid language sql immutable as $$ select ('16940000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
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
  select pg_temp.call(1, format('select public.submit_service_requests(%L, %L::jsonb)::text', 'l35-synthetic-key-' || key, jsonb_build_object(
    'location', jsonb_build_object('address', '1 Synthetic Way', 'city', 'Synthetic', 'state', 'FL', 'zip_code', zip),
    'preferred_time', 'Synthetic window', 'selections', jsonb_build_array(selection))))::jsonb $$;
create function pg_temp.quote_sel(package integer default null) returns jsonb language sql as $$
  select jsonb_strip_nulls(jsonb_build_object('service_id', 'l35-quote', 'frequency', 'one-time', 'package_id', pg_temp.pkg(package),
    'expected', jsonb_build_object('pricing_mode', 'quote'))) $$;
create function pg_temp.fixed_sel() returns jsonb language sql as $$
  select jsonb_build_object('service_id', 'l35-fixed', 'frequency', 'one-time', 'package_id', pg_temp.pkg(1),
    'tier_id', '16930000-0000-4000-8000-000000000001', 'preferred_contractor_id', pg_temp.c(1),
    'expected', jsonb_build_object('pricing_mode', 'fixed', 'total', 60)) $$;
create function pg_temp.save(key text, zip text, selection jsonb) returns void language sql as $$
  insert into fx select key, (pg_temp.submit(key, zip, selection) #>> '{requests,0,request_id}')::uuid $$;
create function pg_temp.items(k text) returns table(kind text, related_event text, related_event_at timestamptz, plan_visit boolean, offer_terms_block boolean)
language sql as $$
  select i->>'kind', i->>'related_event', (i->>'related_event_at')::timestamptz, (i->>'plan_visit')::boolean, (i->>'offer_terms_block')::boolean
  from jsonb_array_elements(pg_temp.call(5, 'select public.admin_sourcing_queue()::text')::jsonb->'items') i where (i->>'request_id')::uuid = pg_temp.id(k) $$;
-- Every kind listed for the request, in one string: 'none', or 'a' for one entry, or 'a,b' for two.
create function pg_temp.kinds(k text) returns text language sql as $$ select coalesce(string_agg(kind, ',' order by kind), 'none') from pg_temp.items(k) $$;
create function pg_temp.quotes(k text) returns text language sql as $$
  select coalesce(string_agg(i->>'kind', ',' order by i->>'kind'), 'none')
  from jsonb_array_elements(pg_temp.call(5, 'select public.admin_quote_queue()::text')::jsonb->'items') i where (i->>'request_id')::uuid = pg_temp.id(k) $$;
create function pg_temp.state(k text) returns text language sql as $$ select status || '/' || matching_status from public.service_requests where id = pg_temp.id(k) $$;
create function pg_temp.match(k text) returns text language sql as $$ select pg_temp.call(1, format('select public.start_request_matching(%L)::text', pg_temp.id(k))) $$;
create function pg_temp.answer(who integer, k text, how text) returns text language sql as $$
  select pg_temp.call(who, case how when 'decline' then format('select public.vendor_decline_job(%L, ''Synthetic decline'')::text', pg_temp.id(k))
    else format('select public.vendor_accept_job(%L)::text', pg_temp.id(k)) end) $$;
create function pg_temp.offers(k text) returns text language sql as $$
  select string_agg(right(contractor_id::text, 1) || ':' || outcome, ' ' order by attempt_number) from public.job_match_attempts where service_request_id = pg_temp.id(k) $$;

-- R A provider who never answers ---------------------------------------------------------------------------
select pg_temp.save(k, '00951', pg_temp.quote_sel()) from unnest(array['late', 'early']) k;
select pg_temp.match(k) from unnest(array['late', 'early']) k;
create temp table first_provider as select k, (select contractor_id from public.service_requests where id = pg_temp.id(k)) c from unnest(array['late', 'early']) k;
update public.job_match_attempts set expires_at = now() - interval '1 minute' where service_request_id = pg_temp.id('late');
select throws_ok(format('select pg_temp.call(6, %L)', format('select public.offer_next_for_request(%L)::text', pg_temp.id('late'))), '42501', 'Not authorized to advance this request', 'R1 another homeowner cannot advance it');
select throws_ok(format('select pg_temp.call(7, %L)', format('select public.offer_next_for_request(%L)::text', pg_temp.id('late'))), '42501', 'Not authorized to advance this request', 'R1 an unrelated provider account cannot advance it');
select throws_ok(format('select pg_temp.call(1, %L)', format('select public.offer_next_for_request(%L)::text', pg_temp.id('late'))), '42501', 'Not authorized to advance this request', 'R1 the request''s own homeowner cannot run the recovery');
select throws_ok(format('select pg_temp.call(%s, %L)', case (select c from first_provider where k = 'late') when pg_temp.c(1) then 3 else 4 end, format('select public.offer_next_for_request(%L)::text', pg_temp.id('late'))), '42501', 'Not authorized to advance this request', 'R1 the provider who was offered it cannot run the recovery');
select is((select string_agg(outcome, ' ' order by attempt_number) from public.job_match_attempts where service_request_id = pg_temp.id('late')), 'pending', 'R1 a refusal moves nothing');
select pg_temp.call(5, format('select public.offer_next_for_request(%L)::text', pg_temp.id('late')));
select is((select string_agg(outcome, ' ' order by attempt_number) from public.job_match_attempts where service_request_id = pg_temp.id('late')), 'expired pending', 'R2 Offer next closes the unanswered offer and makes the next one');
select isnt((select contractor_id from public.service_requests where id = pg_temp.id('late')), (select c from first_provider where k = 'late'), 'R2 the request moves to the other provider');
select is((select count(*)::int from public.job_events where job_id = pg_temp.id('late') and event_type = 'match_offered' and actor_id = pg_temp.u(5)), 1, 'R3 the operator is recorded on the new offer');
-- Before the deadline, only an offer to another provider with a reason moves it.
select pg_temp.call(5, format('select public.offer_next_for_request(%L)::text', pg_temp.id('early')));
select is((select string_agg(outcome, ' ' order by attempt_number) from public.job_match_attempts where service_request_id = pg_temp.id('early')), 'pending', 'R4 an open offer is left alone by Offer next');
create function pg_temp.force(who integer, why text) returns text language sql as $$
  select pg_temp.call(who, format('select public.create_job_offer(%L, %L, null, null, true, %L)::text', pg_temp.id('early'),
    (select id from public.contractors where id in (pg_temp.c(1), pg_temp.c(2)) and id <> (select c from first_provider where k = 'early')), why)) $$;
select throws_ok(format('select pg_temp.force(%s, ''Synthetic'')', n), '42501', 'Admin access required', format('R5 %s cannot force an offer', who)) from (values (1, 'the homeowner'), (3, 'a provider')) v(n, who);
select throws_ok('select pg_temp.force(5, '' '')', '22023', 'Assignment reason required', 'R5 a reason is required');
select pg_temp.force(5, 'Provider called: cannot take it');
select is((select string_agg(outcome, ' ' order by attempt_number) from public.job_match_attempts where service_request_id = pg_temp.id('early')), 'withdrawn pending', 'R6 Force offer withdraws the open offer');
select is((select metadata ->> 'reason' || ' / ' || (actor_id = pg_temp.u(5))::text from public.job_events where job_id = pg_temp.id('early') and metadata ->> 'action' = 'admin_offer_override'), 'Provider called: cannot take it / true', 'R6 the reason and the operator are recorded');
select ok(not has_function_privilege('authenticated', 'public.release_job_match(uuid,uuid,text,text)', 'execute'), 'R7 release_job_match stays closed to every signed-in user');

-- D The deposit review stays queued until it is recorded ----------------------------------------------------
select pg_temp.save(k, '00951', pg_temp.quote_sel(p)) from (values ('same', 3), ('other', 3), ('none', 2)) v(k, p);
select is(pg_temp.quotes(k), w, format('D1 %s: before any offer', k)) from (values ('same', 'deposit_review'), ('other', 'deposit_review'), ('none', 'none')) v(k, w);
select pg_temp.call(5, format('select public.create_job_offer(%L, %L, %L, null, false, ''Synthetic operator offer'')::text', pg_temp.id(k), pg_temp.c(c), pg_temp.pkg(p)))
  from (values ('same', 1, 3), ('other', 2, 4), ('none', 1, 2)) v(k, c, p);
select is((select pricing_mode from public.service_requests where id = pg_temp.id('same')), 'custom_quote', 'D2 the offer still rewrites the pricing mode');
select is(pg_temp.quotes(k), w, format('D3 %s: after the offer', k)) from (values ('same', 'deposit_review'), ('other', 'deposit_review'), ('none', 'none')) v(k, w);
select pg_temp.answer(3, 'same', 'accept');
select pg_temp.answer(4, 'other', 'accept');
select ok(pg_temp.quotes(k) ~ 'deposit_review', format('D4 %s: after the provider accepts', k)) from unnest(array['same', 'other']) k;
select throws_ok(format('select pg_temp.call(3, %L)', format('select public.admin_record_quote_review(%L, ''deposit_review'', ''x'')::text', pg_temp.id('same'))), '42501', 'Only admins can record quote reviews', 'D5 a provider cannot record the review');
select pg_temp.call(5, format('select public.admin_record_quote_review(%L, ''deposit_review'', ''Synthetic review'')::text', pg_temp.id('same')));
select is(pg_temp.quotes('same'), 'none', 'D6 recording the review clears it');
select ok(pg_temp.quotes('other') ~ 'deposit_review', 'D6 the other request keeps its own');
select throws_ok(format('select pg_temp.call(5, %L)', format('select public.admin_record_quote_review(%L, ''deposit_review'', ''x'')::text', pg_temp.id('none'))), '22023', 'This job does not ask for a deposit', 'D7 a request with no deposit offering asks for no review');
select is((select proacl::text || provolatile::text || prosecdef::text from pg_proc where oid = 'private.quote_deposit_required(public.service_requests)'::regprocedure), '{postgres=X/postgres}strue', 'D8 the rule stays internal');

select * from finish();
rollback;
