-- Phase 7 C2a (TRACE-162): read-only hosted readback for migration 20261208001000.
-- Run with: supabase db query --linked -f scripts/support-notices-readback.sql -o table
-- Expected values: governance/PHASE-7-SUPPORT-NOTICES-C2A.md §8.2. Reads catalog and migration
-- metadata only; no table row, user or notification is read.
select 'latest' as k, string_agg(version, ',' order by version desc) as v
  from (select version from supabase_migrations.schema_migrations order by version desc limit 3) m
union all select 'c2a_recorded', count(*)::text from supabase_migrations.schema_migrations where version = '20261208001000'
union all select 'migrations', count(*)::text from supabase_migrations.schema_migrations
union all select 'open_support_ticket', md5(pg_get_functiondef('public.open_support_ticket(uuid,text,text,uuid)'::regprocedure)) || ' '
  || coalesce((select proacl::text from pg_proc where oid = 'public.open_support_ticket(uuid,text,text,uuid)'::regprocedure), '')
union all select 'post_support_message', md5(pg_get_functiondef('public.post_support_message(uuid,uuid,text)'::regprocedure)) || ' '
  || coalesce((select proacl::text from pg_proc where oid = 'public.post_support_message(uuid,uuid,text)'::regprocedure), '')
union all select 'helper', coalesce((select md5(pg_get_functiondef(p.oid)) || ' ' || coalesce(p.proacl::text, '')
  from pg_proc p where p.oid = to_regprocedure('private.support_notice_recipient(public.support_tickets)')), 'absent')
union all select 'helper_client_execute', coalesce(string_agg(r, ','), 'none') from unnest(array['anon','authenticated','service_role']) r
  where to_regprocedure('private.support_notice_recipient(public.support_tickets)') is not null
    and has_function_privilege(r, 'private.support_notice_recipient(public.support_tickets)', 'execute')
union all select 'not_changed', md5(string_agg(p.oid::regprocedure::text || '=' || md5(pg_get_functiondef(p.oid)), ',' order by p.oid::regprocedure::text))
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where (n.nspname, p.proname) in (('private','support_is_requester'),('public','my_support_tickets'),('public','support_ticket_detail'),('public','admin_support_queue'),
    ('private','support_first_response_at'),('public','admin_detect_sla_breaches'),('public','notify_user'),('public','has_role'),('private','support_message_insert'),
    ('private','support_ticket_json'),('private','support_is_operator'),('public','add_support_note'),('public','admin_update_support_ticket'),
    ('private','support_response_deadline'),('private','route_support_ticket'),('private','support_ticket_stamp'),
    ('public','record_job_operation'),('public','respond_to_reschedule_request'),('public','homeowner_raise_dispute'),('public','appeal_dispute_resolution'),
    ('public','appeal_job_review'),('public','homeowner_request_plan_stop'))
union all select 'notifications_policies', count(*)::text from pg_policy where polrelid = 'public.notifications'::regclass;
