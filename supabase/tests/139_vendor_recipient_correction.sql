begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
-- TRACE-163 / DEC-2026-075 synthetic fixtures only. Covers the operator correction of a
-- misspelled reviewed recipient: who may run it, what it refuses, the append-only record
-- it writes, the live invitation it supersedes, that preparation, dispatch and account
-- linking then use the corrected address, and that it leaves the application snapshot,
-- onboarding, evidence, activation and marketing untouched. No real provider, account,
-- mailbox or Auth dispatch is represented here.
insert into auth.users(id,email,email_confirmed_at,invited_at) values
 ('c1390000-0000-4000-8000-000000000001','correction-operator@example.invalid',now(),null),
 ('c1390000-0000-4000-8000-000000000002','correction-not-admin@example.invalid',now(),null),
 ('c1390000-0000-4000-8000-000000000003','typo-a@example.invalid',now(),null),
 ('c1390000-0000-4000-8000-000000000004','fixed-a@example.invalid',now(),null),
 ('c1390000-0000-4000-8000-000000000005','typo-c@example.invalid',null,null),
 ('c1390000-0000-4000-8000-000000000006','fixed-b@example.invalid',null,null),
 ('c1390000-0000-4000-8000-000000000007','linked-e@example.invalid',now(),null);
insert into public.user_roles(user_id,role) values('c1390000-0000-4000-8000-000000000001','admin');
insert into public.contractors(id,name,is_active,marketing_enabled,user_id) values
 ('c1391000-0000-4000-8000-00000000000a','Synthetic provider with no invitation',false,false,null),
 ('c1391000-0000-4000-8000-00000000000b','Synthetic provider with a prepared invitation',false,true,null),
 ('c1391000-0000-4000-8000-00000000000c','Synthetic provider with a sent invitation',false,false,null),
 ('c1391000-0000-4000-8000-00000000000d','Synthetic provider with an unreconciled dispatch',false,false,null),
 ('c1391000-0000-4000-8000-00000000000e','Synthetic provider with a linked account',false,false,null);
insert into public.vendor_applications(id,business_name,first_name,last_name,email,phone,contractor_id) values
 ('c1392000-0000-4000-8000-00000000000a','Synthetic provider with no invitation','Test','A',' Typo-A@Example.invalid ','synthetic','c1391000-0000-4000-8000-00000000000a'),
 ('c1392000-0000-4000-8000-00000000000b','Synthetic provider with a prepared invitation','Test','B','typo-b@example.invalid','synthetic','c1391000-0000-4000-8000-00000000000b'),
 ('c1392000-0000-4000-8000-00000000000c','Synthetic provider with a sent invitation','Test','C','typo-c@example.invalid','synthetic','c1391000-0000-4000-8000-00000000000c'),
 ('c1392000-0000-4000-8000-00000000000d','Synthetic provider with an unreconciled dispatch','Test','D','typo-d@example.invalid','synthetic','c1391000-0000-4000-8000-00000000000d'),
 ('c1392000-0000-4000-8000-00000000000e','Synthetic provider with a linked account','Test','E','linked-e@example.invalid','synthetic','c1391000-0000-4000-8000-00000000000e');

create function pg_temp.version(p_application uuid) returns uuid language sql as $$
 select id from public.vendor_application_versions where application_id=p_application order by revision desc limit 1 $$;
create function pg_temp.operator() returns void language sql as $$
 select set_config('request.jwt.claims','{"role":"authenticated","sub":"c1390000-0000-4000-8000-000000000001"}',true) $$;
create function pg_temp.overview(p_contractor uuid) returns jsonb language sql as $$
 select public.vendor_invitation_overview(p_contractor) $$;
create function pg_temp.live(p_contractor uuid) returns uuid language sql as $$
 select id from public.vendor_invitation_attempts where contractor_id=p_contractor
  and status in ('prepared','submitted','unknown','delivered') $$;
-- Everything a correction must leave alone, as one comparable value.
create function pg_temp.untouched(p_contractor uuid) returns text language sql as $$
 select concat_ws('|',
  (select status||':'||revision||':'||application_version_id from public.vendor_onboarding where contractor_id=p_contractor),
  (select is_active||':'||marketing_enabled||':'||coalesce(user_id::text,'') from public.contractors where id=p_contractor),
  (select count(*) from public.vendor_compliance_evidence where contractor_id=p_contractor),
  (select count(*) from public.vendor_onboarding_events where contractor_id=p_contractor),
  (select count(*) from public.vendor_account_link_decisions where contractor_id=p_contractor),
  (select count(*)||':'||max(revision) from public.vendor_application_versions v
    join public.vendor_applications a on a.id=v.application_id where a.contractor_id=p_contractor),
  (select email from public.vendor_applications where contractor_id=p_contractor)) $$;

select pg_temp.operator();
select public.vendor_begin_review('c1391000-0000-4000-8000-00000000000a',pg_temp.version('c1392000-0000-4000-8000-00000000000a'));
select public.vendor_begin_review('c1391000-0000-4000-8000-00000000000b',pg_temp.version('c1392000-0000-4000-8000-00000000000b'));
select public.vendor_begin_review('c1391000-0000-4000-8000-00000000000c',pg_temp.version('c1392000-0000-4000-8000-00000000000c'));
select public.vendor_begin_review('c1391000-0000-4000-8000-00000000000d',pg_temp.version('c1392000-0000-4000-8000-00000000000d'));
select public.vendor_begin_review('c1391000-0000-4000-8000-00000000000e',pg_temp.version('c1392000-0000-4000-8000-00000000000e'));
select public.vendor_record_evidence('c1391000-0000-4000-8000-00000000000a','identity','synthetic-rule','private-synthetic-identity',
 now()-interval '1 hour',now()+interval '1 year',null);
create temp table baseline as select c.id,pg_temp.untouched(c.id) as facts from public.contractors c
 where c.id::text like 'c1391000-%';

-- Who may correct.
select set_config('request.jwt.claims','{"role":"authenticated","sub":"c1390000-0000-4000-8000-000000000002"}',true);
select throws_ok($$select public.vendor_correct_recipient('c1391000-0000-4000-8000-00000000000a','typo-a@example.invalid','fixed-a@example.invalid','Synthetic','not-admin')$$,
 '42501','Onboarding operator required','A signed-in user without the admin role cannot correct a recipient');
select set_config('request.jwt.claims','',true);
select throws_ok($$select public.vendor_correct_recipient('c1391000-0000-4000-8000-00000000000a','typo-a@example.invalid','fixed-a@example.invalid','Synthetic','anonymous')$$,
 '42501','Onboarding operator required','A request with no identity cannot correct a recipient');
select ok(not has_function_privilege('anon','public.vendor_correct_recipient(uuid,text,text,text,text)','execute'),
 'anon cannot execute the correction command');
select ok(not has_function_privilege('service_role','public.vendor_correct_recipient(uuid,text,text,text,text)','execute'),
 'service_role cannot execute the correction command');
select ok(has_function_privilege('authenticated','public.vendor_correct_recipient(uuid,text,text,text,text)','execute'),
 'authenticated may call the command, which checks the admin role itself');
select ok(not has_table_privilege(role,'public.vendor_recipient_corrections',privilege),
 format('%s has no %s on the correction record',role,privilege))
 from unnest(array['anon','authenticated','service_role']) role,
  unnest(array['SELECT','INSERT','UPDATE','DELETE']) privilege;
select ok((select relrowsecurity from pg_class where oid='public.vendor_recipient_corrections'::regclass),
 'Row level security is on for the correction record');
select ok(not has_function_privilege(role,'private.vendor_reviewed_recipient(uuid,uuid)','execute'),
 format('%s cannot call the recipient resolver directly',role))
 from unnest(array['anon','authenticated','service_role']) role;

-- What a correction refuses.
select pg_temp.operator();
select throws_ok($$select public.vendor_correct_recipient('c1391000-0000-4000-8000-00000000000a','typo-a@example.invalid','not-an-address','Synthetic','bad-format')$$,
 'P0001','Valid recipient email required','A malformed address is refused');
select throws_ok($$select public.vendor_correct_recipient('c1391000-0000-4000-8000-00000000000a','typo-a@example.invalid','two words@example.invalid','Synthetic','bad-space')$$,
 'P0001','Valid recipient email required','An address with a space is refused');
select throws_ok($$select public.vendor_correct_recipient('c1391000-0000-4000-8000-00000000000a','typo-a@example.invalid',repeat('a',250)||'@example.invalid','Synthetic','too-long')$$,
 'P0001','Valid recipient email required','An address longer than 254 characters is refused');
select throws_ok($$select public.vendor_correct_recipient('c1391000-0000-4000-8000-00000000000a','typo-a@example.invalid','fixed-a@example.invalid','  ','blank-reason')$$,
 'P0001','Reason and idempotency key required','A blank reason is refused');
select throws_ok($$select public.vendor_correct_recipient('c1391000-0000-4000-8000-00000000000a','typo-a@example.invalid','fixed-a@example.invalid','Synthetic',' ')$$,
 'P0001','Reason and idempotency key required','A blank idempotency key is refused');
select throws_ok($$select public.vendor_correct_recipient('c1391000-0000-4000-8000-00000000000a','someone-else@example.invalid','fixed-a@example.invalid','Synthetic','stale')$$,
 'P0001','Recipient changed; reload before correcting','A correction of an address the operator was not shown is refused');
select throws_ok($$select public.vendor_correct_recipient('c1391000-0000-4000-8000-00000000000a','typo-a@example.invalid',' TYPO-A@example.invalid','Synthetic','same')$$,
 'P0001','Corrected recipient must differ from the current recipient','A correction to the same address, after normalizing, is refused');
select throws_ok($$select public.vendor_correct_recipient('c1391000-0000-4000-8000-0000000000ff','typo-a@example.invalid','fixed-a@example.invalid','Synthetic','missing')$$,
 'P0001','Onboarding record not found','A provider without onboarding is refused');
select is((select count(*) from public.vendor_recipient_corrections),0::bigint,'Refused corrections record nothing');

-- A provider with no invitation: the record, the readback, and nothing else changes.
select is(pg_temp.overview('c1391000-0000-4000-8000-00000000000a')->>'recipient_email','typo-a@example.invalid',
 'Before correction the recipient is the normalized submitted address');
select is(public.vendor_correct_recipient('c1391000-0000-4000-8000-00000000000a','Typo-A@example.invalid',' Fixed-A@Example.invalid ',
   ' Applicant confirmed by phone ','correct-a')-'superseded_attempt_id',
 jsonb_build_object('contractor_id','c1391000-0000-4000-8000-00000000000a','previous_email','typo-a@example.invalid',
   'corrected_email','fixed-a@example.invalid','recorded',true),
 'The correction reports the previous and corrected address');
select is((select row(r.submitted_email,r.previous_email,r.corrected_email,r.reason,r.actor,r.superseded_attempt_id,
   r.application_version_id,r.onboarding_revision)::text from public.vendor_recipient_corrections r where r.business_key='correct-a'),
 row('typo-a@example.invalid','typo-a@example.invalid','fixed-a@example.invalid','Applicant confirmed by phone',
   'c1390000-0000-4000-8000-000000000001'::uuid,null::uuid,pg_temp.version('c1392000-0000-4000-8000-00000000000a'),1)::text,
 'The record keeps the submitted, previous and corrected address, the trimmed reason, the operator and the version');
select ok((select created_at is not null from public.vendor_recipient_corrections where business_key='correct-a'),
 'The record is timestamped');
select is(pg_temp.overview('c1391000-0000-4000-8000-00000000000a')->>'recipient_email','fixed-a@example.invalid',
 'The invitation readback reports the corrected recipient');
select is(pg_temp.overview('c1391000-0000-4000-8000-00000000000a')->>'submitted_email','typo-a@example.invalid',
 'The invitation readback keeps the submitted address');
select is(jsonb_array_length(pg_temp.overview('c1391000-0000-4000-8000-00000000000a')->'recipient_corrections'),1,
 'The invitation readback lists the correction');
select is(pg_temp.overview('c1391000-0000-4000-8000-00000000000a')->'recipient_corrections'->0->>'actor_email',
 'correction-operator@example.invalid','The listed correction names the operator');
select is(public.vendor_account_link_overview('c1391000-0000-4000-8000-00000000000a')->>'recipient_email','fixed-a@example.invalid',
 'The account readback reports the corrected recipient');
select is(public.vendor_account_link_overview('c1391000-0000-4000-8000-00000000000a')->>'submitted_email','typo-a@example.invalid',
 'The account readback keeps the submitted address');
select is(pg_temp.untouched('c1391000-0000-4000-8000-00000000000a'),
 (select facts from baseline where id='c1391000-0000-4000-8000-00000000000a'),
 'Onboarding status and revision, the bound version, activation, marketing, evidence, events, links, versions and the application email are unchanged');

-- Replays and the append-only record.
select is(public.vendor_correct_recipient('c1391000-0000-4000-8000-00000000000a','fixed-a@example.invalid','fixed-a@example.invalid',
   'Applicant confirmed by phone','correct-a')->>'recorded','false','An exact replay returns the original result without recording again');
select throws_ok($$select public.vendor_correct_recipient('c1391000-0000-4000-8000-00000000000a','fixed-a@example.invalid','other-a@example.invalid','Applicant confirmed by phone','correct-a')$$,
 'P0001','Recipient correction idempotency conflict','The same key with a different address is a conflict');
select is((select count(*) from public.vendor_recipient_corrections where contractor_id='c1391000-0000-4000-8000-00000000000a'),1::bigint,
 'Replays record nothing new');
select throws_ok($$update public.vendor_recipient_corrections set corrected_email='other-a@example.invalid' where business_key='correct-a'$$,
 null,null,'The correction record cannot be rewritten');
select throws_ok($$delete from public.vendor_recipient_corrections where business_key='correct-a'$$,
 null,null,'The correction record cannot be deleted');

-- Account linking proves the identity against the corrected recipient.
select throws_ok($$select public.vendor_link_existing_account('c1391000-0000-4000-8000-00000000000a',1,'c1390000-0000-4000-8000-000000000003','Synthetic','link-typo')$$,
 'P0001','Account identity does not match the reviewed application recipient','An account at the submitted address can no longer be linked');
select is(public.vendor_link_existing_account('c1391000-0000-4000-8000-00000000000a',1,'c1390000-0000-4000-8000-000000000004','Synthetic','link-fixed')->>'auth_user_id',
 'c1390000-0000-4000-8000-000000000004','An account at the corrected address links');
select is((select recipient_email from public.vendor_account_link_decisions where business_key='link-fixed'),'fixed-a@example.invalid',
 'The link decision records the corrected recipient');
select throws_ok($$select public.vendor_correct_recipient('c1391000-0000-4000-8000-00000000000a','fixed-a@example.invalid','third-a@example.invalid','Synthetic','after-link')$$,
 'P0001','Recipient cannot change while an account is linked','Once an account is linked the recipient cannot be corrected');

-- A prepared invitation is superseded, and the next one goes to the corrected address.
select public.vendor_prepare_invitation('c1391000-0000-4000-8000-00000000000b','correction-prepare-b1',now()+interval '7 days');
create temp table attempts(key text primary key,id uuid);
insert into attempts values('b1',pg_temp.live('c1391000-0000-4000-8000-00000000000b'));
grant select on attempts to authenticated,service_role;
select is(public.vendor_correct_recipient('c1391000-0000-4000-8000-00000000000b','typo-b@example.invalid','fixed-b@example.invalid',
   'Misspelled domain','correct-b')->>'superseded_attempt_id',(select id::text from attempts where key='b1'),
 'The correction reports the prepared invitation it superseded');
select is((select status from public.vendor_invitation_attempts where id=(select id from attempts where key='b1')),'revoked',
 'The prepared invitation is closed as revoked');
select is((select row(previous_status,status,evidence,actor)::text from public.vendor_invitation_events
   where attempt_id=(select id from attempts where key='b1') order by created_at desc limit 1),
 row('prepared','revoked','Superseded by recipient correction: Misspelled domain','c1390000-0000-4000-8000-000000000001'::uuid)::text,
 'The closure is recorded as an invitation event with the reason and operator');
select is(pg_temp.live('c1391000-0000-4000-8000-00000000000b'),null,'No invitation is live after the correction');
select is((select marketing_enabled from public.contractors where id='c1391000-0000-4000-8000-00000000000b'),true,
 'The marketing flag is unchanged');
insert into attempts values('b2',public.vendor_prepare_invitation('c1391000-0000-4000-8000-00000000000b','correction-prepare-b2',now()+interval '7 days'));
select is(public.vendor_claim_invitation((select id from attempts where key='b2'))->>'recipient_email','fixed-b@example.invalid',
 'A new invitation is reserved for the corrected address');
select is((select recipient_email from public.vendor_invitation_dispatches where attempt_id=(select id from attempts where key='b2')),
 'fixed-b@example.invalid','The dispatch records the corrected address it uses');
update auth.users set invited_at=clock_timestamp() where id='c1390000-0000-4000-8000-000000000006';
select lives_ok($$select public.vendor_finish_invitation((select id from attempts where key='b2'),'c1390000-0000-4000-8000-000000000006')$$,
 'The Auth identity at the corrected address reconciles the dispatch');
select is((select row(state,auth_user_id)::text from public.vendor_invitation_dispatches where attempt_id=(select id from attempts where key='b2')),
 row('provider_accepted','c1390000-0000-4000-8000-000000000006'::uuid)::text,'The dispatch records the corrected recipient as Auth-accepted');

-- A sent invitation is superseded, so the misspelled address can no longer accept it.
insert into attempts values('c1',public.vendor_prepare_invitation('c1391000-0000-4000-8000-00000000000c','correction-prepare-c1',now()+interval '7 days'));
select public.vendor_claim_invitation((select id from attempts where key='c1'));
update auth.users set invited_at=clock_timestamp() where id='c1390000-0000-4000-8000-000000000005';
select public.vendor_finish_invitation((select id from attempts where key='c1'),'c1390000-0000-4000-8000-000000000005');
select is(public.vendor_correct_recipient('c1391000-0000-4000-8000-00000000000c','typo-c@example.invalid','fixed-c@example.invalid',
   'Applicant wrote back','correct-c')->>'superseded_attempt_id',(select id::text from attempts where key='c1'),
 'The correction supersedes the sent invitation');
select is((select status from public.vendor_invitation_attempts where id=(select id from attempts where key='c1')),'revoked',
 'The sent invitation is closed as revoked');
update auth.users set email_confirmed_at=now() where id='c1390000-0000-4000-8000-000000000005';
select set_config('request.jwt.claims','{"role":"authenticated","sub":"c1390000-0000-4000-8000-000000000005"}',true);
select throws_ok($$select public.vendor_accept_invitation((select id from attempts where key='c1'))$$,
 null,null,'The misspelled address cannot accept the superseded invitation');
select pg_temp.operator();
select is((select count(*) from public.vendor_invitation_acceptances where attempt_id=(select id from attempts where key='c1')),0::bigint,
 'No acceptance is recorded for the superseded invitation');

-- An unreconciled dispatch is reconciled first.
insert into attempts values('d1',public.vendor_prepare_invitation('c1391000-0000-4000-8000-00000000000d','correction-prepare-d1',now()+interval '7 days'));
select public.vendor_claim_invitation((select id from attempts where key='d1'));
select throws_ok($$select public.vendor_correct_recipient('c1391000-0000-4000-8000-00000000000d','typo-d@example.invalid','fixed-d@example.invalid','Synthetic','correct-d-started')$$,
 'P0001','Reconcile invitation before correcting the recipient','A reserved dispatch with no Auth result blocks a correction');
select public.vendor_finish_invitation((select id from attempts where key='d1'),null,'c1390000-0000-4000-8000-000000000001');
select throws_ok($$select public.vendor_correct_recipient('c1391000-0000-4000-8000-00000000000d','typo-d@example.invalid','fixed-d@example.invalid','Synthetic','correct-d-unknown')$$,
 'P0001','Reconcile invitation before correcting the recipient','An unknown dispatch result blocks a correction');
select is((select status from public.vendor_invitation_attempts where id=(select id from attempts where key='d1')),'unknown',
 'The unreconciled attempt is left as it was');

-- A linked account blocks a correction from the start.
update public.contractors set user_id='c1390000-0000-4000-8000-000000000007' where id='c1391000-0000-4000-8000-00000000000e';
select throws_ok($$select public.vendor_correct_recipient('c1391000-0000-4000-8000-00000000000e','linked-e@example.invalid','other-e@example.invalid','Synthetic','correct-e')$$,
 'P0001','Recipient cannot change while an account is linked','A provider with a linked account keeps its recipient');

-- A second correction builds on the first, and a new application version starts over.
select is(public.vendor_correct_recipient('c1391000-0000-4000-8000-00000000000c','fixed-c@example.invalid','fixed-c2@example.invalid',
   'Second correction','correct-c2')->>'previous_email','fixed-c@example.invalid','A second correction replaces the first');
select is((select array_agg(corrected_email order by sequence)::text from public.vendor_recipient_corrections
   where contractor_id='c1391000-0000-4000-8000-00000000000c'),'{fixed-c@example.invalid,fixed-c2@example.invalid}',
 'Both corrections stay on record');
select is(pg_temp.overview('c1391000-0000-4000-8000-00000000000c')->>'recipient_email','fixed-c2@example.invalid',
 'The newest correction is the recipient');
update public.vendor_applications set email='resubmitted-c@example.invalid' where id='c1392000-0000-4000-8000-00000000000c';
select public.vendor_begin_review('c1391000-0000-4000-8000-00000000000c',pg_temp.version('c1392000-0000-4000-8000-00000000000c'));
select is(pg_temp.overview('c1391000-0000-4000-8000-00000000000c')->>'recipient_email','resubmitted-c@example.invalid',
 'A new application version uses its own submitted address');
select is(jsonb_array_length(pg_temp.overview('c1391000-0000-4000-8000-00000000000c')->'recipient_corrections'),0,
 'Corrections to the earlier version are not listed against the new one');

-- The readback reports whether a sent email carried the whole-invitation link.
select is(pg_temp.overview('c1391000-0000-4000-8000-00000000000b')->'attempt'->>'open_link','false',
 'An email sent without a stored key is reported as the Auth link');
insert into private.provider_invitation_open_keys(source,attempt_id,key_hash)
 values('application',(select id from attempts where key='b2'),repeat('a',64));
select is(pg_temp.overview('c1391000-0000-4000-8000-00000000000b')->'attempt'->>'open_link','true',
 'An email sent with a stored key is reported as the invitation link');
update private.provider_invitation_open_keys set created_at=private.provider_invitation_open_link_since()-interval '1 second'
 where source='application' and attempt_id=(select id from attempts where key='b2');
select is(pg_temp.overview('c1391000-0000-4000-8000-00000000000b')->'attempt'->>'open_link','false',
 'A key stored before the hosted template used it is reported as the Auth link');
select is(private.provider_invitation_open_link_since(),'2026-12-03 17:14:32+00'::timestamptz,
 'The open-link cutoff is the verified hosted template time');
select is(pg_temp.overview('c1391000-0000-4000-8000-00000000000b')->'attempt'->>'dispatch_recipient','fixed-b@example.invalid',
 'The readback names the address the email was sent to');
select is((pg_temp.overview('c1391000-0000-4000-8000-00000000000b')->'attempt'->>'dispatched_at')::timestamptz,
 (select started_at from public.vendor_invitation_dispatches where attempt_id=(select id from attempts where key='b2')),
 'The readback reports when the dispatch was reserved');

select * from finish();
rollback;
