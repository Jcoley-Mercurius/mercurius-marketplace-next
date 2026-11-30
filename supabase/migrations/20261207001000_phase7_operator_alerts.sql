-- Phase 7 O2 (TRACE-162): durable in-app operator alerts for the project owner.
-- Design: governance/PHASE-7-OPERATOR-ALERTS-O2-DESIGN.md (revision 2). Record:
-- governance/PHASE-7-OPERATOR-ALERTS-O2.md. Owner decisions: DEC-2026-071 (FD-A one project-owner
-- recipient, not every admin; FD-B no alert for CFG-015 SF-1..SF-5; FD-G scan-time T-5 and T-8 alerts,
-- T-10 undecided; manual scans only; no email or external channel) and DEC-2026-072 (AR-1 E-1..E-7:
-- 90 days from creation, logical expiry hides from every path, re-alert after expiry at the producer's
-- next run, no deletion in O2, no tombstones, recipient history kept; W-1 failed with >= 2 attempts;
-- W-2 manual checks; W-3 at-check metadata; W-4 recipient-only check; W-5 keyed DB-owner test alert).
-- Codex revision-2 conditions: producers serialized per episode, then live rows rechecked and the
-- generation computed; the caller's admin-role row locked against deletion AND role change; the
-- recipient change time taken after the change is serialized.
--
-- Additive only. No existing table, column, constraint, policy, grant or function is altered; one
-- trigger is added to the 7.5F table private.operations_sla_observations. Money tables are only read,
-- by admin_check_webhook_alerts alone: five columns of public.money_webhook_events and the existence
-- of a public.money_event_exclusions row. Nothing writes a notice, message, email ledger, job event,
-- money row, HTTP request or cron job. No function is granted to anon or service_role.
--
-- Expiry is LOGICAL: an alert older than the retention period is hidden from every list, count and
-- acknowledgement through one predicate, but stays stored. O2 builds no PHYSICAL deletion: the guard
-- refuses every UPDATE and DELETE on the alert, acknowledgement and history tables. A later,
-- separately reviewed manual purge is required for physical deletion (E-5).

-- 1. Tables ---------------------------------------------------------------------------------------

create table private.operations_alerts (
  id bigint generated always as identity primary key,
  rule_id text not null,
  source text not null,
  queue text not null,
  item_kind text not null,
  subject_ref text not null check (length(subject_ref) between 1 and 255),
  subject_kind text,                        -- T-8: ticket kind (P-1 label); webhook: event type at the check
  request_id uuid,                          -- SLA: copied from the observation
  due_at timestamptz,                       -- SLA only: the observation's due_at
  event_status text,                        -- webhook only: status at the check
  attempt_count integer,                    -- webhook only: attempt count at the check
  event_received_at timestamptz,            -- webhook only: the event's received_at, copied at the check
  episode text not null check (length(episode) between 1 and 64),
  generation smallint not null default 1 check (generation >= 1),
  observation_id bigint,                    -- SLA provenance. No foreign key: the 7.5F purge must stay able
  run_id uuid,                              -- to delete observations and runs (an FK would block it).
  recipient_role text not null default 'project_owner' check (recipient_role = 'project_owner'),
  created_at timestamptz not null default clock_timestamp(),
  constraint operations_alerts_kind_check check ((rule_id, source, queue, item_kind) in (
    ('T-5', 'sla_observation', 'fulfillment', 'confirmation_overdue'),
    ('T-8', 'sla_observation', 'support', 'first_reply_overdue'),
    ('WH-REPEATED', 'webhook_check', 'finance', 'webhook_repeated_failure'),
    ('WH-DEAD-LETTER', 'webhook_check', 'finance', 'webhook_dead_letter'),
    ('TEST', 'test', 'none', 'test_alert'))),
  -- Row shape by source: SLA rows carry due_at and provenance and no webhook column; webhook rows carry
  -- the whole at-check snapshot and no SLA column; TEST rows carry no optional column.
  constraint operations_alerts_sla_shape check (source <> 'sla_observation' or (
    due_at is not null and observation_id is not null and run_id is not null
    and event_status is null and attempt_count is null and event_received_at is null
    and ((rule_id = 'T-8') = (subject_kind is not null)))),
  constraint operations_alerts_webhook_shape check (source <> 'webhook_check' or (
    subject_kind is not null and event_status is not null and attempt_count is not null and event_received_at is not null
    and due_at is null and request_id is null and observation_id is null and run_id is null
    and case rule_id
      when 'WH-REPEATED' then event_status = 'failed' and attempt_count >= 2 and episode = 'repeated'
      else event_status = 'dead_letter' and episode = 'attempt:' || attempt_count end)),
  constraint operations_alerts_test_shape check (source <> 'test' or (
    subject_ref = 'hq-6' and generation = 1 and subject_kind is null and request_id is null and due_at is null
    and event_status is null and attempt_count is null and event_received_at is null
    and observation_id is null and run_id is null)),
  constraint operations_alerts_key unique (rule_id, item_kind, subject_ref, episode, generation)
);
create index operations_alerts_created_idx on private.operations_alerts(created_at, id);

-- At most one acknowledgement per alert (primary key) and one alert per key (unique ack_key).
create table private.operations_alert_acknowledgements (
  alert_id bigint primary key references private.operations_alerts(id),
  ack_key uuid not null unique,
  actor uuid not null,
  acknowledged_at timestamptz not null
);

-- The project-owner role's one account (FD-A, CFG-010). Set only by the database owner through
-- operations_alert_set_recipient, with the email supplied at run time; no email or UUID is written in
-- any migration, function or test of this repository.
create table private.operations_alert_recipient (
  role text primary key check (role = 'project_owner'),
  user_id uuid not null,
  decision_ref text not null,
  set_at timestamptz not null
);

-- One row per change, kept for the life of the configuration (E-7). set_at equals the singleton's.
create table private.operations_alert_recipient_history (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  set_at timestamptz not null,
  set_by_db_role text not null,
  decision_ref text not null
);

-- One row. Null retention means undecided: nothing expires. Changed only by a reviewed migration naming
-- the owner's decision. Expiry is measured from created_at for every alert (E-2), so no basis column.
create table private.operations_alert_retention (
  singleton boolean primary key default true check (singleton),
  retention interval check (retention is null or retention >= interval '7 days'),
  decision_ref text
);
insert into private.operations_alert_retention(retention, decision_ref) values
  (interval '90 days', 'E-1, E-2: owner approval 2026-11-29 ET (DEC-2026-072): CFG-011 operational records, 90 days from alert creation');

alter table private.operations_alerts enable row level security;
alter table private.operations_alert_acknowledgements enable row level security;
alter table private.operations_alert_recipient enable row level security;
alter table private.operations_alert_recipient_history enable row level security;
alter table private.operations_alert_retention enable row level security;
revoke all on private.operations_alerts, private.operations_alert_acknowledgements, private.operations_alert_recipient,
  private.operations_alert_recipient_history, private.operations_alert_retention
  from public, anon, authenticated, service_role;
revoke all on sequence private.operations_alerts_id_seq, private.operations_alert_recipient_history_id_seq
  from public, anon, authenticated, service_role;

-- 2. Append-only guard ----------------------------------------------------------------------------
-- O2 deletes nothing (E-5): UPDATE and DELETE are always refused. Table privileges remain the primary
-- control; the table owner can still bypass triggers, which no function can prevent.
create function private.operations_alert_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    raise exception 'Operator alert records are append-only' using errcode = '55000';
  end if;
  raise exception 'Operator alert records are not deleted in this release; a reviewed purge is required' using errcode = '55000';
end $$;

create trigger operations_alerts_guard before update or delete on private.operations_alerts
  for each row execute function private.operations_alert_guard();
create trigger operations_alert_acknowledgements_guard before update or delete on private.operations_alert_acknowledgements
  for each row execute function private.operations_alert_guard();
create trigger operations_alert_recipient_history_guard before update or delete on private.operations_alert_recipient_history
  for each row execute function private.operations_alert_guard();

-- 3. Logical expiry: one cutoff, one predicate ------------------------------------------------------
-- now() is the transaction start, so one call sees one cutoff. Null while retention is undecided.
create function private.operations_alert_cutoff() returns timestamptz
language sql stable set search_path = '' as $$
  select now() - extract(epoch from r.retention) * interval '1 second'
  from private.operations_alert_retention r where r.retention is not null
$$;

-- The only definition of "live" (E-2, E-3). Every read, count, acknowledgement and producer uses it.
create function private.operations_alert_live(p_created_at timestamptz) returns boolean
language sql stable set search_path = '' as $$
  select coalesce(p_created_at >= private.operations_alert_cutoff(), true)
$$;

-- 4. Producers: serialized per episode, then rechecked --------------------------------------------
-- Codex condition 1. The episode lock makes every producer of one episode (SLA trigger, webhook
-- checks) run this step one at a time. The recheck is a new statement after the lock, so under READ
-- COMMITTED it sees every alert committed while this call waited. A live alert: nothing is written.
-- Only expired rows: a new generation (E-4). No row (never alerted, or physically deleted later): the
-- next generation after any remaining row, else 1 (E-6, no tombstones).
create function private.operations_alert_produce(
  p_rule text, p_source text, p_queue text, p_kind text, p_ref text, p_subject_kind text, p_request_id uuid,
  p_due_at timestamptz, p_event_status text, p_attempt_count integer, p_event_received_at timestamptz,
  p_episode text, p_observation_id bigint, p_run_id uuid)
returns text language plpgsql volatile set search_path = '' as $$
declare v_max smallint; v_live boolean; v_id bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended(
    'private.operations_alerts:episode:' || p_rule || '|' || p_kind || '|' || p_ref || '|' || p_episode, 0));
  select max(a.generation), coalesce(bool_or(private.operations_alert_live(a.created_at)), false)
    into v_max, v_live
    from private.operations_alerts a
   where a.rule_id = p_rule and a.item_kind = p_kind and a.subject_ref = p_ref and a.episode = p_episode;
  if v_live then
    return 'already_alerted';
  end if;
  insert into private.operations_alerts(rule_id, source, queue, item_kind, subject_ref, subject_kind, request_id, due_at,
      event_status, attempt_count, event_received_at, episode, generation, observation_id, run_id)
    values (p_rule, p_source, p_queue, p_kind, p_ref, p_subject_kind, p_request_id, p_due_at,
      p_event_status, p_attempt_count, p_event_received_at, p_episode, coalesce(v_max, 0) + 1, p_observation_id, p_run_id)
    on conflict on constraint operations_alerts_key do nothing
    returning id into v_id;
  return case when v_id is null then 'already_alerted' when v_max is null then 'created' else 'realerted' end;
end $$;

-- FD-G: one alert per newly inserted T-5 or T-8 observation, in the same statement and savepoint as the
-- observation. T-3, T-4 (FD-B) and T-10 (undecided) never reach it (the trigger's WHEN). An observation
-- that is not inserted (already recorded, replay, skipped run) fires nothing.
create function private.operations_alert_from_sla_observation() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform private.operations_alert_produce(new.rule_id, 'sla_observation', new.queue, new.item_kind, new.subject_id::text,
    new.subject_kind, new.request_id, new.due_at, null, null, null,
    to_char(new.due_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), new.id, new.run_id);
  return null;
end $$;

create trigger operations_alerts_from_sla_observation after insert on private.operations_sla_observations
  for each row when (new.rule_id in ('T-5', 'T-8'))
  execute function private.operations_alert_from_sla_observation();

-- 5. Recipient ------------------------------------------------------------------------------------
-- Database owner only (no client grant). Resolves the run-time email to exactly one account holding
-- admin. Never returns or prints the account id, and no message names the email. Codex condition 3:
-- the change is serialized first (a transaction lock for every change, then the row lock, which waits
-- for every acknowledgement and webhook check holding the row in share mode), and only then is the
-- change time read; the singleton and the history row both carry that time. Setting the account that
-- already holds the role writes nothing.
create function private.operations_alert_set_recipient(p_email text) returns boolean
language plpgsql volatile set search_path = '' as $$
declare
  v_matches integer; v_user uuid; v_current uuid; v_at timestamptz;
  c_ref constant text := 'CFG-010; DEC-2026-071 FD-A';
begin
  if p_email is null or btrim(p_email) = '' then
    raise exception 'A sign-in email is required' using errcode = '22023';
  end if;
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'Setting the alert recipient requires READ COMMITTED isolation' using errcode = '55000';
  end if;
  select count(*), (array_agg(u.id))[1] into v_matches, v_user from auth.users u where lower(u.email) = lower(btrim(p_email));
  if v_matches <> 1 then
    raise exception 'The email must match exactly one account' using errcode = '22023';
  end if;
  if not exists(select 1 from public.user_roles r where r.user_id = v_user and r.role = 'admin') then
    raise exception 'The alert recipient must hold the admin role' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('private.operations_alert_recipient:change', 0));
  select r.user_id into v_current from private.operations_alert_recipient r where r.role = 'project_owner' for update;
  if v_current = v_user then
    return true;
  end if;
  v_at := clock_timestamp();
  insert into private.operations_alert_recipient(role, user_id, decision_ref, set_at)
    values ('project_owner', v_user, c_ref, v_at)
    on conflict (role) do update set user_id = excluded.user_id, decision_ref = excluded.decision_ref, set_at = excluded.set_at;
  insert into private.operations_alert_recipient_history(user_id, set_at, set_by_db_role, decision_ref)
    values (v_user, v_at, current_user, c_ref);
  return true;
end $$;

-- Write paths whose behavior depends on the recipient begin here (C-2). Locks, held to commit, in this
-- order only: the recipient row (share: a recipient change waits, or this call re-reads the committed
-- change and refuses), then the caller's admin-role row (share: blocks both its DELETE and any UPDATE,
-- including a change of role; Codex condition 2). True when a recipient exists, it is the caller, and
-- the caller's admin-role row exists.
create function private.operations_alert_lock_recipient() returns boolean
language plpgsql volatile set search_path = '' as $$
declare v_user uuid;
begin
  select r.user_id into v_user from private.operations_alert_recipient r where r.role = 'project_owner' for share;
  if v_user is null or v_user is distinct from auth.uid() then
    return false;
  end if;
  perform 1 from public.user_roles r where r.user_id = auth.uid() and r.role = 'admin' for share;
  return found;
end $$;

-- 6. Readbacks ------------------------------------------------------------------------------------
-- Status: any admin. The recipient check and the count are one statement. A non-recipient receives
-- exactly {recipient_configured, is_recipient}: no count key at all.
create function public.admin_operations_alert_status() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(public.has_role(auth.uid(), 'admin'), false) then
    raise exception 'Only admins can read the alert status' using errcode = '42501';
  end if;
  return (
    select case
      when r.user_id is null then jsonb_build_object('recipient_configured', false, 'is_recipient', false)
      when r.user_id = auth.uid() and exists(select 1 from public.user_roles u where u.user_id = r.user_id and u.role = 'admin')
        then jsonb_build_object('recipient_configured', true, 'is_recipient', true, 'open_count', (
          select count(*) from private.operations_alerts a
           where private.operations_alert_live(a.created_at)
             and not exists(select 1 from private.operations_alert_acknowledgements k where k.alert_id = a.id)))
      else jsonb_build_object('recipient_configured', true, 'is_recipient', false) end
    from (select 1) one left join private.operations_alert_recipient r on r.role = 'project_owner');
end $$;

-- List: the recipient only; live alerts only, newest first, keyset by id. Webhook alerts carry the
-- at-check snapshot and never a current status; no money table is read here. expires_at is when the
-- alert stops being shown (logical expiry), not a deletion time.
create function public.admin_operations_alerts(p_state text default 'open', p_before_id bigint default null, p_limit integer default 50)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare lim integer := least(200, greatest(1, coalesce(p_limit, 50))); result jsonb;
begin
  if not coalesce(public.has_role(auth.uid(), 'admin'), false) then
    raise exception 'Only admins can read alerts' using errcode = '42501';
  end if;
  if p_state is null or p_state not in ('open', 'acknowledged', 'all') then
    raise exception 'Unknown alert state' using errcode = '22023';
  end if;
  select case when r.user_id = auth.uid() and exists(select 1 from public.user_roles u where u.user_id = r.user_id and u.role = 'admin') then (
      select jsonb_build_object('checked_at', now(), 'items', coalesce(jsonb_agg(q.item order by q.id desc), '[]'::jsonb),
          'next_before_id', case when count(*) = lim then min(q.id) end)
      from (
        select a.id, jsonb_build_object('id', a.id, 'rule', a.rule_id, 'source', a.source, 'queue', a.queue, 'kind', a.item_kind,
            'subject_ref', a.subject_ref, 'subject_kind', case when a.source = 'sla_observation' then a.subject_kind end,
            'request_id', a.request_id, 'due_at', a.due_at, 'generation', a.generation, 'created_at', a.created_at,
            'expires_at', a.created_at + extract(epoch from (select t.retention from private.operations_alert_retention t)) * interval '1 second',
            'acknowledgement', case when k.alert_id is null then null
              else jsonb_build_object('acknowledged_at', k.acknowledged_at, 'by_you', k.actor = auth.uid()) end,
            'at_check', case when a.source = 'webhook_check' then jsonb_build_object('event_type', a.subject_kind,
              'status', a.event_status, 'attempt_count', a.attempt_count, 'received_at', a.event_received_at, 'checked_at', a.created_at) end) as item
        from private.operations_alerts a
        left join private.operations_alert_acknowledgements k on k.alert_id = a.id
        where private.operations_alert_live(a.created_at)
          and (p_before_id is null or a.id < p_before_id)
          and (p_state = 'all' or (p_state = 'open') = (k.alert_id is null))
        order by a.id desc limit lim) q)
    end
    into result
    from (select 1) one left join private.operations_alert_recipient r on r.role = 'project_owner';
  if result is null then
    raise exception 'Only the alert recipient can read alerts' using errcode = '42501';
  end if;
  return result;
end $$;

-- 7. Acknowledgement (R-8, C-2, C-6) ---------------------------------------------------------------
-- Explicit, keyed and append-only; reading records nothing. Order: admin, arguments, isolation,
-- recipient locks, key reuse, alert lock (live only), existing acknowledgement, insert.
create function public.admin_acknowledge_operations_alert(p_alert_id bigint, p_ack_key uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_used bigint; v_alert bigint; k private.operations_alert_acknowledgements;
begin
  if not coalesce(public.has_role(auth.uid(), 'admin'), false) then
    raise exception 'Only admins can acknowledge alerts' using errcode = '42501';
  end if;
  if p_alert_id is null or p_ack_key is null then
    raise exception 'An alert and an acknowledgement key are required' using errcode = '22023';
  end if;
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'Acknowledging an alert requires READ COMMITTED isolation' using errcode = '55000';
  end if;
  if not private.operations_alert_lock_recipient() then
    raise exception 'Only the alert recipient can acknowledge alerts' using errcode = '42501';
  end if;
  select x.alert_id into v_used from private.operations_alert_acknowledgements x where x.ack_key = p_ack_key;
  if v_used is not null and v_used <> p_alert_id then
    raise exception 'Acknowledgement key already used for another alert' using errcode = '22023';
  end if;
  select a.id into v_alert from private.operations_alerts a
   where a.id = p_alert_id and private.operations_alert_live(a.created_at) for update;
  if v_alert is null then
    raise exception 'No such alert is shown' using errcode = 'P0002';
  end if;
  select * into k from private.operations_alert_acknowledgements x where x.alert_id = p_alert_id;
  if k.alert_id is not null then
    return jsonb_build_object('alert_id', k.alert_id, 'state', 'acknowledged', 'acknowledged_at', k.acknowledged_at,
      'by_you', k.actor = auth.uid(), 'replayed', true, 'already_acknowledged', k.ack_key <> p_ack_key);
  end if;
  insert into private.operations_alert_acknowledgements(alert_id, ack_key, actor, acknowledged_at)
    values (p_alert_id, p_ack_key, auth.uid(), clock_timestamp())
    on conflict (ack_key) do nothing
    returning * into k;
  if k.alert_id is null then
    -- The key was taken by a concurrent acknowledgement of a different alert that committed while this
    -- insert waited: this alert's row lock is held and it had no acknowledgement.
    raise exception 'Acknowledgement key already used for another alert' using errcode = '22023';
  end if;
  return jsonb_build_object('alert_id', k.alert_id, 'state', 'acknowledged', 'acknowledged_at', k.acknowledged_at,
    'by_you', true, 'replayed', false, 'already_acknowledged', false);
end $$;

-- 8. Webhook check (MTS §10 step 7, SF-11; W-1..W-4) -------------------------------------------------
-- The recipient only (W-4). Each call is a new check of current state, not a replay (R-3). Reads only
-- event_id, event_type, status, attempt_count, received_at and the existence of an exclusion row; does
-- not call the finance reader (R-2). Writes only alerts, each through the per-episode producer.
create function public.admin_check_webhook_alerts(p_limit integer default 200) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_limit integer := least(500, greatest(1, coalesce(p_limit, 200)));
  v_at timestamptz := clock_timestamp();
  v_listed integer; v_already integer; v_over integer; v_excluded integer; v_chosen jsonb;
  v_created integer := 0; v_outcome text; c record;
begin
  if not coalesce(public.has_role(auth.uid(), 'admin'), false) then
    raise exception 'Only admins can check webhook alerts' using errcode = '42501';
  end if;
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'The webhook check requires READ COMMITTED isolation' using errcode = '55000';
  end if;
  if not private.operations_alert_lock_recipient() then
    raise exception 'Only the alert recipient can check webhook alerts' using errcode = '42501';
  end if;
  with q as (
    select e.event_id, e.event_type, e.status, e.attempt_count, e.received_at,
      case e.status when 'failed' then 'WH-REPEATED' else 'WH-DEAD-LETTER' end as rule,
      case e.status when 'failed' then 'webhook_repeated_failure' else 'webhook_dead_letter' end as kind,
      case e.status when 'failed' then 'repeated' else 'attempt:' || e.attempt_count end as episode
    from public.money_webhook_events e
    where (e.status = 'failed' and e.attempt_count >= 2)
       or (e.status = 'dead_letter' and not exists(select 1 from public.money_event_exclusions x where x.event_id = e.event_id))
  ), fresh as (
    -- F-3: an episode with a live alert never consumes the limit.
    select q.* from q where not exists(select 1 from private.operations_alerts a
      where a.rule_id = q.rule and a.item_kind = q.kind and a.subject_ref = q.event_id and a.episode = q.episode
        and private.operations_alert_live(a.created_at))
  ), chosen as (
    select f.* from fresh f order by f.received_at, f.event_id limit v_limit
  )
  select (select count(*) from q), (select count(*) from q) - (select count(*) from fresh),
      (select count(*) from fresh) - (select count(*) from chosen),
      (select count(*) from public.money_webhook_events e where e.status = 'dead_letter'
         and exists(select 1 from public.money_event_exclusions x where x.event_id = e.event_id)),
      (select coalesce(jsonb_agg(to_jsonb(c0) order by c0.received_at, c0.event_id), '[]'::jsonb) from chosen c0)
    into v_listed, v_already, v_over, v_excluded, v_chosen;
  -- Episodes are taken in one global order (received_at, event_id), so concurrent checks take the
  -- episode locks in the same order.
  for c in select * from jsonb_to_recordset(v_chosen) x(event_id text, event_type text, status text, attempt_count integer,
      received_at timestamptz, rule text, kind text, episode text) loop
    v_outcome := private.operations_alert_produce(c.rule, 'webhook_check', 'finance', c.kind, c.event_id, c.event_type, null,
      null, c.status, c.attempt_count, c.received_at, c.episode, null, null);
    if v_outcome = 'already_alerted' then
      v_already := v_already + 1;  -- alerted by a concurrent check while this one waited
    else
      v_created := v_created + 1;
    end if;
  end loop;
  return jsonb_build_object('evaluated_at', v_at, 'listed', v_listed, 'created', v_created, 'already_alerted', v_already,
    'over_limit', v_over, 'excluded', v_excluded);
end $$;

-- 9. HQ-6 test alert (W-5, C-4) ------------------------------------------------------------------------
-- Database owner only. The run-time key is the episode: the first call creates one TEST alert; a retry
-- with the same key writes nothing and reports it; a different key is a different test alert. Needs no
-- recipient and returns no recipient id. Writes only private.operations_alerts.
create function private.operations_alert_send_test(p_test_key uuid) returns jsonb
language plpgsql volatile set search_path = '' as $$
declare v_id bigint; v_created timestamptz;
begin
  if p_test_key is null then
    raise exception 'A test key is required' using errcode = '22023';
  end if;
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'The test alert requires READ COMMITTED isolation' using errcode = '55000';
  end if;
  insert into private.operations_alerts(rule_id, source, queue, item_kind, subject_ref, episode, generation)
    values ('TEST', 'test', 'none', 'test_alert', 'hq-6', p_test_key::text, 1)
    on conflict on constraint operations_alerts_key do nothing
    returning id into v_id;
  if v_id is not null then
    return jsonb_build_object('created', true, 'replayed', false, 'live', true);
  end if;
  select a.created_at into v_created from private.operations_alerts a
   where a.rule_id = 'TEST' and a.item_kind = 'test_alert' and a.subject_ref = 'hq-6' and a.episode = p_test_key::text and a.generation = 1;
  return jsonb_build_object('created', false, 'replayed', true, 'live', private.operations_alert_live(v_created));
end $$;

-- 10. Privileges ------------------------------------------------------------------------------------
-- Clients: authenticated only, admin and recipient checked inside. Helpers, the recipient setting and
-- the test alert: owner only. No anon, service_role or public execute; no scheduler path.
revoke all on function
  private.operations_alert_guard(),
  private.operations_alert_cutoff(),
  private.operations_alert_live(timestamptz),
  private.operations_alert_produce(text, text, text, text, text, text, uuid, timestamptz, text, integer, timestamptz, text, bigint, uuid),
  private.operations_alert_from_sla_observation(),
  private.operations_alert_set_recipient(text),
  private.operations_alert_lock_recipient(),
  private.operations_alert_send_test(uuid),
  public.admin_operations_alert_status(),
  public.admin_operations_alerts(text, bigint, integer),
  public.admin_acknowledge_operations_alert(bigint, uuid),
  public.admin_check_webhook_alerts(integer)
from public, anon, authenticated, service_role;

grant execute on function
  public.admin_operations_alert_status(),
  public.admin_operations_alerts(text, bigint, integer),
  public.admin_acknowledge_operations_alert(bigint, uuid),
  public.admin_check_webhook_alerts(integer)
to authenticated;
