-- Phase 7 M1-A (TRACE-162, closeout checklist item 6; M1 defect D-1): link each audited admin or
-- operations action to the in-app messages it caused.
-- Authority: K-8 (owner, 2026-12-07 ET: "I authorize K-8 for M1-A implementation only, as one bounded
-- Phase 7 PR") and Q-6 option A (retain RC-1, RC-2 and RC-3 together for seven years from RC-3.closed_at;
-- no purge or scheduler). Plan: governance/PHASE-7-AUDIT-COMPLETENESS-M1-REPAIR-PLAN.md revision 3, §3.
-- Record: governance/PHASE-7-AUDIT-COMPLETENESS-M1A.md. Governs MPS §9 ("affected user communication").
--
-- Additive. Three private append-only tables, seven private functions, an AFTER INSERT trigger on
-- public.notifications and a deferred constraint trigger. Eight client-callable commands are restated
-- from their live definitions with capture lines only: begin after their replay and stale checks, the
-- audit-row lookup, the expected count, end. Their signatures, grants, return values, error codes,
-- locks (apart from one share lock named in record_job_operation), messages and participant-visible
-- writes are unchanged. No money function, matcher function or notification producer is restated; the
-- promotion-money fingerprint and the matcher pin are unchanged. No purge, scheduler or reader is added.
--
-- How a capture works. audit_capture_begin opens a capture: a session row in this transaction (keyed by
-- the top-level transaction ID), pushed on top of any open one, and a transaction-local pointer
-- (mercurius.audit_capture) to it. The trigger on public.notifications copies each new message's
-- metadata into the innermost open capture of its transaction, and refuses the insert if the pointer
-- disagrees with the private state. audit_capture_end checks the count against the command's own
-- expected range (never derived from captured rows), checks the copies, binds the capture to its audit
-- row and pops it. A deferred constraint trigger makes commit fail if any capture opened in the
-- transaction was not closed, including one with no messages. The pointer authorizes nothing.

-- 1. Tables (plan §3.1). Private, RLS on, no policies, no grants to API roles. Append-only. ------------
create table private.audit_capture_sessions (
  capture_id uuid primary key default gen_random_uuid(),
  xact_id xid8 not null,
  source text not null check (source in ('admin_request_actions', 'job_events', 'job_operations',
    'job_operation_adjustments', 'dispute_decisions', 'review_history', 'vendor_package_price_corrections',
    'job_replacement_proposals')),
  parent_id uuid references private.audit_capture_sessions(capture_id),
  depth smallint not null check (depth >= 0),
  actor uuid,
  opened_at timestamptz not null default clock_timestamp(),
  check ((parent_id is null) = (depth = 0))
);
create index audit_capture_sessions_xact on private.audit_capture_sessions(xact_id);

-- No foreign key to public.notifications: recipients delete their own rows (M1 F-2), and the audit copy
-- outlives the message (Q-6 option A). The message body is not copied (A-3).
create table private.audit_communications (
  notification_id uuid primary key,
  capture_id uuid not null references private.audit_capture_sessions(capture_id),
  recipient_id uuid not null,
  type text not null,
  severity text not null,
  title text not null,
  link text,
  created_at timestamptz not null default clock_timestamp()
);
create index audit_communications_capture on private.audit_communications(capture_id);

-- communication_count 0 records "none sent" positively.
create table private.audit_communication_captures (
  capture_id uuid primary key references private.audit_capture_sessions(capture_id),
  source text not null,
  -- The audit row's key as text: seven sources have uuid keys, vendor_package_price_corrections a bigint.
  audit_row_id text not null,
  communication_count integer not null check (communication_count >= 0),
  expected_min integer not null,
  expected_max integer not null,
  closed_at timestamptz not null default clock_timestamp(),
  unique (source, audit_row_id),
  check (0 <= expected_min and expected_min <= communication_count and communication_count <= expected_max)
);

-- Retention (Q-6 option A, owner 2026-12-07 ET): RC-1 (sessions), RC-2 (communications) and RC-3
-- (closed captures) are kept together, as one unit, for seven years from the RC-3 row's closed_at.
-- public.notifications keeps its own class. Nothing here deletes rows; any purge is a separate package.
comment on table private.audit_capture_sessions is
  'M1-A RC-1. Retained with its RC-2 and RC-3 rows for 7 years from RC-3.closed_at (Q-6 option A). Append-only; no purge exists.';
comment on table private.audit_communications is
  'M1-A RC-2. Retained with its capture for 7 years from RC-3.closed_at (Q-6 option A). Append-only; no purge exists.';
comment on table private.audit_communication_captures is
  'M1-A RC-3. Retained with its RC-1 and RC-2 rows for 7 years from closed_at (Q-6 option A). Append-only; no purge exists.';

alter table private.audit_capture_sessions enable row level security;
alter table private.audit_communications enable row level security;
alter table private.audit_communication_captures enable row level security;
revoke all on private.audit_capture_sessions, private.audit_communications, private.audit_communication_captures
  from public, anon, authenticated, service_role;

create trigger audit_sessions_append_only before update or delete on private.audit_capture_sessions
  for each row execute function private.refuse_history_change();
create trigger audit_sessions_no_truncate before truncate on private.audit_capture_sessions
  for each statement execute function private.refuse_history_change();
create trigger audit_communications_append_only before update or delete on private.audit_communications
  for each row execute function private.refuse_history_change();
create trigger audit_communications_no_truncate before truncate on private.audit_communications
  for each statement execute function private.refuse_history_change();
create trigger audit_communication_captures_append_only before update or delete on private.audit_communication_captures
  for each row execute function private.refuse_history_change();
create trigger audit_communication_captures_no_truncate before truncate on private.audit_communication_captures
  for each statement execute function private.refuse_history_change();

-- 2. Helpers (plan §3.2, §3.3). Error texts are fixed: they name the rule and never a capture ID,
-- message ID, recipient or count, because a client sees the error of the command it called (N-6). ---------

-- The innermost open capture of this transaction, or a row of nulls.
create function private.audit_capture_innermost()
returns private.audit_capture_sessions
language sql stable security definer set search_path = '' as $$
  select s.* from private.audit_capture_sessions s
  where s.xact_id = pg_current_xact_id()
    and not exists (select 1 from private.audit_communication_captures c where c.capture_id = s.capture_id)
  order by s.depth desc
  limit 1
$$;

create function private.audit_capture_begin(p_source text)
returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  open private.audit_capture_sessions;
  ptr text := coalesce(current_setting('mercurius.audit_capture', true), '');
  id uuid;
begin
  if p_source is null or p_source not in ('admin_request_actions', 'job_events', 'job_operations',
      'job_operation_adjustments', 'dispute_decisions', 'review_history', 'vendor_package_price_corrections',
      'job_replacement_proposals') then
    raise exception 'audit capture source is not recognised' using errcode = '22023';
  end if;
  open := private.audit_capture_innermost();
  if ptr <> coalesce(open.capture_id::text, '') then
    raise exception 'audit capture state is inconsistent' using errcode = '55000';
  end if;
  insert into private.audit_capture_sessions(xact_id, source, parent_id, depth, actor)
    values (pg_current_xact_id(), p_source, open.capture_id, coalesce(open.depth + 1, 0), auth.uid())
    returning capture_id into id;
  perform set_config('mercurius.audit_capture', id::text, true);
  return id;
end $$;

-- Every notification insert in the database. With nothing open (and no pointer) it does nothing.
create function private.audit_capture_communication()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  open private.audit_capture_sessions := private.audit_capture_innermost();
  ptr text := coalesce(current_setting('mercurius.audit_capture', true), '');
begin
  if open.capture_id is null and ptr = '' then return new; end if;
  if ptr <> coalesce(open.capture_id::text, '') then
    raise exception 'message attributed to an unknown, closed or foreign audit capture' using errcode = '55000';
  end if;
  insert into private.audit_communications(notification_id, capture_id, recipient_id, type, severity, title, link)
    values (new.id, open.capture_id, new.user_id, new.type, new.severity, new.title, new.link);
  return new;
end $$;

create function private.audit_capture_end(p_capture uuid, p_source text, p_audit_row_id text,
  p_expected_min integer, p_expected_max integer)
returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  s private.audit_capture_sessions;
  open private.audit_capture_sessions;
  ptr text := coalesce(current_setting('mercurius.audit_capture', true), '');
  found_row boolean;
  n integer;
begin
  if p_capture is null or p_source is null or p_audit_row_id is null then
    raise exception 'audit capture arguments are required' using errcode = '22023';
  end if;
  if p_expected_min is null or p_expected_max is null or p_expected_min < 0 or p_expected_min > p_expected_max then
    raise exception 'audit capture expected bounds are invalid' using errcode = '22023';
  end if;
  select * into s from private.audit_capture_sessions where capture_id = p_capture;
  if s.capture_id is null or s.xact_id <> pg_current_xact_id() or s.source <> p_source
     or exists (select 1 from private.audit_communication_captures c where c.capture_id = p_capture) then
    raise exception 'audit capture is not open in this transaction' using errcode = '55000';
  end if;
  open := private.audit_capture_innermost();
  if open.capture_id is distinct from p_capture or ptr <> p_capture::text then
    raise exception 'out-of-order close of an audit capture' using errcode = '55000';
  end if;
  -- A disabled trigger, or replica mode, would miss messages silently.
  if not exists (select 1 from pg_catalog.pg_trigger t
      where t.tgrelid = 'public.notifications'::regclass and t.tgname = 'audit_capture_communication' and t.tgenabled in ('O', 'A'))
     or current_setting('session_replication_role') <> 'origin' then
    raise exception 'audit capture is not live' using errcode = '55000';
  end if;
  -- One fixed branch per source; no SQL is built from input. The key is compared as text so a malformed
  -- key is simply not found.
  if p_source = 'admin_request_actions' then
    found_row := exists (select 1 from private.admin_request_actions a where a.request_key::text = p_audit_row_id);
  elsif p_source = 'job_events' then
    found_row := exists (select 1 from public.job_events a where a.id::text = p_audit_row_id);
  elsif p_source = 'job_operations' then
    found_row := exists (select 1 from public.job_operations a where a.id::text = p_audit_row_id);
  elsif p_source = 'job_operation_adjustments' then
    found_row := exists (select 1 from public.job_operation_adjustments a where a.id::text = p_audit_row_id);
  elsif p_source = 'dispute_decisions' then
    found_row := exists (select 1 from public.dispute_decisions a where a.id::text = p_audit_row_id);
  elsif p_source = 'review_history' then
    found_row := exists (select 1 from public.review_history a where a.id::text = p_audit_row_id);
  elsif p_source = 'vendor_package_price_corrections' then
    found_row := exists (select 1 from private.vendor_package_price_corrections a where a.id::text = p_audit_row_id);
  elsif p_source = 'job_replacement_proposals' then
    found_row := exists (select 1 from public.job_replacement_proposals a where a.id::text = p_audit_row_id);
  else
    found_row := false;
  end if;
  if not found_row then
    raise exception 'audited action row not found' using errcode = '55000';
  end if;
  select count(*)::integer into n from private.audit_communications m where m.capture_id = p_capture;
  if n < p_expected_min or n > p_expected_max then
    raise exception 'audit capture message count outside expected range' using errcode = '55000';
  end if;
  if exists (select 1 from private.audit_communications m where m.capture_id = p_capture and not exists (
      select 1 from public.notifications x where x.id = m.notification_id and x.user_id = m.recipient_id
        and x.type = m.type and x.severity = m.severity and x.title = m.title and x.link is not distinct from m.link)) then
    raise exception 'captured message does not match its notification' using errcode = '55000';
  end if;
  insert into private.audit_communication_captures(capture_id, source, audit_row_id, communication_count, expected_min, expected_max)
    values (p_capture, p_source, p_audit_row_id, n, p_expected_min, p_expected_max);
  perform set_config('mercurius.audit_capture', coalesce(s.parent_id::text, ''), true);
  return n;
end $$;

-- Commit-time check, one deferred event per opened capture. Events of rolled-back subtransactions are
-- discarded with them.
create function private.audit_capture_require_closed()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare c private.audit_communication_captures;
begin
  select * into c from private.audit_communication_captures where capture_id = new.capture_id;
  if c.capture_id is null then
    raise exception 'audit capture opened and not finalized' using errcode = '55000';
  end if;
  if c.communication_count <> (select count(*) from private.audit_communications m where m.capture_id = new.capture_id) then
    raise exception 'finalized audit capture count does not match its messages' using errcode = '55000';
  end if;
  return null;
end $$;

-- P-04 (plan §3.5.1): the request's matcher runs, read before the matcher call.
create function private.audit_matcher_runs(p_request uuid)
returns uuid[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(m.id order by m.id), '{}'::uuid[]) from private.matching_runs m where m.request_id = p_request
$$;

-- P-04: how many messages the matcher call between the two reads caused, from the matcher's own records.
-- Only this transaction can add runs for the request: every matcher caller holds the request advisory
-- lock, which the command holds to commit. An offer message is create_job_offer_internal's insert
-- condition (the offered provider has a user; that function share-locks the provider row before its
-- insert). A consent or exhaustion notice is record_matching_run's condition (not a plan visit, the
-- request has a homeowner); a run row exists only when the state changed, the notice's other condition.
create function private.audit_expected_matcher_messages(p_request uuid, p_prior_runs uuid[], p_offer uuid)
returns integer
language plpgsql stable security definer set search_path = '' as $$
declare
  runs private.matching_runs[];
  run private.matching_runs;
  req public.service_requests;
  target text;
begin
  runs := array(select m from private.matching_runs m
    where m.request_id = p_request and not (m.id = any(coalesce(p_prior_runs, '{}'::uuid[]))));
  if cardinality(runs) = 0 then return 0; end if;
  if cardinality(runs) > 1 then
    raise exception 'matcher wrote more than one run' using errcode = '55000';
  end if;
  run := runs[1];
  if run.outcome = 'offered' then
    if run.offer_id is distinct from p_offer then
      raise exception 'matcher record is inconsistent with its result' using errcode = '55000';
    end if;
    return (exists (select 1 from public.job_match_attempts a join public.contractors c on c.id = a.contractor_id
      where a.id = p_offer and c.user_id is not null))::integer;
  end if;
  select * into req from public.service_requests where id = p_request;
  target := case run.outcome when 'consent_needed' then 'awaiting_consent' when 'exhausted' then 'exhausted' end;
  if p_offer is not null or req.matching_status is distinct from target then
    raise exception 'matcher record is inconsistent with its result' using errcode = '55000';
  end if;
  return (not run.plan_visit and req.customer_id is not null)::integer;
end $$;

revoke all on function private.audit_capture_innermost(), private.audit_capture_begin(text),
  private.audit_capture_communication(), private.audit_capture_end(uuid, text, text, integer, integer),
  private.audit_capture_require_closed(), private.audit_matcher_runs(uuid),
  private.audit_expected_matcher_messages(uuid, uuid[], uuid)
  from public, anon, authenticated, service_role;

-- 3. Triggers. -------------------------------------------------------------------------------------
create trigger audit_capture_communication after insert on public.notifications
  for each row execute function private.audit_capture_communication();
create constraint trigger audit_capture_require_closed after insert on private.audit_capture_sessions
  deferrable initially deferred for each row execute function private.audit_capture_require_closed();

-- 4. The eight restated commands (plan §3.5). Each is its live definition with the capture lines added;
-- SQL 143 C holds the pre-migration text, md5-checked, and compares participant outputs old against new.

CREATE OR REPLACE FUNCTION public.admin_transition_job_status_expected(p_job uuid, p_expected_updated_at timestamp with time zone, p_key uuid, p_to_status request_status, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor uuid := private.require_admin();
  reason text := btrim(coalesce(p_reason, ''));
  payload jsonb := jsonb_build_object('to_status', p_to_status, 'reason', reason,
    'expected_updated_at', private.version_text(p_expected_updated_at));
  r public.service_requests;
  prior jsonb;
  outcome public.request_status;
  result jsonb;
  cap uuid;
begin
  if p_key is null or p_expected_updated_at is null then raise exception 'Request key and version required' using errcode = '22023'; end if;
  if length(reason) = 0 then raise exception 'Enter the reason for the status change' using errcode = '22023'; end if;
  -- A1-F01: request advisory lock first, then the row (the lifecycle lock order).
  perform pg_advisory_xact_lock(hashtextextended(p_job::text, 0));
  select * into r from public.service_requests where id = p_job for update;
  if not found then raise exception 'Request not found' using errcode = 'P0002'; end if;
  prior := private.admin_request_action_replay(p_key, p_job, actor, 'status_change', payload);
  if prior is not null then return prior; end if;
  if r.updated_at <> p_expected_updated_at then
    raise exception 'This request changed since you opened it; review the current state' using errcode = '40001';
  end if;
  -- M1-A (D-1): bind the messages this change causes to its admin_request_actions row. transition_job_status
  -- sends 0, 1 or 2 depending on the target (its notice branches, pinned in SQL 143).
  cap := private.audit_capture_begin('admin_request_actions');
  outcome := public.transition_job_status(p_job, p_to_status, reason, '{}'::jsonb);
  select jsonb_build_object('request_id', p_job, 'from_status', r.status, 'status', outcome, 'updated_at', s.updated_at, 'replayed', false)
    into result from public.service_requests s where s.id = p_job;
  insert into private.admin_request_actions(request_key, request_id, actor, action, payload, result, reason)
    values (p_key, p_job, actor, 'status_change', payload, result, reason);
  perform private.audit_capture_end(cap, 'admin_request_actions', p_key::text, 0, 2);
  return result;
end $function$;

CREATE OR REPLACE FUNCTION public.create_job_offer(_request_id uuid, _contractor_id uuid, _package_id uuid DEFAULT NULL::uuid, _package_tier_id uuid DEFAULT NULL::uuid, _force boolean DEFAULT false, _reason text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
DECLARE before_state jsonb; result uuid;
  cap uuid; prior_offers uuid[]; prior_events uuid[]; audit_id uuid; expected integer;
BEGIN
  IF NOT COALESCE(public.has_role(auth.uid(),'admin'),false) AND COALESCE(auth.role(),'') <> 'service_role' THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE='42501';
  END IF;
  IF NULLIF(btrim(_reason),'') IS NULL THEN RAISE EXCEPTION 'Assignment reason required' USING ERRCODE='22023'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(_request_id::text,0));
  SELECT jsonb_build_object('contractor_id',contractor_id,'status',status,'matching_status',matching_status)
    INTO before_state FROM public.service_requests WHERE id=_request_id FOR UPDATE;
  -- M1-A (D-1): bind the offer message to this override's job_events row. The offers and override events
  -- already on the request are read under the request lock, so the ones this call adds can be told apart.
  cap := private.audit_capture_begin('job_events');
  prior_offers := array(SELECT a.id FROM public.job_match_attempts a WHERE a.service_request_id=_request_id);
  prior_events := array(SELECT e.id FROM public.job_events e WHERE e.job_id=_request_id AND e.metadata->>'action'='admin_offer_override');
  result := private.create_job_offer_internal(_request_id,_contractor_id,_package_id,_package_tier_id,_force);
  PERFORM public.log_job_event(_request_id,'status_changed',auth.uid(),jsonb_build_object(
    'action','admin_offer_override','before',before_state,'contractor_id',_contractor_id,'offer_id',result,'reason',btrim(_reason)));
  audit_id := (SELECT e.id FROM public.job_events e WHERE e.job_id=_request_id AND e.metadata->>'action'='admin_offer_override'
    AND e.metadata->>'offer_id'=result::text AND NOT (e.id = ANY(prior_events)));
  -- create_job_offer_internal messages the offered provider only when it makes a new offer and that provider
  -- has a user (its own insert condition). It share-locks the provider row before that insert, so the link
  -- read here is the one the insert saw. Returning an existing pending offer sends nothing.
  expected := CASE WHEN result = ANY(prior_offers) THEN 0 ELSE (SELECT count(*)::integer FROM public.job_match_attempts a
    JOIN public.contractors c ON c.id=a.contractor_id WHERE a.id=result AND c.user_id IS NOT NULL) END;
  PERFORM private.audit_capture_end(cap, 'job_events', audit_id::text, expected, expected);
  RETURN result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.record_job_operation(_job_id uuid, _operation_key uuid, _kind text, _reason text, _scheduled_at timestamp with time zone DEFAULT NULL::timestamp with time zone, _waived boolean DEFAULT false, _expected jsonb DEFAULT NULL::jsonb, _initiator text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare r public.service_requests; prior public.job_operations; is_admin boolean; is_owner boolean; is_vendor boolean;
  refusal jsonb; assessment jsonb; payment jsonb; op_id uuid; next_offer uuid; recipient uuid; visit boolean;
  initiator text; inside boolean;
  cap uuid; loop_sent integer := 0; cancel_sent integer := 0; matcher_sent integer := 0; prior_runs uuid[];
begin
  if auth.uid() is null then raise exception 'Authenticated actor required' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(_job_id::text, 0));
  select * into r from public.service_requests where id = _job_id for update;
  is_admin := coalesce(public.has_role(auth.uid(), 'admin'), false);
  is_owner := coalesce(r.customer_id = auth.uid(), false);
  is_vendor := exists(select 1 from public.contractors where id = r.contractor_id and user_id = auth.uid());
  if r.id is null or not (is_admin or is_owner or is_vendor) then
    raise exception 'Not a participant in this service' using errcode = '42501';
  end if;
  if _waived is null or _operation_key is null or nullif(btrim(_reason), '') is null then
    raise exception 'Operation key and reason required' using errcode = '22023';
  end if;
  if _kind = 'appointment' then raise exception 'Record appointments with admin_record_appointment' using errcode = '22023'; end if;
  if _kind = 'reschedule_request' then
    initiator := private.reschedule_initiator(is_admin, is_owner, is_vendor, _initiator);
  end if;
  -- A retry of a recorded operation returns it, whatever has happened since.
  select * into prior from public.job_operations where job_id = r.id and operation_key = _operation_key;
  if prior.id is not null then
    if (prior.policy_assessment->>'waived')::boolean is distinct from _waived or prior.actor_id <> auth.uid()
      or prior.kind <> _kind or prior.reason <> btrim(_reason)
      or (prior.policy_assessment->>'new_start')::timestamptz is distinct from _scheduled_at
      or (_kind = 'reschedule_request' and coalesce(prior.policy_assessment->>'initiator', 'homeowner') is distinct from initiator) then
      raise exception 'Operation key reused with different intent' using errcode = '22023';
    end if;
    return prior.policy_assessment || jsonb_build_object('operation_id', prior.id);
  end if;
  if _expected is not null and _expected is distinct from private.job_operation_expected(r) then
    raise exception 'This service changed since you opened it. Review the current details and try again.' using errcode = '40001';
  end if;
  refusal := private.job_operation_refusal(r, _kind, _waived, is_admin, is_owner, is_vendor);
  if refusal is not null then raise exception '%', refusal->>'message' using errcode = refusal->>'errcode'; end if;
  if _kind = 'reschedule_request' then
    if initiator = 'invalid' then raise exception 'You can ask for a different time only for yourself' using errcode = '42501'; end if;
    if initiator is null then
      raise exception 'Say whether the homeowner or the provider asked for the new time' using errcode = '22023';
    end if;
    if initiator = 'provider' and r.contractor_id is null then
      raise exception 'No provider is assigned to ask for a different time' using errcode = '22023';
    end if;
    if _scheduled_at is null or _scheduled_at <= now() then
      raise exception 'Proposed future appointment required' using errcode = '22023';
    end if;
  end if;
  -- Lock order: request, then obligation (as checkout and payout do). The capture webhook takes only
  -- the obligation, so a capture in flight finishes first and is recorded below.
  perform 1 from public.money_obligations where service_request_id = r.id for share;
  payment := private.job_payment_state(r.id);
  visit := r.recurrence_parent_id is not null;
  assessment := private.job_operation_assessment(r, _kind, _waived, _scheduled_at, initiator)
    || jsonb_build_object('payment_at_operation', jsonb_build_object('captured', payment->'captured',
      'open_checkout', jsonb_array_length(payment->'open_attempts') > 0));
  -- M1-A (D-1): bind every message this operation causes to its job_operations row (plan §3.5.1).
  cap := private.audit_capture_begin('job_operations');
  insert into public.job_operations(job_id, operation_key, actor_id, kind, reason, before_value, policy_assessment)
    values (r.id, _operation_key, auth.uid(), _kind, btrim(_reason),
      jsonb_build_object('status', r.status, 'contractor_id', r.contractor_id, 'scheduled_start_at', r.scheduled_start_at,
        'matching_status', r.matching_status, 'commercial', payment, 'terms', private.request_agreed_terms(r)),
      assessment) returning id into op_id;
  if _kind = 'customer_cancel' then
    perform set_config('mercurius.cancel_evidence', r.id::text || ':operation:' || op_id::text, true);
    -- M1-A: transition_job_status's 'cancelled' branch notifies the homeowner and the provider's user, if any
    -- (pinned in SQL 143). The provider row is share-locked first, so its account link can't change between
    -- this count and the transition's own read of it.
    perform 1 from public.contractors c where c.id = r.contractor_id for share;
    cancel_sent := (r.customer_id is not null)::int
      + (exists(select 1 from public.contractors c where c.id = r.contractor_id and c.user_id is not null))::int;
    perform public.transition_job_status(r.id, 'cancelled', btrim(_reason),
      jsonb_build_object('operation_key', _operation_key, 'operation_id', op_id, 'policy_assessment', assessment));
  elsif _kind = 'provider_cancel' or (_kind = 'no_show' and is_admin) then
    inside := coalesce((assessment->>'inside_search_deadline')::boolean, false);
    update public.job_match_attempts set outcome = 'withdrawn', withdrawn_at = now(), reason = btrim(_reason)
      where service_request_id = r.id and outcome = 'pending';
    -- A plan visit is not offered to other providers (DEC-2026-049 item 8; E7), and a withdrawal within
    -- 24 hours of the appointment goes to operations without an automatic offer (E5).
    update public.service_requests set contractor_id = null, status = 'pending',
      matching_status = case when visit or inside then 'exhausted' else 'awaiting_match' end,
      assigned_at = null, match_expires_at = null where id = r.id;
    if not (visit or inside) then
      -- M1-A: the matcher's own records say whether it messaged anyone (an offer, or the M2 homeowner notice).
      prior_runs := private.audit_matcher_runs(r.id);
      next_offer := private.offer_next_for_request_internal(r.id);
      matcher_sent := private.audit_expected_matcher_messages(r.id, prior_runs, next_offer);
    end if;
  end if;
  if _kind <> 'customer_cancel' then
    update public.service_requests set needs_admin_review = true where id = r.id;
    insert into public.support_tickets(user_id, subject, description, issue_type, job_id, next_action)
      values (r.customer_id, 'Service operation: ' || replace(_kind, '_', ' '), btrim(_reason), 'schedule_exception', r.id::text,
        case when _kind in ('provider_cancel', 'no_show') and visit then
            'Plan visits are not given to replacement providers (DEC-2026-049 item 8). Record no replacement to refund in full, or arrange an explicit recommitment by the plan provider (operations re-offer on the plan''s terms)'
          when _kind in ('provider_cancel', 'no_show') and inside then
            'Withdrawal within 24 hours of the appointment: decide now. Propose a replacement the homeowner accepts, or record no replacement (full refund)'
          when _kind in ('provider_cancel', 'no_show') then 'Find an acceptable replacement; the homeowner accepts the provider and time. Assess full refund if none is available'
          when _kind = 'reschedule_request' and initiator = 'provider' then
            'The homeowner answers the provider''s proposed time. If they decline and the provider can''t keep the appointment, record the provider''s withdrawal (CFG-007)'
          else 'Review evidence, policy and proposed next step' end);
  end if;
  perform public.log_job_event(r.id, 'status_changed', auth.uid(), jsonb_build_object('action', _kind,
    'operation_key', _operation_key, 'operation_id', op_id, 'reason', btrim(_reason), 'assessment', assessment));
  for recipient in select r.customer_id union select user_id from public.contractors where id = r.contractor_id
      union select user_id from public.user_roles where role = 'admin' loop
    if recipient is not null then
      perform public.notify_user(recipient, 'job_status', 'info', 'Service update',
        case when recipient = r.customer_id
          then replace(_kind, '_', ' ') || ' recorded. The reason is shown with the service.'
          -- The job's provider reads a reschedule request's reason in job_schedule history. A
          -- cancellation's or withdrawal's reason is not on any reader the provider can open (and a
          -- withdrawn provider loses the service), so their row promises nothing.
          when recipient = (select c.user_id from public.contractors c where c.id = r.contractor_id)
          then replace(_kind, '_', ' ') || ' recorded.'
            || case when _kind = 'reschedule_request' then ' The reason is in the service''s schedule history.' else '' end
          else replace(_kind, '_', ' ') || ': ' || btrim(_reason) end,
        '/notifications', r.id, r.contractor_id);
      loop_sent := loop_sent + 1;
    end if;
  end loop;
  perform private.audit_capture_end(cap, 'job_operations', op_id::text,
    loop_sent + cancel_sent + matcher_sent, loop_sent + cancel_sent + matcher_sent);
  return assessment || jsonb_build_object('operation_id', op_id);
end $function$;

CREATE OR REPLACE FUNCTION public.admin_record_waiver_adjustment(_operation_id uuid, _adjustment_key uuid, _reason text, _expected jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare op public.job_operations; r public.service_requests; prior public.job_operation_adjustments;
  created public.job_operation_adjustments; refusal text; revised jsonb; cap uuid;
begin
  if auth.uid() is null or not coalesce(public.has_role(auth.uid(), 'admin'), false) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if _operation_id is null or _adjustment_key is null or nullif(btrim(_reason), '') is null then
    raise exception 'Record, adjustment key and reason required' using errcode = '22023';
  end if;
  select * into op from public.job_operations where id = _operation_id;
  if op.id is null then raise exception 'Record not found' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(op.job_id::text, 0));
  select * into r from public.service_requests where id = op.job_id for update;
  perform 1 from public.money_obligations where service_request_id = r.id for share;
  select * into prior from public.job_operation_adjustments where job_id = r.id and adjustment_key = _adjustment_key;
  if prior.id is not null then
    if prior.operation_id <> op.id or prior.actor_id <> auth.uid() or prior.reason <> btrim(_reason) then
      raise exception 'Adjustment key reused with different intent' using errcode = '22023';
    end if;
    return to_jsonb(prior) - 'before_value' || jsonb_build_object('replayed', true);
  end if;
  refusal := private.waiver_refusal(op, r);
  if refusal is not null then raise exception '%', refusal using errcode = '22023'; end if;
  if _expected is distinct from private.waiver_expected(op) then
    raise exception 'Refunds changed since you loaded this. Review the current amounts and try again.' using errcode = '40001';
  end if;
  -- M1-A (D-1): bind the homeowner's message to this adjustment.
  cap := private.audit_capture_begin('job_operation_adjustments');
  revised := case when op.kind = 'customer_cancel' then jsonb_build_object('refund_percent', 100, 'basis', 'exception_accepted_later')
    else jsonb_build_object('fee', 0, 'basis', 'exception_accepted_later') end;
  insert into public.job_operation_adjustments(operation_id, job_id, adjustment_key, kind, actor_id, reason, before_value, revised)
    values (op.id, r.id, _adjustment_key, 'waiver', auth.uid(), btrim(_reason),
      jsonb_build_object('assessment', op.policy_assessment,
        'refund', case when op.kind = 'customer_cancel' then private.job_cancellation_state(r.id, true) end),
      revised)
    returning * into created;
  perform public.log_job_event(r.id, 'status_changed', auth.uid(), jsonb_build_object('action', 'waiver_adjustment',
    'operation_id', op.id, 'adjustment_id', created.id, 'reason', btrim(_reason)));
  perform public.notify_user(r.customer_id, 'job_status', 'info', 'Exception accepted',
    case when op.kind = 'customer_cancel'
      then 'Mercurius accepted an exception for this cancellation, so the full amount is owed back. Any additional refund is reviewed separately before it is sent. The reason is shown with the service.'
      else 'Mercurius accepted an exception, so the rescheduling fee no longer applies. The reason is shown with the service.' end,
    '/notifications', r.id, r.contractor_id);
  perform private.audit_capture_end(cap, 'job_operation_adjustments', created.id::text, 1, 1);
  return to_jsonb(created) - 'before_value' || jsonb_build_object('replayed', false);
end $function$;

CREATE OR REPLACE FUNCTION public.admin_decide_dispute(_dispute_id uuid, _request_key uuid, _expected_status dispute_status, _expected_version integer, _status dispute_status, _notes text)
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
end $function$;

CREATE OR REPLACE FUNCTION public.moderate_job_review(_review_id uuid, _state text, _reason text, _criterion text DEFAULT NULL::text, _expected_version integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare v public.reviews; crit text := nullif(btrim(_criterion), ''); body text; cap uuid; history_id uuid;
begin
  if not coalesce(public.has_role(auth.uid(), 'admin'), false) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if _state not in ('published', 'held_for_moderation', 'rejected') or nullif(btrim(_reason), '') is null then
    raise exception 'Moderation state and reason required' using errcode = '22023';
  end if;
  select * into v from public.reviews where id = _review_id for update;
  if v.id is null then raise exception 'Invalid or duplicate moderation' using errcode = '22023'; end if;
  if _expected_version is not null and _expected_version <> v.moderation_version then
    raise exception 'Another moderation decision was recorded. Refresh to see it.' using errcode = '40001';
  end if;
  if v.moderation_state = _state then raise exception 'Invalid or duplicate moderation' using errcode = '22023'; end if;
  if v.visibility = 'internal_only' then
    raise exception 'Legacy private feedback is not public, is not moderated and cannot be published without author consent' using errcode = '42501';
  end if;
  if not ((v.moderation_state = 'published' and _state in ('held_for_moderation', 'rejected'))
       or (v.moderation_state = 'held_for_moderation' and _state in ('published', 'rejected'))
       or (v.moderation_state = 'rejected' and _state = 'published')
       or (v.moderation_state = 'appealed' and _state in ('published', 'rejected'))) then
    raise exception 'A % review cannot move to %', replace(v.moderation_state, '_', ' '), replace(_state, '_', ' ') using errcode = '22023';
  end if;
  -- DEC-2026-010: only the approved criteria hide a review; never a low rating alone.
  if _state <> 'published' and private.review_criterion_label(crit) is null then
    raise exception 'Choose the moderation criterion: spam, personal information, threats or abuse, or unrelated to the service' using errcode = '22023';
  end if;
  if _state = 'published' then crit := null; end if;
  -- M1-A (D-1): bind the author's message to this review_history row.
  cap := private.audit_capture_begin('review_history');
  insert into public.review_history(review_id, actor_id, action, before_value, reason, from_state, to_state, criterion, revision, moderation_version)
    values (v.id, auth.uid(), _state, to_jsonb(v), btrim(_reason), v.moderation_state, _state, crit, v.revision, v.moderation_version + 1)
    returning id into history_id;
  update public.reviews set moderation_state = _state, moderation_criterion = crit, moderation_version = v.moderation_version + 1,
    moderated_at = now() where id = v.id;
  body := case when _state = 'published' then 'Your review is public again. The reason is in your review''s history.'
    else 'Your review is not public: ' || private.review_criterion_label(crit) || '. The reason is in your review''s history. You can correct it or appeal from the service.' end;
  perform public.notify_user(v.customer_id, 'job_status', 'info', 'Review moderation updated', body, '/dashboard', v.service_request_id, v.contractor_id);
  perform private.audit_capture_end(cap, 'review_history', history_id::text, 1, 1);
  return jsonb_build_object('outcome', 'moderated', 'moderation_state', _state, 'moderation_version', v.moderation_version + 1);
end $function$;

CREATE OR REPLACE FUNCTION public.admin_suspend_package(p_package uuid, p_expected_updated_at timestamp with time zone, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor uuid := public.vendor_require_operator();
  pkg public.vendor_packages;
  reason text := btrim(coalesce(p_reason, ''));
  vendor_user uuid;
  cap uuid;
  correction_id bigint;
begin
  if length(reason) = 0 then raise exception 'Enter the reason. The vendor will see it.' using errcode = '22023'; end if;
  if length(reason) > 500 then raise exception 'Reason too long' using errcode = '22023'; end if;
  select * into pkg from public.vendor_packages where id = p_package for update;
  if not found then raise exception 'Package not found' using errcode = 'P0002'; end if;
  if p_expected_updated_at is null or pkg.updated_at <> p_expected_updated_at then
    raise exception 'Package changed since it was read; reload before suspending' using errcode = '40001';
  end if;
  if not pkg.is_active then raise exception 'This package is already paused' using errcode = '55000'; end if;
  -- M1-A (D-1): bind the vendor's message, if one is sent, to this correction row.
  cap := private.audit_capture_begin('vendor_package_price_corrections');
  update public.vendor_packages set is_active = false where id = pkg.id returning * into pkg;
  insert into private.vendor_package_price_corrections(package_id, contractor_id, package_name, changes, reason, actor)
    values (pkg.id, pkg.contractor_id, pkg.name, jsonb_build_array(jsonb_build_object('kind', 'suspended')), reason, actor)
    returning id into correction_id;
  select c.user_id into vendor_user from public.contractors c where c.id = pkg.contractor_id;
  if vendor_user is not null then
    insert into public.notifications(user_id, type, severity, title, body, link, related_contractor_id)
      values (vendor_user, 'pricing', 'warning', 'Mercurius paused one of your prices',
        -- DEC-2026-077: the reason stays in the vendor's price history (vendor_my_package_price_corrections).
        pkg.name || ': the reason is under Price changes by Mercurius in Pricing & Packages.',
        '/vendor/packages', pkg.contractor_id);
  end if;
  perform private.audit_capture_end(cap, 'vendor_package_price_corrections', correction_id::text,
    (vendor_user is not null)::int, (vendor_user is not null)::int);
  return jsonb_build_object('package_id', pkg.id, 'updated_at', pkg.updated_at, 'vendor_notified', vendor_user is not null);
end $function$;

CREATE OR REPLACE FUNCTION public.admin_propose_replacement(_job_id uuid, _proposal_key uuid, _starts_at timestamp with time zone, _local_start timestamp without time zone, _expected jsonb, _reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r public.service_requests; prior public.job_replacement_proposals; current_proposal public.job_replacement_proposals;
  attempt public.job_match_attempts; withdrawal public.job_operations; proposal public.job_replacement_proposals;
  terms jsonb; agreed jsonb; deadline timestamptz; label text; provider text;
  keys text[] := array['pricing_mode', 'quote_only', 'frequency', 'promotion_id', 'resolved_price', 'total_amount',
    'current_quote_id', 'quote_amount', 'quote_status'];
  k text;
  cap uuid;
begin
  if auth.uid() is null or not coalesce(public.has_role(auth.uid(), 'admin'), false) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if _job_id is null or _proposal_key is null or _starts_at is null or _local_start is null or nullif(btrim(_reason), '') is null then
    raise exception 'Appointment, Eastern time, proposal key and reason required' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(_job_id::text, 0));
  select * into r from public.service_requests where id = _job_id for update;
  if r.id is null then raise exception 'Service not found' using errcode = '22023'; end if;
  select * into prior from public.job_replacement_proposals where job_id = r.id and proposal_key = _proposal_key;
  if prior.id is not null then
    if prior.actor_id <> auth.uid() or prior.starts_at <> _starts_at or prior.reason <> btrim(_reason) then
      raise exception 'Proposal key reused with different intent' using errcode = '22023';
    end if;
    return to_jsonb(prior) || jsonb_build_object('replayed', true);
  end if;

  attempt := private.replacement_attempt(r);
  if r.recurrence_parent_id is not null or r.status not in ('matched', 'quoted') or attempt.id is null
     or not private.provider_withdrawal_open(r) then
    raise exception 'A replacement can be proposed only after a replacement provider accepts the offer' using errcode = '22023';
  end if;
  current_proposal := private.current_replacement_proposal(r);
  if _expected is distinct from jsonb_build_object('contractor_id', r.contractor_id, 'proposal_id', current_proposal.id) then
    raise exception 'The replacement changed since you loaded it' using errcode = '40001';
  end if;
  if date_trunc('minute', _starts_at) <> _starts_at or (_starts_at at time zone 'America/New_York') <> _local_start then
    raise exception 'The appointment does not match the Eastern Time entered' using errcode = '22023';
  end if;
  if _starts_at <= now() then raise exception 'Choose a future appointment time' using errcode = '22023'; end if;

  withdrawal := private.latest_withdrawal(r.id);
  agreed := withdrawal.before_value->'terms';
  if agreed is null then
    raise exception 'The terms agreed before the withdrawal weren''t recorded. Record no replacement, or open a finance exception.'
      using errcode = '22023';
  end if;
  terms := private.request_agreed_terms(r);
  foreach k in array keys loop
    if terms->k is distinct from agreed->k then
      raise exception 'The replacement''s price or terms differ from what the homeowner agreed. A replacement works for the agreed amount (DEC-2026-053 E6); otherwise record no replacement.'
        using errcode = '22023';
    end if;
  end loop;

  deadline := (withdrawal.before_value->>'scheduled_start_at')::timestamptz - interval '24 hours';
  -- M1-A (D-1): bind the homeowner's message to this proposal.
  cap := private.audit_capture_begin('job_replacement_proposals');
  insert into public.job_replacement_proposals(job_id, proposal_key, withdrawal_operation_id, match_attempt_id, contractor_id,
    starts_at, local_start, original_start, search_deadline, after_search_deadline, terms, actor_id, reason)
  values (r.id, _proposal_key, withdrawal.id, attempt.id, r.contractor_id, _starts_at, _local_start,
    (withdrawal.before_value->>'scheduled_start_at')::timestamptz, deadline, coalesce(now() >= deadline, false), terms,
    auth.uid(), btrim(_reason))
  returning * into proposal;
  perform public.log_job_event(r.id, 'status_changed', auth.uid(), jsonb_build_object('action', 'replacement_proposed',
    'proposal_id', proposal.id, 'contractor_id', r.contractor_id, 'starts_at', _starts_at, 'reason', btrim(_reason)));
  select name into provider from public.contractors where id = r.contractor_id;
  label := to_char(_local_start, 'Dy, Mon FMDD, YYYY, FMHH12:MI AM') || ' '
    || case when _local_start - (_starts_at at time zone 'UTC') = interval '-4 hours' then 'EDT' else 'EST' end;
  perform public.notify_user(r.customer_id, 'job_status', 'warning', 'Accept your replacement provider',
    coalesce(provider, 'A replacement provider') || ' can do this service on ' || label
      || ' (Eastern Time). Accept or decline both in your service details. Nothing is scheduled until you accept.',
    '/dashboard', r.id, r.contractor_id);
  perform private.audit_capture_end(cap, 'job_replacement_proposals', proposal.id::text, 1, 1);
  return to_jsonb(proposal) || jsonb_build_object('replayed', false);
end $function$;
