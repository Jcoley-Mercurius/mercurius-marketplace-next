-- Phase 7 M2 (TRACE-162, closeout checklist item 5): matching measurement.
-- DEC-2026-078 (K-3 (a): homeowner notice when consent or a new search is needed), DEC-2026-079 (K-5:
-- per-provider counts and a matching version), DEC-2026-080 (K-6), DEC-2026-081 (K-7); Codex ruling S-1.
-- Plan: governance/PHASE-7-MATCHING-MEASUREMENT-M2-PLAN.md (§3 counts, §3.3 kinds, §4 version, §5 record,
-- §6 replay, §7 notice, §9 parts A-H). Every matching action goes through the real commands as the
-- real roles. Synthetic example.invalid users only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Fixtures -----------------------------------------------------------------------------------------
-- Users: 1, 2 homeowners; 3 admin; 11, 12, 13, 16, 18 provider users.
insert into auth.users(id,email) select ('a1410000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid, 'm2-'||n||'@example.invalid'
  from unnest(array[1,2,3,11,12,13,16,18]) n;
delete from public.user_roles where user_id in (select ('a1410000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid from unnest(array[3,11,12,13,16,18]) n);
insert into public.user_roles(user_id,role) values ('a1410000-0000-4000-8000-000000000003','admin');
insert into public.user_roles(user_id,role) select ('a1410000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'vendor' from unnest(array[11,12,13,16,18]) n;
create function pg_temp.u(n int) returns uuid language sql immutable as $$ select ('a1410000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.c(n int) returns uuid language sql immutable as $$ select ('a1420000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.r(n int) returns uuid language sql immutable as $$ select ('a1430000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.k(n int) returns uuid language sql immutable as $$ select ('a1440000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.act(n int) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('role','authenticated','sub',pg_temp.u(n))::text, true) $$;

insert into public.service_categories(id,name) values ('synthetic-m2-cat','Synthetic matching measurement');
insert into public.services_catalog(id,name,category_id,one_time_price,weekly_price,monthly_price,default_frequency,available_frequencies,is_active) values
  ('synthetic-m2-svc','Synthetic M2 service','synthetic-m2-cat',60,40,120,'one-time','{one-time}',true),
  ('synthetic-m2-other','Synthetic M2 other service','synthetic-m2-cat',60,40,120,'one-time','{one-time}',true);
insert into public.coverage_areas(zip_code,city,is_active,has_waitlist) select z,'Synthetic',true,false from unnest(array['00142','00143','00144','00145']) z;

-- Providers. 00142: A, B (quote), C (two fixed offerings), D inactive, E marketing off, G another
-- service. 00143: F (quote). 00145: H (fixed). 00144: none.
insert into public.contractors(id,user_id,name,is_active,marketing_enabled) values
 (pg_temp.c(1),pg_temp.u(11),'Synthetic M2 provider A',true,true),
 (pg_temp.c(2),pg_temp.u(12),'Synthetic M2 provider B',true,true),
 (pg_temp.c(3),pg_temp.u(13),'Synthetic M2 provider C',true,true),
 (pg_temp.c(4),null,'Synthetic M2 provider D',false,true),
 (pg_temp.c(5),null,'Synthetic M2 provider E',true,false),
 (pg_temp.c(6),pg_temp.u(16),'Synthetic M2 provider F',true,true),
 (pg_temp.c(7),null,'Synthetic M2 provider G',true,true),
 (pg_temp.c(8),pg_temp.u(18),'Synthetic M2 provider H',true,true);
insert into public.contractor_service_zips(contractor_id,zip_code) values
 (pg_temp.c(1),'00142'),(pg_temp.c(2),'00142'),(pg_temp.c(3),'00142'),(pg_temp.c(4),'00142'),(pg_temp.c(5),'00142'),
 (pg_temp.c(7),'00142'),(pg_temp.c(6),'00143'),(pg_temp.c(8),'00145');
insert into public.vendor_packages(id,contractor_id,service_id,name,pricing_mode,default_frequency,is_active,needs_review,included_scope) values
 (pg_temp.k(1),pg_temp.c(1),'synthetic-m2-svc','Synthetic M2 quote A','custom_quote','one-time',true,false,'{}'),
 (pg_temp.k(2),pg_temp.c(2),'synthetic-m2-svc','Synthetic M2 quote B','custom_quote','one-time',true,false,'{}'),
 (pg_temp.k(3),pg_temp.c(3),'synthetic-m2-svc','Synthetic M2 fixed C1','fixed','one-time',true,false,'{Mowing}'),
 (pg_temp.k(4),pg_temp.c(3),'synthetic-m2-svc','Synthetic M2 fixed C2','fixed','one-time',true,false,'{Mowing}'),
 (pg_temp.k(5),pg_temp.c(4),'synthetic-m2-svc','Synthetic M2 quote D','custom_quote','one-time',true,false,'{}'),
 (pg_temp.k(6),pg_temp.c(5),'synthetic-m2-svc','Synthetic M2 quote E','custom_quote','one-time',true,false,'{}'),
 (pg_temp.k(7),pg_temp.c(6),'synthetic-m2-svc','Synthetic M2 quote F','custom_quote','one-time',true,false,'{}'),
 (pg_temp.k(8),pg_temp.c(7),'synthetic-m2-other','Synthetic M2 quote G','custom_quote','one-time',true,false,'{}'),
 (pg_temp.k(9),pg_temp.c(8),'synthetic-m2-svc','Synthetic M2 fixed H','fixed','one-time',true,false,'{Mowing}');
insert into public.package_tiers(id,package_id,name,price,frequency,sort_order,rule_conditions) values
 ('a1450000-0000-4000-8000-000000000001',pg_temp.k(3),'One time',70,'one-time',0,'[]'),
 ('a1450000-0000-4000-8000-000000000002',pg_temp.k(4),'One time',80,'one-time',0,'[]'),
 ('a1450000-0000-4000-8000-000000000003',pg_temp.k(9),'One time',60,'one-time',0,'[]');

-- Requests (homeowner 1 unless stated). 7 is a plan parent; 8 its visit.
insert into public.service_requests(id,customer_id,service_type,address,service_catalog_id,frequency,zip_code)
 select pg_temp.r(n), pg_temp.u(case when n = 10 then 2 else 1 end), 'Synthetic M2 service', 'Synthetic address', 'synthetic-m2-svc', 'one-time',
   case n when 2 then '00143' when 3 then '00144' when 4 then '00145' else '00142' end
 from generate_series(1,11) n;
update public.service_requests set preferred_contractor_id = pg_temp.c(4) where id in (pg_temp.r(5), pg_temp.r(11));
update public.service_requests set preferred_contractor_id = pg_temp.c(2) where id = pg_temp.r(6);
update public.service_requests set recurrence_parent_id = pg_temp.r(7), preferred_contractor_id = pg_temp.c(1) where id = pg_temp.r(8);
insert into private.promotion_selections(service_request_id,customer_id,state,confirmed_service_cents)
  values (pg_temp.r(4), pg_temp.u(1), 'declined', 6000);

select is((select enabled from private.money_feature_gates where name = 'offer_terms'), false, 'setup: the offer_terms gate is off');
create function pg_temp.run(p_request uuid, p_n int) returns text language sql as $$
  select concat_ws('/', outcome, coalesce(exhaustion_kind,'-'), coalesce(previous_matching_status,'-'), plan_visit::text,
    coalesce(eligible_providers::text,'-'), coalesce(previously_offered::text,'-'), coalesce(gate_blocked::text,'-'),
    coalesce(other_blocked::text,'-'), coalesce(offerable_providers::text,'-'))
  from private.matching_runs where request_id = p_request order by created_at, id offset p_n - 1 limit 1 $$;
create function pg_temp.runs(p_request uuid) returns bigint language sql as $$
  select count(*) from private.matching_runs where request_id = p_request $$;
create function pg_temp.notices(p_request uuid) returns text language sql as $$
  select coalesce(string_agg(concat_ws('|', n.title, n.type, n.severity, n.link, (n.related_contractor_id is null)::text, (n.user_id = r.customer_id)::text),
    ',' order by n.created_at, n.title), '')
  from public.notifications n join public.service_requests r on r.id = n.related_request_id
  where n.related_request_id = p_request and n.title in ('Provider choice needed', 'Not available yet in your area') $$;
-- The live selection rule as it stood before M2 (20261117001000), to compare the chosen candidate with.
create function pg_temp.old_pick(p_request uuid) returns uuid language plpgsql as $$
declare r public.service_requests; picked uuid;
begin
  select * into r from public.service_requests where id = p_request;
  select eligible.contractor_id into picked from private.find_eligible_packages_core(p_request) eligible
  where not exists (select 1 from public.job_match_attempts previous where previous.service_request_id = p_request
      and previous.contractor_id = eligible.contractor_id and previous.outcome in ('accepted','declined','expired','withdrawn'))
    and (r.recurrence_parent_id is null or eligible.contractor_id = r.preferred_contractor_id)
    and private.one_time_offer_basis(r, eligible.contractor_id, eligible.package_id, eligible.package_tier_id,
      eligible.path, eligible.promotion_id, private.offer_terms_active(false))->>'basis' <> 'blocked'
  order by eligible.preferred desc, eligible.rank_order limit 1;
  return picked;
end $$;
create temp table expect(request uuid, picked uuid);

-- A/B/C. Counts at an offer; decline; exhaustion with gate-blocked providers -------------------------
insert into expect select pg_temp.r(1), pg_temp.old_pick(pg_temp.r(1));
select is((select picked from expect where request = pg_temp.r(1)), pg_temp.c(1), 'C setup: before M2''s rule, provider A is chosen for request 1');
set local role authenticated; select pg_temp.act(1);
select isnt(public.start_request_matching(pg_temp.r(1)), null::uuid, 'B request 1: the homeowner starts matching and an offer is made');
reset role;
select is(pg_temp.runs(pg_temp.r(1)), 1::bigint, 'B request 1: one run record');
select is(pg_temp.run(pg_temp.r(1), 1), 'offered/-/awaiting_match/false/3/0/1/0/2',
  'A request 1: eligible A, B, C (D inactive, E marketing off, G another service, F another ZIP); C''s two offerings count once and are gate-blocked; A and B offerable');
select is((select contractor_id from public.job_match_attempts where service_request_id = pg_temp.r(1) and outcome = 'pending'),
  (select picked from expect where request = pg_temp.r(1)), 'C request 1: the offer goes to the same provider as before M2');
select is((select offer_id from private.matching_runs where request_id = pg_temp.r(1)),
  (select id from public.job_match_attempts where service_request_id = pg_temp.r(1) and outcome = 'pending'), 'B request 1: the record names the offer');
select is((select actor_id from private.matching_runs where request_id = pg_temp.r(1)), pg_temp.u(1), 'B request 1: the actor is the homeowner who started matching');
select is((select matching_version || '|' || ranking_version from private.matching_runs where request_id = pg_temp.r(1)), 'matching-v1|balanced-v2',
  'B: the matching and ranking versions are stored');
select is((select metadata->>'ranking_version' from public.job_events where job_id = pg_temp.r(1) and event_type = 'match_offered'), 'balanced-v2',
  'C request 1: match_offered keeps its ranking label');
select is(pg_temp.notices(pg_temp.r(1)), '', 'F request 1: an offer writes no homeowner notice');

set local role authenticated; select pg_temp.act(11);
select lives_ok($$select public.vendor_decline_job(pg_temp.r(1), 'Synthetic decline')$$, 'B request 1: provider A declines');
reset role;
select is(pg_temp.run(pg_temp.r(1), 2), 'offered/-/awaiting_match/false/3/1/1/0/1', 'A request 1: after the decline A is previously offered; B is the one offerable provider');
select is((select contractor_id from public.job_match_attempts where service_request_id = pg_temp.r(1) and outcome = 'pending'), pg_temp.c(2),
  'C request 1: the next offer goes to B');
select set_config('t.blocks', (select count(*) from private.offer_terms_blocks where request_id = pg_temp.r(1))::text, true);
set local role authenticated; select pg_temp.act(12);
select lives_ok($$select public.vendor_decline_job(pg_temp.r(1), 'Synthetic decline')$$, 'B request 1: provider B declines');
reset role;
select is(pg_temp.run(pg_temp.r(1), 3), 'exhausted/gate_blocked/awaiting_match/false/3/2/1/0/0',
  'B request 1: exhausted while C is gate-blocked; kind gate_blocked');
select is((select status::text || '/' || matching_status || '/' || needs_admin_review || '/' || (contractor_id is null) from public.service_requests where id = pg_temp.r(1)),
  'pending/exhausted/true/true', 'C request 1: the exhaustion state is as before');
select is((select count(*) from private.offer_terms_blocks where request_id = pg_temp.r(1)) - current_setting('t.blocks')::bigint, 1::bigint,
  'C request 1: one offer_terms_blocks row, as before');
select is((select candidates from private.offer_terms_blocks where request_id = pg_temp.r(1) order by created_at desc, id desc limit 1),
  jsonb_build_array(jsonb_build_object('contractor_id', pg_temp.c(3), 'package_id', pg_temp.k(3), 'package_tier_id', 'a1450000-0000-4000-8000-000000000001'::uuid),
                    jsonb_build_object('contractor_id', pg_temp.c(3), 'package_id', pg_temp.k(4), 'package_tier_id', 'a1450000-0000-4000-8000-000000000002'::uuid)),
  'C request 1: and it lists C''s two gate-blocked offerings, in rank order, as before');
select is(pg_temp.notices(pg_temp.r(1)), 'Not available yet in your area|job_status|info|/dashboard|true|true',
  'F request 1: one notice to the homeowner, standard wording, the dashboard link, no provider named');
select is((select body from public.notifications where related_request_id = pg_temp.r(1) and title = 'Not available yet in your area'),
  'No eligible provider accepted this request. Open it on your dashboard for its status.', 'F request 1: the stored body is the standard text');
select is((select count(*) from public.notifications n where n.related_request_id = pg_temp.r(1)
    and (n.title = 'Not available yet in your area') and n.user_id <> pg_temp.u(1)), 0::bigint, 'F request 1: no provider or admin gets the notice');
select is((select count(*) from public.job_events where job_id = pg_temp.r(1) and metadata::text like '%exhaust%'), 0::bigint,
  'S-1: no exhaustion row in the homeowner-readable job_events');

-- D. Replay: re-running an exhausted request writes nothing new -------------------------------------
set local role authenticated; select pg_temp.act(1);
select is(public.start_request_matching(pg_temp.r(1)), null::uuid, 'D request 1: the homeowner re-runs matching; still no offer');
select is(public.start_request_matching(pg_temp.r(1)), null::uuid, 'D request 1: and again');
reset role;
select is(pg_temp.runs(pg_temp.r(1)), 3::bigint, 'D request 1: re-runs write no run record');
select is((select count(*) from public.notifications where related_request_id = pg_temp.r(1) and title = 'Not available yet in your area'), 1::bigint,
  'D request 1: and no second notice');
select is((select count(*) from private.offer_terms_blocks where request_id = pg_temp.r(1)) - current_setting('t.blocks')::bigint, 3::bigint,
  'C request 1: each re-run still adds an offer_terms_blocks row (unchanged behavior, plan F-4)');

-- B. Offers exhausted (expiry), no eligible providers, not offerable ---------------------------------
set local role authenticated; select pg_temp.act(1);
select isnt(public.start_request_matching(pg_temp.r(2)), null::uuid, 'B request 2: F, the only provider in 00143, is offered');
reset role;
select is(pg_temp.run(pg_temp.r(2), 1), 'offered/-/awaiting_match/false/1/0/0/0/1', 'A request 2: one eligible, offerable provider');
update public.job_match_attempts set offered_at = now() - interval '4 hours', expires_at = now() - interval '1 second' where service_request_id = pg_temp.r(2);
set local role authenticated; select pg_temp.act(1);
select is(public.expire_stale_matches(), 1, 'B request 2: the homeowner''s dashboard read expires the offer');
reset role;
select is(pg_temp.run(pg_temp.r(2), 2), 'exhausted/offers_exhausted/awaiting_match/false/1/1/0/0/0',
  'B request 2: every eligible provider was offered; kind offers_exhausted (not "no eligible provider")');
select is(pg_temp.notices(pg_temp.r(2)), 'Not available yet in your area|job_status|info|/dashboard|true|true', 'F request 2: one homeowner notice');

set local role authenticated; select pg_temp.act(1);
select is(public.start_request_matching(pg_temp.r(3)), null::uuid, 'B request 3: no provider serves 00144');
reset role;
select is(pg_temp.run(pg_temp.r(3), 1), 'exhausted/no_eligible_providers/awaiting_match/false/0/0/0/0/0',
  'B request 3: no eligible candidates; kind no_eligible_providers');
select is(pg_temp.notices(pg_temp.r(3)), 'Not available yet in your area|job_status|info|/dashboard|true|true', 'F request 3: one homeowner notice');

set local role authenticated; select pg_temp.act(1);
select is(public.start_request_matching(pg_temp.r(4)), null::uuid, 'B request 4: H is eligible but its fixed offering can''t move a homeowner''s promotion choice');
reset role;
select is(pg_temp.run(pg_temp.r(4), 1), 'exhausted/not_offerable/awaiting_match/false/1/0/0/1/0',
  'A/B request 4: eligible but blocked for a reason other than the gate; kind not_offerable');

-- B/D/F. Consent needed, its replay, then the consent ---------------------------------------------
insert into expect select pg_temp.r(6), pg_temp.old_pick(pg_temp.r(6));
set local role authenticated; select pg_temp.act(1);
select is(public.start_request_matching(pg_temp.r(5)), null::uuid, 'B request 5: the preferred provider D is not eligible, so no offer');
reset role;
select is((select matching_status from public.service_requests where id = pg_temp.r(5)), 'awaiting_consent', 'C request 5: awaiting consent, as before');
select is(pg_temp.run(pg_temp.r(5), 1), 'consent_needed/-/awaiting_match/false/3/0/1/0/2', 'B request 5: consent_needed with the counts at that run');
select is(pg_temp.notices(pg_temp.r(5)), 'Provider choice needed|job_status|warning|/dashboard|true|true', 'F request 5: one homeowner notice, warning');
select is((select body from public.notifications where related_request_id = pg_temp.r(5) and title = 'Provider choice needed'),
  'Your preferred provider can''t take this request. Open it on your dashboard to allow another eligible provider or cancel it.',
  'F request 5: the stored body is the standard text, no provider named');
set local role authenticated; select pg_temp.act(1);
select is(public.start_request_matching(pg_temp.r(5)), null::uuid, 'D request 5: a re-run stays awaiting consent');
reset role;
select is(pg_temp.runs(pg_temp.r(5)) || '/' || (select count(*) from public.notifications where related_request_id = pg_temp.r(5)), '1/1',
  'D request 5: and writes no record or notice');
insert into expect select pg_temp.r(5), pg_temp.old_pick(pg_temp.r(5));
set local role authenticated; select pg_temp.act(1);
select lives_ok($$select public.consent_to_provider_fallback(pg_temp.r(5))$$, 'B request 5: the homeowner allows another provider');
select lives_ok($$select public.consent_to_provider_fallback(pg_temp.r(5))$$, 'D request 5: a repeated consent');
reset role;
select is(pg_temp.run(pg_temp.r(5), 2), 'offered/-/awaiting_consent/false/3/0/1/0/2', 'B request 5: the offer after consent is recorded once, from awaiting_consent');
select is(pg_temp.runs(pg_temp.r(5)), 2::bigint, 'D request 5: the repeated consent adds no record');
select is((select contractor_id from public.job_match_attempts where service_request_id = pg_temp.r(5) and outcome = 'pending'), pg_temp.c(1),
  'C request 5: the fallback offer goes to the top-ranked eligible provider (A)');
select is((select contractor_id from public.job_match_attempts where service_request_id = pg_temp.r(5) and outcome = 'pending'),
  (select picked from expect where request = pg_temp.r(5)), 'C request 5: the same provider the rule before M2 ranks first');

set local role authenticated; select pg_temp.act(1);
select isnt(public.start_request_matching(pg_temp.r(6)), null::uuid, 'C request 6: offer made');
reset role;
select is((select contractor_id from public.job_match_attempts where service_request_id = pg_temp.r(6) and outcome = 'pending'),
  (select picked from expect where request = pg_temp.r(6)), 'C request 6: the preferred eligible provider B gets the first offer, as before');
select is(pg_temp.run(pg_temp.r(6), 1), 'offered/-/awaiting_match/false/3/0/1/0/2', 'A request 6: same pool counts');

-- Plan visit: scope is the plan's provider; no homeowner notice -------------------------------------
set local role authenticated; select pg_temp.act(3);
select isnt(public.offer_next_for_request(pg_temp.r(8)), null::uuid, 'B request 8 (plan visit): an operator advances it; A is offered');
reset role;
select is(pg_temp.run(pg_temp.r(8), 1), 'offered/-/awaiting_match/true/1/0/0/0/1', 'A request 8: a plan visit counts only the plan''s provider');
select is((select actor_id from private.matching_runs where request_id = pg_temp.r(8)), pg_temp.u(3), 'B request 8: the actor is the operator');
set local role authenticated; select pg_temp.act(11);
select lives_ok($$select public.vendor_decline_job(pg_temp.r(8), 'Synthetic decline')$$, 'B request 8: A declines the visit');
reset role;
select is(pg_temp.run(pg_temp.r(8), 2), 'exhausted/offers_exhausted/awaiting_match/true/1/1/0/0/0', 'B request 8: the visit is exhausted and recorded');
select is(pg_temp.notices(pg_temp.r(8)), '', 'F request 8: no homeowner notice for a plan visit (operations reviews it)');

-- Replacement window closed (T-7): exhausted with no counts -----------------------------------------
update public.service_requests set scheduled_start_at = now() + interval '2 hours' where id = pg_temp.r(9);
insert into public.job_operations(job_id, operation_key, actor_id, kind, reason, before_value, policy_assessment)
  values (pg_temp.r(9), gen_random_uuid(), pg_temp.u(3), 'provider_cancel', 'Synthetic withdrawal', '{}', '{}');
select is(private.offer_next_for_request_internal(pg_temp.r(9)), null::uuid, 'B request 9: inside the replacement window the search ends');
select is(pg_temp.run(pg_temp.r(9), 1), 'exhausted/replacement_window_closed/awaiting_match/false/-/-/-/-/-',
  'B request 9: kind replacement_window_closed; no counts, since no candidate is evaluated');
select is(pg_temp.notices(pg_temp.r(9)), 'Not available yet in your area|job_status|info|/dashboard|true|true', 'F request 9: one homeowner notice');

-- Unknown request: nothing is written and nothing fails ------------------------------------------
select is(private.offer_next_for_request_internal('a1430000-0000-4000-8000-0000000000ff'), null::uuid, 'B: an unknown request returns null, as before');
select is(pg_temp.runs('a1430000-0000-4000-8000-0000000000ff'), 0::bigint, 'B: and writes no record');

-- awaiting_consent → exhausted is a transition --------------------------------------------------------
set local role authenticated; select pg_temp.act(1);
select is(public.start_request_matching(pg_temp.r(11)), null::uuid, 'D request 11: consent needed');
reset role;
update public.contractors set marketing_enabled = false where id in (pg_temp.c(1), pg_temp.c(2), pg_temp.c(3));
set local role authenticated; select pg_temp.act(3);
select is(public.offer_next_for_request(pg_temp.r(11)), null::uuid, 'D request 11: after A, B and C stop being eligible, an operator re-run exhausts it');
reset role;
select is(pg_temp.run(pg_temp.r(11), 2), 'exhausted/no_eligible_providers/awaiting_consent/false/0/0/0/0/0',
  'D request 11: awaiting_consent → exhausted is recorded as a transition');
-- Both notices land in this one test transaction (same created_at), so notices() orders them by title.
select is(pg_temp.notices(pg_temp.r(11)), 'Not available yet in your area|job_status|info|/dashboard|true|true,Provider choice needed|job_status|warning|/dashboard|true|true',
  'F request 11: the homeowner has both the consent notice and the exhaustion notice, one each');
select is((select count(*) from public.notifications where related_request_id = pg_temp.r(10)), 0::bigint, 'F: homeowner 2''s untouched request has no notice');

-- E (within one transaction). The record's own rules ------------------------------------------------
create function pg_temp.bad(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'accepted'; exception when others then return sqlstate; end $$;
select is(pg_temp.bad($$insert into private.matching_runs(request_id,outcome,plan_visit,matching_version,ranking_version,
  eligible_providers,previously_offered,gate_blocked,other_blocked,offerable_providers) values (pg_temp.r(10),'exhausted',false,'v','v',1,0,0,0,1)$$),
  '23514', 'E: exhausted without a kind is refused');
select is(pg_temp.bad($$insert into private.matching_runs(request_id,outcome,exhaustion_kind,plan_visit,matching_version,ranking_version,
  eligible_providers,previously_offered,gate_blocked,other_blocked,offerable_providers) values (pg_temp.r(10),'exhausted','offers_exhausted',false,'v','v',2,1,0,0,0)$$),
  '23514', 'E: counts that don''t add up are refused');
select is(pg_temp.bad($$insert into private.matching_runs(request_id,outcome,exhaustion_kind,plan_visit,matching_version,ranking_version,
  eligible_providers,previously_offered,gate_blocked,other_blocked,offerable_providers) values (pg_temp.r(10),'exhausted','no_eligible_providers',false,'v','v',1,1,0,0,0)$$),
  '23514', 'E: a kind that disagrees with the counts is refused');
select is(pg_temp.bad($$insert into private.matching_runs(request_id,outcome,exhaustion_kind,plan_visit,matching_version,ranking_version,
  eligible_providers,previously_offered,gate_blocked,other_blocked,offerable_providers) values (pg_temp.r(10),'exhausted','replacement_window_closed',false,'v','v',0,0,0,0,0)$$),
  '23514', 'E: counts on a closed replacement window are refused');
select is(pg_temp.bad($$insert into private.matching_runs(request_id,outcome,plan_visit,matching_version,ranking_version,
  eligible_providers,previously_offered,gate_blocked,other_blocked,offerable_providers) values (pg_temp.r(10),'offered',false,'v','v',1,0,0,0,1)$$),
  '23514', 'E: an offered record without its offer is refused');

-- G. Access --------------------------------------------------------------------------------------
select is((select relrowsecurity::text || '|' || coalesce(relacl::text, 'null') from pg_class where oid = 'private.matching_runs'::regclass),
  'true|{postgres=arwdDxtm/postgres}', 'G: matching_runs has RLS on and no privilege for any role but its owner');
select is((select array_agg(p.proname || '=' || coalesce(p.proacl::text, 'null') order by p.proname) from pg_proc p
  where p.pronamespace = 'private'::regnamespace and p.proname in ('matching_version', 'ranking_version', 'record_matching_run')),
  array['matching_version={postgres=X/postgres}', 'ranking_version={postgres=X/postgres}', 'record_matching_run={postgres=X/postgres}'],
  'G: the new functions are executable by their owner only');
set local role authenticated; select pg_temp.act(1);
select throws_ok($$select count(*) from private.matching_runs$$, '42501', null, 'G: a homeowner can''t read the records');
reset role;
set local role authenticated; select pg_temp.act(3);
select throws_ok($$select count(*) from private.matching_runs$$, '42501', null, 'G: nor can an admin session through the API role');
select throws_ok($$select private.record_matching_run(null::public.service_requests, 'exhausted', 'not_offerable', null, null)$$, '42501', null,
  'G: nor call the recorder');
reset role;
set local role anon;
select throws_ok($$select count(*) from private.matching_runs$$, '42501', null, 'G: nor anon');
reset role;
set local role service_role;
select throws_ok($$select count(*) from private.matching_runs$$, '42501', null, 'G: nor the service role');
reset role;

-- H. Versions and pins ---------------------------------------------------------------------------
select is(private.matching_version() || '|' || private.ranking_version(), 'matching-v1|balanced-v2', 'H: the code-defined versions');
select ok(pg_get_functiondef('private.create_job_offer_internal(uuid,uuid,uuid,uuid,boolean)'::regprocedure) like '%''ranking_version'',''balanced-v2''%',
  'H: ranking_version() equals the label create_job_offer_internal writes on match_offered');
select is((select p.proname || '=' || md5(pg_get_functiondef(p.oid)) || '|' || coalesce(p.proacl::text, 'null')
  from pg_proc p where p.oid = 'private.offer_next_for_request_internal(uuid)'::regprocedure),
  'offer_next_for_request_internal=8aa3663ee1c586e2cfe9d8759d645946|null', 'H: the restated matcher matches the reviewed migration; grants unchanged (owner default)');
-- The matcher definition pin (plan §4). A change to any of these functions fails here until the pin is
-- updated; the PR then states whether eligibility, exclusion, gating, consent or ranking rules changed
-- and, if so, moves matching_version. Deeper functions are not pinned.
select is((select count(*)::text || '|' || md5(string_agg(pg_get_functiondef(p.oid), E'\n' order by p.proname, pg_get_function_identity_arguments(p.oid)))
  from pg_proc p where p.pronamespace = 'private'::regnamespace and p.proname in ('offer_next_for_request_internal', 'create_job_offer_internal',
    'find_eligible_packages_core', 'find_eligible_packages_with_answers', 'find_eligible_packages_without_onboarding', 'vendor_matching_eligible',
    'one_time_offer_basis', 'fallback_permitted', 'replacement_search_closed', 'matching_version', 'ranking_version')),
  '11|4d495843117f4e713bd914acb55d589c', 'H: the matcher definition pin (11 functions) for matching-v1');
-- Copied from scripts/promotion-money-fingerprint.sql (as SQL 141 Z): M2 restates no money function.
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
  '61|eb3f9702d45f9f22e61f6a7da17349c4', 'H: the promotion-money fingerprint is unchanged (61 functions)');

select * from finish();
rollback;
