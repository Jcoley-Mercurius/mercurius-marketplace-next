-- Phase 7 C2a (TRACE-162): support acknowledgement and reply notice.
-- Plan: governance/PHASE-7-SUPPORT-NOTICES-C2A-PLAN.md (Part A, A-1..A-7, owner-approved 2026-11-30 ET).
-- Record: governance/PHASE-7-SUPPORT-NOTICES-C2A.md.
--
-- 1. private.support_notice_recipient(t): the ticket's user, only when that user can open the ticket
--    (private.support_is_requester evaluated for the recipient instead of the caller) and holds the
--    homeowner or vendor role (the guards that render SupportCenter at /support and /vendor/support).
--    Read only; no predicate, policy or grant changes, so ticket access is not broadened. Eligibility is
--    decided when a notice is created; a later role change does not alter a stored notice.
-- 2. open_support_ticket: on the non-replay path only, one in-app acknowledgement to the requester when
--    the helper returns them (A-1..A-4). Not a support message: first_response_at and T-8 are unchanged.
-- 3. post_support_message: an operator reply notifies the helper's recipient, or nobody (A-5, 7.5D F-1).
--    The result gains participant_notification_created: true only when this call inserted a
--    participant notification (false for a replay, a requester message, or no eligible recipient).
--
-- Signatures, grants, replay branches, the admin loops and every other ticket source are unchanged.
-- Forward-only: a rollback is a reviewed migration restoring the 20261103001000 bodies.

create function private.support_notice_recipient(t public.support_tickets) returns uuid
language sql stable set search_path = '' as $$
  select t.user_id
  where t.user_id is not null
    and (t.opened_by is null or t.opened_by = t.user_id)
    and (coalesce(public.has_role(t.user_id, 'homeowner'), false)
         or coalesce(public.has_role(t.user_id, 'vendor'), false))
$$;
revoke all on function private.support_notice_recipient(public.support_tickets) from public, anon, authenticated;

create or replace function public.open_support_ticket(_request_key uuid, _subject text, _description text, _job_id uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare t public.support_tickets; r public.service_requests; subj text := btrim(coalesce(_subject, ''));
  body text := btrim(coalesce(_description, '')); admin_id uuid; recipient uuid;
begin
  if auth.uid() is null then raise exception 'Sign in to contact support' using errcode = '42501'; end if;
  if _request_key is null then raise exception 'Request key required' using errcode = '22023'; end if;
  if length(subj) not between 1 and 160 then raise exception 'Add a subject of up to 160 characters' using errcode = '22023'; end if;
  if length(body) not between 1 and 4000 then raise exception 'Describe the issue in up to 4,000 characters' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('support:' || auth.uid()::text || ':' || _request_key::text, 0));
  select * into t from public.support_tickets where opened_by = auth.uid() and request_key = _request_key;
  if t.id is not null then
    if (t.subject, t.description, t.job_id) is distinct from (subj, body, _job_id::text) then
      raise exception 'This request key was already used for a different request' using errcode = '22023';
    end if;
    return jsonb_build_object('ticket_id', t.id, 'ticket_number', t.ticket_number, 'replayed', true);
  end if;
  if _job_id is not null then
    select sr.* into r from public.service_requests sr where sr.id = _job_id;
    if r.id is null or not (r.customer_id = auth.uid()
        or exists(select 1 from public.contractors c where c.id = r.contractor_id and c.user_id = auth.uid())) then
      raise exception 'Link a service you are part of' using errcode = '42501';
    end if;
  end if;
  insert into public.support_tickets(user_id, subject, description, issue_type, job_id, opened_by, request_key)
    values (auth.uid(), subj, body, 'general', _job_id::text, auth.uid(), _request_key) returning * into t;
  for admin_id in select user_id from public.user_roles where role = 'admin' loop
    perform public.notify_user(admin_id, 'support', 'info', 'Support request ' || t.ticket_number, subj, '/admin/tickets', _job_id, r.contractor_id);
  end loop;
  -- C2a A-1..A-4: the acknowledgement. Fixed text, no ticket number, subject or free text; Support link.
  recipient := private.support_notice_recipient(t);
  if recipient is not null then
    perform public.notify_user(recipient, 'support', 'info', 'Support request received',
      'Your support request has been saved. You can view its status and any replies in Support.', '/support', null, null);
  end if;
  return jsonb_build_object('ticket_id', t.id, 'ticket_number', t.ticket_number, 'replayed', false);
end $$;

create or replace function public.post_support_message(_ticket_id uuid, _request_key uuid, _body text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare t public.support_tickets; operator boolean := private.support_is_operator(); admin_id uuid; result jsonb;
  recipient uuid; notified boolean := false;
begin
  if auth.uid() is null then raise exception 'Sign in to contact support' using errcode = '42501'; end if;
  select * into t from public.support_tickets where id = _ticket_id for update;
  if t.id is null or not (operator or private.support_is_requester(t)) then
    raise exception 'Not your support request' using errcode = '42501';
  end if;
  if not operator and t.status not in ('open', 'in-progress')
      and not exists(select 1 from public.support_ticket_messages where author_id = auth.uid() and request_key = _request_key) then
    raise exception 'This request is %. Open a new request if you still need help', t.status using errcode = '22023';
  end if;
  result := private.support_message_insert(t, _request_key, _body, case when operator then 'operations' else 'requester' end, 'participant');
  if not operator and not (result->>'replayed')::boolean then
    for admin_id in select user_id from public.user_roles where role = 'admin' loop
      perform public.notify_user(admin_id, 'support', 'info', 'Reply on ' || t.ticket_number, t.subject, '/admin/tickets', null, null);
    end loop;
  elsif operator and not (result->>'replayed')::boolean then
    -- C2a A-5 (7.5D F-1): only a participant who can open the ticket, or nobody.
    recipient := private.support_notice_recipient(t);
    if recipient is not null then
      perform public.notify_user(recipient, 'support', 'info', 'Mercurius replied on ' || t.ticket_number, t.subject, '/support', null, null);
      notified := true;
    end if;
  end if;
  return result || jsonb_build_object('participant_notification_created', notified);
end $$;
