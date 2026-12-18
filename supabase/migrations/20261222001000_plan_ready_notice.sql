-- TRACE-178 / DEC-2026-090: tell the homeowner, once, in the app, when their plan can be paid.
--
-- A plan becomes payable when the last of several independent things happens (a provider accepts,
-- a quote is accepted, a reviewed price is published, a blocking service is removed), each in its
-- own command. None of those commands is changed here. When one of them changes a service that
-- belongs to a plan, the plan's advisory state (private.money_plan_payment_state) is re-read as the
-- writing transaction commits, and one notice is written the first time the plan reads as payable.
--
-- Silent while the plan_checkout gate is closed: nothing is queued and nothing is checked.
--
-- Additive only. No existing function, table, policy or grant is changed.

-- 1. One row per plan that has been announced. The primary key is what makes the notice single.
create table private.plan_ready_notices (
  submission_id uuid primary key references public.service_request_submissions(id) on delete cascade,
  customer_id uuid not null,
  request_id uuid not null,
  notification_id uuid,
  created_at timestamptz not null default now()
);
alter table private.plan_ready_notices enable row level security;
revoke all on table private.plan_ready_notices from public, anon, authenticated, service_role;

-- 2. The check. Called at commit (section 3).
--
-- Locking. The caller's transaction has finished its own writes, so it takes no further request,
-- obligation or checkout lock here; it only reads. Two commands that complete the same plan at the
-- same moment would each read the other's change as not yet committed, and neither would announce.
-- The transaction-level advisory lock on the plan makes the second wait for the first to commit and
-- then read its result. It is a lock no other code takes (class 20261222), taken after every other
-- lock of the transaction, so it cannot invert the order in docs/agent/PLAN-CHECKOUT-LOCK-ORDER.md.
-- A transaction that changes services of two plans takes two of these locks in row order; two such
-- transactions over the same two plans could deadlock, and Postgres would roll one back for retry.
create function private.plan_ready_notify(p_submission uuid) returns void
language plpgsql security definer set search_path to '' as $function$
declare state jsonb; owner_id uuid; target uuid; notice uuid;
begin
  if p_submission is null or not private.money_gate('plan_checkout') then return; end if;
  if exists (select 1 from private.plan_ready_notices where submission_id = p_submission) then return; end if;
  perform pg_advisory_xact_lock(20261222, hashtext(p_submission::text));
  if exists (select 1 from private.plan_ready_notices where submission_id = p_submission) then return; end if;

  state := private.money_plan_payment_state(p_submission);
  if not coalesce((state->>'payable')::boolean, false) then return; end if;
  select customer_id into owner_id from public.service_request_submissions where id = p_submission;
  select (x->>'request_id')::uuid into target from jsonb_array_elements(state->'services') x where x->>'state' = 'ready' limit 1;
  if owner_id is null or target is null then return; end if;

  -- Standard wording: no provider, service, amount or time (DEC-2026-076 rows 6 and 7). The page
  -- shows its own fixed copy for this title and opens /dashboard?job=<request>.
  insert into public.notifications(user_id, type, severity, title, body, link, related_request_id, related_contractor_id)
  values (owner_id, 'job_status', 'info', 'Your plan is ready',
    'Every provider in your plan has confirmed. Open your dashboard to review your plan.',
    '/dashboard', target, null)
  returning id into notice;
  insert into private.plan_ready_notices(submission_id, customer_id, request_id, notification_id)
  values (p_submission, owner_id, target, notice);
end $function$;
revoke all on function private.plan_ready_notify(uuid) from public, anon, authenticated, service_role;

-- 3. When to check.
--
-- The check has to run when the writing transaction ends, so that it sees that transaction's final
-- state and takes its lock last. A deferred constraint trigger does that, but Postgres refuses ALTER
-- TABLE on a table with pending deferred events, so the deferred trigger is not put on
-- service_requests or money_obligations. Instead two ordinary row triggers there do one thing: when
-- the gate is open and the service belongs to a plan, they add a row to a private queue table. The
-- deferred trigger is on the queue. It runs the check at commit and removes the row.
--
-- The row triggers' functions are security definer, so the role that updates the row needs no new
-- privilege, and they return before reading anything else while the gate is closed.
create table private.plan_ready_checks (
  id bigint generated always as identity primary key,
  submission_id uuid not null
);
alter table private.plan_ready_checks enable row level security;
revoke all on table private.plan_ready_checks from public, anon, authenticated, service_role;

create function private.plan_ready_queue_request() returns trigger
language plpgsql security definer set search_path to '' as $function$
begin
  if not private.money_gate('plan_checkout') then return null; end if;
  insert into private.plan_ready_checks(submission_id)
    select i.submission_id from public.service_request_submission_items i where i.service_request_id = new.id;
  return null;
end $function$;
revoke all on function private.plan_ready_queue_request() from public, anon, authenticated, service_role;

create function private.plan_ready_queue_obligation() returns trigger
language plpgsql security definer set search_path to '' as $function$
begin
  if not private.money_gate('plan_checkout') then return null; end if;
  insert into private.plan_ready_checks(submission_id)
    select i.submission_id from public.service_request_submission_items i where i.service_request_id = new.service_request_id;
  return null;
end $function$;
revoke all on function private.plan_ready_queue_obligation() from public, anon, authenticated, service_role;

create function private.plan_ready_run_check() returns trigger
language plpgsql security definer set search_path to '' as $function$
begin
  perform private.plan_ready_notify(new.submission_id);
  delete from private.plan_ready_checks where id = new.id;
  return null;
end $function$;
revoke all on function private.plan_ready_run_check() from public, anon, authenticated, service_role;

-- A provider accepted, a quote was answered, or a service was removed.
create trigger plan_ready_queue_request
  after update of status, quote_status on public.service_requests
  for each row
  when (old.status is distinct from new.status or old.quote_status is distinct from new.quote_status)
  execute function private.plan_ready_queue_request();

-- A reviewed price was published for a service.
create trigger plan_ready_queue_obligation
  after update of current_snapshot_id on public.money_obligations
  for each row
  when (old.current_snapshot_id is distinct from new.current_snapshot_id)
  execute function private.plan_ready_queue_obligation();

create constraint trigger plan_ready_run_check
  after insert on private.plan_ready_checks
  deferrable initially deferred
  for each row
  execute function private.plan_ready_run_check();
