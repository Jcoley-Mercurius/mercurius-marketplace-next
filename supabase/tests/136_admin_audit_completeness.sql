-- TRACE-162 Phase 7 M1 (TV-4): characterization of admin override and manual-correction audit records
-- against the MPS §9 field list (actor, timestamp, reason code, free-text detail, before/after values,
-- affected user communication, related financial event). Characterization only: every expectation
-- states what the current schema and commands record, including fields they do not record. A failure
-- means the audit shape changed, and governance/PHASE-7-AUDIT-COMPLETENESS-M1.md must be updated with
-- it. Nothing here asserts that an absent field is correct. Synthetic data only; rolled back.
-- Phase 7 M1-A (20261215001000) records the affected user communication of eight commands in private
-- capture tables; that is tested in SQL 143, and this characterization is kept as it was (plan revision 3 §3.11).
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- ---------------------------------------------------------------------------------------------
-- Part S. Audit-record shapes. The exact column list of every audit table the M1 inventory names,
-- so a field that is absent today (reason code, communication, financial link) is pinned until the
-- record changes on purpose.
create function pg_temp.cols(t text) returns text[] language sql stable as $$
  select array_agg(a.attname::text order by a.attnum) from pg_attribute a
  where a.attrelid = t::regclass and a.attnum > 0 and not a.attisdropped $$;

select is(pg_temp.cols('private.admin_request_actions'),
  array['request_key','request_id','actor','action','payload','result','reason','created_at'], 'S1 admin_request_actions columns');
select is(pg_temp.cols('public.job_events'),
  array['id','job_id','event_type','actor_id','metadata','created_at'], 'S2 job_events columns');
select is(pg_temp.cols('public.job_operations'),
  array['id','job_id','operation_key','actor_id','kind','reason','before_value','policy_assessment','created_at','seq'], 'S3 job_operations columns');
select is(pg_temp.cols('public.job_operation_adjustments'),
  array['id','operation_id','job_id','adjustment_key','kind','actor_id','reason','before_value','revised','created_at'], 'S4 job_operation_adjustments columns');
select is(pg_temp.cols('public.dispute_decisions'),
  array['id','seq','dispute_id','actor_id','action','from_status','to_status','from_version','to_version','notes','request_key','created_at'], 'S5 dispute_decisions columns');
select is(pg_temp.cols('public.review_history'),
  array['id','review_id','actor_id','action','before_value','reason','created_at','seq','from_state','to_state','criterion','revision','moderation_version','ticket_id'], 'S6 review_history columns');
select is(pg_temp.cols('private.provider_badge_events'),
  array['id','contractor_id','request_key','actor','before_badges','after_badges','reason','created_at'], 'S7 provider_badge_events columns');
select is(pg_temp.cols('private.vendor_package_price_corrections'),
  array['id','package_id','contractor_id','package_name','changes','reason','actor','created_at'], 'S8 vendor_package_price_corrections columns');
select is(pg_temp.cols('private.package_review_clearances'),
  array['request_key','package_id','actor','expected_updated_at','reason','result','created_at'], 'S9 package_review_clearances columns');
select is(pg_temp.cols('private.catalog_visibility_events'),
  array['id','service_id','request_key','actor','before_active','after_active','reason','owner_approval','created_at'], 'S10 catalog_visibility_events columns');
select is(pg_temp.cols('public.vendor_onboarding_events'),
  array['id','contractor_id','revision','action','before_status','after_status','actor','reason','business_key','evidence_ids','created_at'], 'S11 vendor_onboarding_events columns');
select is(pg_temp.cols('public.vendor_role_decisions'),
  array['id','business_key','contractor_id','onboarding_revision','action','outcome','auth_user_id','link_decision_key','actor','created_at'], 'S12 vendor_role_decisions columns');
select is(pg_temp.cols('private.r0_public_listing_events'),
  array['id','contractor_id','excluded','reason','actor','created_at'], 'S13 r0_public_listing_events columns');
select is(pg_temp.cols('private.r0_trial_admission_events'),
  array['id','homeowner_id','zip_code','service_id','allowed','actor_id','reason','recorded_at'], 'S14 r0_trial_admission_events columns');
select is(pg_temp.cols('private.money_feature_gate_events'),
  array['id','name','enabled','reason','changed_by','db_user','created_at'], 'S15 money_feature_gate_events columns');
select is(pg_temp.cols('public.money_holds'),
  array['id','obligation_id','business_key','reason','actor','evidence','created_at'], 'S16 money_holds columns');
select is(pg_temp.cols('public.money_hold_resolutions'),
  array['hold_id','actor','reason','evidence','created_at'], 'S17 money_hold_resolutions columns');
select is(pg_temp.cols('public.money_review_requests'),
  array['id','business_key','operation','subject','obligation_id','command','command_hash','requested_by','reason','evidence','created_at','terms'], 'S18 money_review_requests columns');
select is(pg_temp.cols('public.money_review_request_approvals'),
  array['request_id','approval_id','approved_by','reason','created_at'], 'S19 money_review_request_approvals columns');
select is(pg_temp.cols('public.money_review_executions'),
  array['request_id','actor','approver','created_at'], 'S20 money_review_executions columns');
select is(pg_temp.cols('public.money_reconciliation_resolutions'),
  array['id','observation_id','actor','approver','reason','created_at'], 'S21 money_reconciliation_resolutions columns');
select is(pg_temp.cols('public.money_bank_line_matches'),
  array['line_id','movement','how','actor','reason','created_at'], 'S22 money_bank_line_matches columns');
select is(pg_temp.cols('public.money_bank_line_dismissals'),
  array['line_id','actor','reason','created_at'], 'S23 money_bank_line_dismissals columns');
select is(pg_temp.cols('public.request_quote_exceptions'),
  array['id','request_id','kind','subject','opened_by','opened_at','reason','closed_by','closed_at','resolution'], 'S24 request_quote_exceptions columns');
select is(pg_temp.cols('public.job_replacement_proposals'),
  array['id','job_id','proposal_key','withdrawal_operation_id','match_attempt_id','contractor_id','starts_at','local_start','original_start',
    'search_deadline','after_search_deadline','terms','actor_id','reason','created_at','seq'], 'S25 job_replacement_proposals columns');
-- The in-app communication record carries no business-event key: it can name a request and a
-- provider, nothing else, so no audit row can reference the message it caused, and no message can
-- reference its audit row.
select is(pg_temp.cols('public.notifications'),
  array['id','user_id','type','severity','title','body','link','related_request_id','related_contractor_id','read_at','created_at'], 'S26 notifications columns');
select is((select count(*)::int from pg_constraint c
  where c.contype = 'f' and (c.conrelid = 'public.notifications'::regclass or c.confrelid = 'public.notifications'::regclass)
    and (c.conrelid::regclass::text <> 'public.notifications' or c.confrelid::regclass::text not in ('auth.users','public.service_requests','public.contractors'))),
  0, 'S27 no foreign key links a notification to any audit record');
-- No client command changes a money feature gate; gate events are written only by the gate trigger.
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'execute')
    and p.prosrc ~* 'update\s+(public\.)?money_feature_gates'), 0, 'S28 no client command changes a money feature gate');
-- The catalog hide command was dropped (DEC-2026-057 Q2 amended); its history table has no writer.
select is((select count(*)::int from pg_proc p where p.prosrc ~* 'insert\s+into\s+private\.catalog_visibility_events'), 0,
  'S29 nothing writes catalog_visibility_events');

-- ---------------------------------------------------------------------------------------------
-- Part C. Real commands as a synthetic admin. Each step records the notification count first, so
-- the communication a command writes is measured, not assumed.
insert into auth.users(id, email, email_confirmed_at) values
  ('c1360000-0000-4000-8000-000000000001', 'm1-admin@example.invalid', now()),
  ('c1360000-0000-4000-8000-000000000002', 'm1-home@example.invalid', now()),
  ('c1360000-0000-4000-8000-000000000003', 'm1-vendor@example.invalid', now()),
  ('c1360000-0000-4000-8000-000000000004', 'm1-finance@example.invalid', now());
insert into public.user_roles(user_id, role) values
  ('c1360000-0000-4000-8000-000000000001', 'admin'), ('c1360000-0000-4000-8000-000000000002', 'homeowner'),
  ('c1360000-0000-4000-8000-000000000003', 'vendor'), ('c1360000-0000-4000-8000-000000000004', 'admin')
  on conflict do nothing;
insert into public.money_authorities(user_id, granted_by, reason) values
  ('c1360000-0000-4000-8000-000000000004', 'c1360000-0000-4000-8000-000000000001', 'Synthetic M1 finance holder');
insert into private.r0_trial_operators(user_id, enabled_by, reason) values
  ('c1360000-0000-4000-8000-000000000001', 'c1360000-0000-4000-8000-000000000001', 'Synthetic M1 trial operator');
insert into public.contractors(id, name, is_active, marketing_enabled, user_id) values
  ('c1361000-0000-4000-8000-000000000001', 'M1 provider', true, false, 'c1360000-0000-4000-8000-000000000003');
insert into public.service_requests(id, customer_id, contractor_id, service_type, address, city, state, zip_code, matching_status, status, description) values
  ('c1362000-0000-4000-8000-000000000001', 'c1360000-0000-4000-8000-000000000002', 'c1361000-0000-4000-8000-000000000001',
   'house-cleaning', '1 M1 St', 'Fort Myers', 'FL', '33901', 'matched', 'scheduled', 'Scheduled scope'),
  ('c1362000-0000-4000-8000-000000000002', 'c1360000-0000-4000-8000-000000000002', null,
   'house-cleaning', '2 M1 St', 'Fort Myers', 'FL', '33901', 'awaiting_match', 'pending', 'Unbound scope');
insert into public.disputes(id, job_id, homeowner_id, vendor_id, reason, status) values
  ('c1363000-0000-4000-8000-000000000001', 'c1362000-0000-4000-8000-000000000001', 'c1360000-0000-4000-8000-000000000002',
   'c1361000-0000-4000-8000-000000000001', 'Synthetic M1 dispute', 'open');
insert into public.vendor_packages(id, contractor_id, service_id, name, pricing_mode, is_active, needs_review) values
  ('c1365000-0000-4000-8000-000000000001', 'c1361000-0000-4000-8000-000000000001', 'house-cleaning', 'M1 active package', 'custom_quote', true, false),
  ('c1365000-0000-4000-8000-000000000002', 'c1361000-0000-4000-8000-000000000001', 'house-cleaning', 'M1 review package', 'custom_quote', false, true);
update public.vendor_packages set needs_review = true where id = 'c1365000-0000-4000-8000-000000000002';

create temp table m1_out(step text primary key, result jsonb, notices_before int, notices_after int);
-- Runs one command as a signed-in user and records the notification rows written by it.
create function pg_temp.run(step text, actor uuid, stmt text) returns jsonb language plpgsql as $$
declare v jsonb; n0 int; n1 int;
begin
  select count(*) into n0 from public.notifications;
  perform set_config('request.jwt.claims', jsonb_build_object('role', 'authenticated', 'sub', actor)::text, true);
  set local role authenticated;
  execute stmt into v;
  reset role;
  select count(*) into n1 from public.notifications;
  insert into m1_out values (step, v, n0, n1);
  return v;
end $$;
create function pg_temp.notices(step text) returns int language sql stable as $$
  select notices_after - notices_before from m1_out where step = $1 $$;
create function pg_temp.adm() returns uuid language sql immutable as $$ select 'c1360000-0000-4000-8000-000000000001'::uuid $$;

-- C1 status correction (admin_transition_job_status_expected), scheduled -> pending -> scheduled.
select pg_temp.run('C1a', pg_temp.adm(), format($q$select public.admin_transition_job_status_expected(%L, %L, 'c1366000-0000-4000-8000-000000000001', 'pending', 'Provider asked operations to reopen the booking')$q$,
  'c1362000-0000-4000-8000-000000000001', (select updated_at from public.service_requests where id = 'c1362000-0000-4000-8000-000000000001')));
select is((select actor from private.admin_request_actions where request_key = 'c1366000-0000-4000-8000-000000000001'), pg_temp.adm(), 'C1 actor is the signed-in admin');
select is((select created_at from private.admin_request_actions where request_key = 'c1366000-0000-4000-8000-000000000001'), now(), 'C1 timestamp is the command transaction time');
select is((select reason from private.admin_request_actions where request_key = 'c1366000-0000-4000-8000-000000000001'), 'Provider asked operations to reopen the booking', 'C1 free-text reason stored');
select is((select result->>'from_status' || '->' || (result->>'status') from private.admin_request_actions where request_key = 'c1366000-0000-4000-8000-000000000001'),
  'scheduled->pending', 'C1 before and after status stored (result.from_status, result.status)');
select is((select array_agg(k order by k) from private.admin_request_actions a, jsonb_object_keys(a.result) k where a.request_key = 'c1366000-0000-4000-8000-000000000001'),
  array['from_status','replayed','request_id','status','updated_at'], 'C1 result carries no communication or financial reference');
select is((select array_agg(k order by k) from private.admin_request_actions a, jsonb_object_keys(a.payload) k where a.request_key = 'c1366000-0000-4000-8000-000000000001'),
  array['expected_updated_at','reason','to_status'], 'C1 payload carries no reason code');
select is((select metadata->>'from' || '->' || (metadata->>'to') || ' by ' || (metadata->>'actor') from public.job_events
  where job_id = 'c1362000-0000-4000-8000-000000000001' and actor_id = pg_temp.adm() and metadata->>'to' = 'pending'),
  'scheduled->pending by admin', 'C1 the lifecycle event repeats from/to with the admin actor');
select is(pg_temp.notices('C1a'), 0, 'C1a scheduled -> pending writes no notification to the homeowner or provider');
select pg_temp.run('C1b', pg_temp.adm(), format($q$select public.admin_transition_job_status_expected(%L, %L, 'c1366000-0000-4000-8000-000000000002', 'scheduled', 'Provider confirmed the original time')$q$,
  'c1362000-0000-4000-8000-000000000001', (select updated_at from public.service_requests where id = 'c1362000-0000-4000-8000-000000000001')));
select is(pg_temp.notices('C1b'), 1, 'C1b pending -> scheduled writes one notification');
select is((select user_id::text || ' ' || title from public.notifications where related_request_id = 'c1362000-0000-4000-8000-000000000001' and title = 'Your job is scheduled'),
  'c1360000-0000-4000-8000-000000000002 Your job is scheduled', 'C1b the notification goes to the homeowner, keyed only by request');

-- C2 request detail correction (admin_correct_request_details): before/after, no notification (DEC-2026-057 Q5).
select pg_temp.run('C2', pg_temp.adm(), format($q$select public.admin_correct_request_details(%L, %L, 'c1366000-0000-4000-8000-000000000003', '4 M1 St', 'Fort Myers', 'FL', '33901', 'Corrected scope', 'Homeowner phoned with the right address')$q$,
  'c1362000-0000-4000-8000-000000000002', (select updated_at from public.service_requests where id = 'c1362000-0000-4000-8000-000000000002')));
select is((select actor::text || ' ' || reason || ' ' || (created_at = now())::text from private.admin_request_actions where request_key = 'c1366000-0000-4000-8000-000000000003'),
  'c1360000-0000-4000-8000-000000000001 Homeowner phoned with the right address true', 'C2 actor, reason and timestamp');
select is((select (result->'before'->>'address') || ' -> ' || (result->'after'->>'address') from private.admin_request_actions where request_key = 'c1366000-0000-4000-8000-000000000003'),
  '2 M1 St -> 4 M1 St', 'C2 before and after values stored');
select is(pg_temp.notices('C2'), 0, 'C2 writes no notification');
select is((select count(*)::int from public.job_events where job_id = 'c1362000-0000-4000-8000-000000000002'), 0, 'C2 writes no lifecycle event');

-- C3 dispute decision (admin_decide_dispute).
select pg_temp.run('C3', pg_temp.adm(), $q$select public.admin_decide_dispute('c1363000-0000-4000-8000-000000000001', 'c1366000-0000-4000-8000-000000000004', 'open', 0, 'vendor_contacted', 'Asked the provider for photos')$q$);
select is((select actor_id::text || ' ' || from_status || '->' || to_status || ' ' || notes || ' ' || (created_at = now())::text from public.dispute_decisions
  where request_key = 'c1366000-0000-4000-8000-000000000004'),
  'c1360000-0000-4000-8000-000000000001 open->vendor_contacted Asked the provider for photos true', 'C3 actor, before/after status, notes and timestamp');
select is(pg_temp.notices('C3'), 1, 'C3 writes one notification');
select is((select user_id from public.notifications where related_request_id = 'c1362000-0000-4000-8000-000000000001' and title = 'Dispute updated'),
  'c1360000-0000-4000-8000-000000000002'::uuid, 'C3 the notification goes to the homeowner only');
select is((select reason_category from public.disputes where id = 'c1363000-0000-4000-8000-000000000001'), null,
  'C3 the decision takes no reason code (the dispute category is the homeowner''s, set when reported)');

-- C4 provider badges (admin_set_provider_badges).
select pg_temp.run('C4', pg_temp.adm(), $q$select public.admin_set_provider_badges('c1361000-0000-4000-8000-000000000001', '{}', array['Licensed'], 'License verified with the state board', 'c1366000-0000-4000-8000-000000000005')$q$);
select is((select actor::text || ' ' || before_badges::text || '->' || after_badges::text || ' ' || reason || ' ' || (created_at = now())::text
  from private.provider_badge_events where request_key = 'c1366000-0000-4000-8000-000000000005'),
  'c1360000-0000-4000-8000-000000000001 {}->{Licensed} License verified with the state board true', 'C4 actor, before/after, reason and timestamp');
select is(pg_temp.notices('C4'), 0, 'C4 writes no notification');

-- C5 public listing exclusion (r0_set_public_listing_exclusion).
select pg_temp.run('C5', pg_temp.adm(), $q$select public.r0_set_public_listing_exclusion('c1361000-0000-4000-8000-000000000001', true, 'Duplicate provider record')$q$);
select is((select actor::text || ' ' || excluded::text || ' ' || reason || ' ' || (created_at = now())::text from private.r0_public_listing_events
  where contractor_id = 'c1361000-0000-4000-8000-000000000001'),
  'c1360000-0000-4000-8000-000000000001 true Duplicate provider record true', 'C5 actor, the new state, reason and timestamp');
select is(pg_temp.notices('C5'), 0, 'C5 writes no notification');
select pg_temp.run('C5r', pg_temp.adm(), $q$select public.r0_set_public_listing_exclusion('c1361000-0000-4000-8000-000000000001', false, 'Record confirmed as the real provider')$q$);

-- C6 package suspension (admin_suspend_package) and C7 Package Review clearance (admin_clear_package_review).
select pg_temp.run('C6', pg_temp.adm(), format($q$select public.admin_suspend_package(%L, %L, 'Price does not match the approved tier')$q$,
  'c1365000-0000-4000-8000-000000000001', (select updated_at from public.vendor_packages where id = 'c1365000-0000-4000-8000-000000000001')));
select is((select actor::text || ' ' || changes::text || ' ' || reason || ' ' || (created_at = now())::text from private.vendor_package_price_corrections
  where package_id = 'c1365000-0000-4000-8000-000000000001'),
  'c1360000-0000-4000-8000-000000000001 [{"kind": "suspended"}] Price does not match the approved tier true', 'C6 actor, change kind, reason and timestamp; no before/after values');
select is(pg_temp.notices('C6'), 1, 'C6 writes one notification');
select is((select user_id from public.notifications where related_contractor_id = 'c1361000-0000-4000-8000-000000000001' and title = 'Mercurius paused one of your prices'),
  'c1360000-0000-4000-8000-000000000003'::uuid, 'C6 the notification goes to the provider, keyed only by provider');
select pg_temp.run('C7', pg_temp.adm(), format($q$select public.admin_clear_package_review(%L, %L, 'Quote-only package checked', 'c1366000-0000-4000-8000-000000000007')$q$,
  'c1365000-0000-4000-8000-000000000002', (select updated_at from public.vendor_packages where id = 'c1365000-0000-4000-8000-000000000002')));
select is((select actor::text || ' ' || reason || ' ' || (created_at = now())::text || ' ' || (expected_updated_at is not null)::text from private.package_review_clearances
  where request_key = 'c1366000-0000-4000-8000-000000000007'),
  'c1360000-0000-4000-8000-000000000001 Quote-only package checked true true', 'C7 actor, reason, timestamp and the version read');
select is((select changes::text from private.vendor_package_price_corrections where package_id = 'c1365000-0000-4000-8000-000000000002'),
  '[{"kind": "review_cleared"}]', 'C7 the vendor-visible correction row names the change, not the before/after values');
select is(pg_temp.notices('C7'), 0, 'C7 writes no notification');

-- C8 trial admission (r0_set_trial_admission).
select pg_temp.run('C8', pg_temp.adm(), $q$select to_jsonb(public.r0_set_trial_admission('c1360000-0000-4000-8000-000000000002', '33901', 'house-cleaning', true, 'Pilot household'))$q$);
select is((select actor_id::text || ' ' || allowed::text || ' ' || reason || ' ' || (recorded_at = now())::text from private.r0_trial_admission_events
  where homeowner_id = 'c1360000-0000-4000-8000-000000000002'),
  'c1360000-0000-4000-8000-000000000001 true Pilot household true', 'C8 actor, the new state, reason and timestamp');
select is(pg_temp.notices('C8'), 0, 'C8 writes no notification');

-- C9 review moderation (moderate_job_review): the only path with an approved reason code
-- (DEC-2026-010 criterion).
insert into public.reviews(id, service_request_id, customer_id, contractor_id, rating, comment, visibility, moderation_state)
  values ('c1367000-0000-4000-8000-000000000001', 'c1362000-0000-4000-8000-000000000001', 'c1360000-0000-4000-8000-000000000002',
    'c1361000-0000-4000-8000-000000000001', 5, 'Synthetic M1 review', 'eligible_for_google', 'published');
select pg_temp.run('C9', pg_temp.adm(), $q$select public.moderate_job_review('c1367000-0000-4000-8000-000000000001', 'held_for_moderation', 'Contains a phone number', 'personal_information', 0)$q$);
select is((select actor_id::text || ' ' || from_state || '->' || to_state || ' ' || criterion || ' ' || reason || ' ' || (created_at = now())::text
  from public.review_history where review_id = 'c1367000-0000-4000-8000-000000000001'),
  'c1360000-0000-4000-8000-000000000001 published->held_for_moderation personal_information Contains a phone number true',
  'C9 actor, before/after state, reason code (criterion), reason and timestamp');
select is((select before_value->>'comment' from public.review_history where review_id = 'c1367000-0000-4000-8000-000000000001'),
  'Synthetic M1 review', 'C9 the whole prior review is kept as the before value');
select is(pg_temp.notices('C9'), 1, 'C9 writes one notification');
select is((select user_id from public.notifications where related_request_id = 'c1362000-0000-4000-8000-000000000001' and title = 'Review moderation updated'),
  'c1360000-0000-4000-8000-000000000002'::uuid, 'C9 the notification goes to the review author');

-- C10 matching override (admin_assign_contractor -> create_job_offer path): reason and the
-- pre-override state are kept on the lifecycle event (MPS §6.2).
insert into public.contractor_service_zips(contractor_id, zip_code) values ('c1361000-0000-4000-8000-000000000001', '33901');
update public.contractors set marketing_enabled = true where id = 'c1361000-0000-4000-8000-000000000001';
insert into public.vendor_packages(id, contractor_id, service_id, name, pricing_mode, default_frequency, is_active) values
  ('c1365000-0000-4000-8000-000000000003', 'c1361000-0000-4000-8000-000000000001', 'house-cleaning', 'M1 offer package', 'custom_quote', 'one-time', true);
insert into public.service_requests(id, customer_id, service_type, address, city, state, zip_code, service_catalog_id, frequency, description) values
  ('c1362000-0000-4000-8000-000000000003', 'c1360000-0000-4000-8000-000000000002', 'house-cleaning', '3 M1 St', 'Fort Myers', 'FL', '33901',
   'house-cleaning', 'one-time', 'Override scope');
select pg_temp.run('C10', pg_temp.adm(), $q$select to_jsonb(public.admin_assign_contractor('c1362000-0000-4000-8000-000000000003', 'c1361000-0000-4000-8000-000000000001', 'Homeowner asked for this provider by phone'))$q$);
select is((select actor_id::text || ' ' || (metadata->>'reason') || ' ' || (metadata->'before'->>'matching_status') || ' ' || (created_at = now())::text
  from public.job_events where job_id = 'c1362000-0000-4000-8000-000000000003' and metadata->>'action' = 'admin_offer_override'),
  'c1360000-0000-4000-8000-000000000001 Homeowner asked for this provider by phone awaiting_match true', 'C10 actor, reason, pre-override state and timestamp');
select is((select array_agg(k order by k) from public.job_events e, jsonb_object_keys(e.metadata) k
  where e.job_id = 'c1362000-0000-4000-8000-000000000003' and e.metadata->>'action' = 'admin_offer_override'),
  array['action','before','contractor_id','offer_id','reason'], 'C10 the event references the offer it created, not the notification');
select is(pg_temp.notices('C10'), 1, 'C10 writes one notification (the offer notice)');
select is((select user_id from public.notifications where related_request_id = 'c1362000-0000-4000-8000-000000000003'),
  'c1360000-0000-4000-8000-000000000003'::uuid, 'C10 the notification goes to the offered provider; the homeowner gets none');

-- C11 payout hold and release (finance authority): the record names its obligation.
insert into public.money_obligations(id, service_request_id, customer_id, contractor_id) values
  ('c1368000-0000-4000-8000-000000000001', 'c1362000-0000-4000-8000-000000000001', 'c1360000-0000-4000-8000-000000000002', 'c1361000-0000-4000-8000-000000000001');
select pg_temp.run('C11', 'c1360000-0000-4000-8000-000000000004', $q$select public.money_operator_place_hold('c1368000-0000-4000-8000-000000000001', 'Damage claim under review', 'Synthetic ticket reference', 'm1-hold-1')$q$);
select is((select actor::text || ' ' || obligation_id::text || ' ' || reason || ' ' || evidence || ' ' || (created_at = now())::text from public.money_holds where business_key = 'm1-hold-1'),
  'c1360000-0000-4000-8000-000000000004 c1368000-0000-4000-8000-000000000001 Damage claim under review Synthetic ticket reference true',
  'C11 actor, obligation, reason, evidence and timestamp');
select is(pg_temp.notices('C11'), 0, 'C11 placing a hold writes no notification');
select pg_temp.run('C11r', 'c1360000-0000-4000-8000-000000000004', format($q$select public.money_operator_release_hold(%L, 'Claim withdrawn', 'Synthetic withdrawal note')$q$,
  (select id from public.money_holds where business_key = 'm1-hold-1')));
select is((select r.actor::text || ' ' || r.reason || ' ' || (r.created_at = now())::text from public.money_hold_resolutions r join public.money_holds h on h.id = r.hold_id
  where h.business_key = 'm1-hold-1'), 'c1360000-0000-4000-8000-000000000004 Claim withdrawn true', 'C11r release actor, reason and timestamp');
select is(pg_temp.notices('C11r'), 0, 'C11r releasing a hold writes no notification');
select throws_ok($$select pg_temp.run('C11x', 'c1360000-0000-4000-8000-000000000001', $q$select public.money_operator_place_hold('c1368000-0000-4000-8000-000000000001', 'x', 'x', 'm1-hold-2')$q$)$$,
  '42501', null, 'C11x an admin without finance authority cannot place a hold');

select * from finish();
rollback;
