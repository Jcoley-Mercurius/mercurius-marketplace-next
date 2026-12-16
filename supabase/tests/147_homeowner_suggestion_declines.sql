begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- TRACE-173 / DEC-2026-087 item 4: a declined suggestion stays declined across requests for that
-- service (20261219001000). Synthetic fixture only.
insert into auth.users(id,raw_user_meta_data) values
 ('a1470000-0000-4000-8000-000000000001','{}'),('a1470000-0000-4000-8000-000000000002','{}');
create function pg_temp.act(n integer) returns text language sql as $$
 select set_config('request.jwt.claims','{"role":"authenticated","sub":"a1470000-0000-4000-8000-00000000000'||n||'"}',true) $$;
create function pg_temp.svc(n integer) returns text language sql stable as $$
 select id from public.services_catalog order by id offset n-1 limit 1 $$;

select ok((select count(*) from public.services_catalog)>=3,'The catalog has services to pair');
select ok(not has_table_privilege('authenticated','public.homeowner_suggestion_declines','select')
  and not has_table_privilege('authenticated','public.homeowner_suggestion_declines','insert')
  and not has_table_privilege('anon','public.homeowner_suggestion_declines','select'),'The browser reaches the table only through its functions');
select ok((select relrowsecurity from pg_class where oid='public.homeowner_suggestion_declines'::regclass),'Row security is on');
select ok(not has_function_privilege('anon','public.homeowner_declined_suggestions()','execute')
  and not has_function_privilege('anon','public.homeowner_decline_suggestion(text,text)','execute'),'A signed-out visitor cannot call either function');
select ok(has_function_privilege('authenticated','public.homeowner_declined_suggestions()','execute')
  and has_function_privilege('authenticated','public.homeowner_decline_suggestion(text,text)','execute'),'A signed-in homeowner can');

select set_config('request.jwt.claims','',true);
select throws_ok($$select public.homeowner_declined_suggestions()$$,'42501','Homeowner authorization required','Reading needs a signed-in account');
select throws_ok($$select public.homeowner_decline_suggestion(pg_temp.svc(1),pg_temp.svc(2))$$,'42501','Homeowner authorization required','Declining needs a signed-in account');

select pg_temp.act(1);
select is(public.homeowner_declined_suggestions(),'[]'::jsonb,'Nothing is declined at first');
select lives_ok($$select public.homeowner_decline_suggestion(pg_temp.svc(1),pg_temp.svc(2))$$,'A homeowner declines a suggestion');
select lives_ok($$select public.homeowner_decline_suggestion(pg_temp.svc(1),pg_temp.svc(2))$$,'Declining again is not an error');
select is(public.homeowner_declined_suggestions(),
  jsonb_build_array(jsonb_build_object('service_id',pg_temp.svc(1),'suggested_service_id',pg_temp.svc(2))),'It is recorded once');
select is((select count(*)::int from public.homeowner_suggestion_declines),1,'One row');
select lives_ok($$select public.homeowner_decline_suggestion(pg_temp.svc(3),pg_temp.svc(2))$$,'The same suggestion can be declined for another service');
select is(jsonb_array_length(public.homeowner_declined_suggestions()),2,'Declines are kept per service being requested');
select throws_ok($$select public.homeowner_decline_suggestion(pg_temp.svc(1),pg_temp.svc(1))$$,'22023','Unknown service','A service is not a suggestion for itself');
select throws_ok($$select public.homeowner_decline_suggestion(pg_temp.svc(1),'synthetic-not-a-service')$$,'22023','Unknown service','An unknown suggestion is refused');
select throws_ok($$select public.homeowner_decline_suggestion('synthetic-not-a-service',pg_temp.svc(1))$$,'22023','Unknown service','An unknown service is refused');
select throws_ok($$select public.homeowner_decline_suggestion(null,pg_temp.svc(1))$$,'22023','Unknown service','A missing service is refused');

select pg_temp.act(2);
select is(public.homeowner_declined_suggestions(),'[]'::jsonb,'Another homeowner sees none of them');
select lives_ok($$select public.homeowner_decline_suggestion(pg_temp.svc(1),pg_temp.svc(2))$$,'And declines for themselves');
select pg_temp.act(1);
select is(jsonb_array_length(public.homeowner_declined_suggestions()),2,'Which leaves the first homeowner''s list unchanged');

-- A preference only: nothing about requests, prices or admission is touched.
select is((select count(*)::int from pg_trigger where tgrelid='public.homeowner_suggestion_declines'::regclass and not tgisinternal),0,'The table has no triggers');
select is((select count(*)::int from pg_constraint where confrelid='public.homeowner_suggestion_declines'::regclass),0,'Nothing references it');

select set_config('request.jwt.claims','',true);
delete from auth.users where id='a1470000-0000-4000-8000-000000000001';
select is((select count(*)::int from public.homeowner_suggestion_declines where customer_id='a1470000-0000-4000-8000-000000000001'),0,'Deleting the account removes its declines');

select * from finish();
rollback;
