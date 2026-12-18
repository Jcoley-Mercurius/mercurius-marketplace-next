-- TRACE-172 / DEC-2026-088 (3), DEC-2026-089: one payment for a multi-service plan.
--
-- A plan is the set of requests one submission created (service_request_submission_items). The
-- homeowner pays once, after every service still in the plan has confirmed terms; a cancelled
-- service is out of the plan (DEC-2026-089 a), a recurring service keeps its per-visit payment,
-- and a service already paid on its own is left out of the charge.
--
-- Design: nothing about a single request's money changes shape. A plan checkout groups one
-- ordinary full-amount checkout attempt per request, each created by the same guarded prepare a
-- single checkout uses, so every existing rule (owner, invitation, source, quote acceptance,
-- status, snapshot expiry, one open attempt) still decides each request. The plan row carries the
-- one Stripe session and payment; on capture every attempt is settled for exactly its own amount
-- with the plan's payment id, so the charge is allocated at each request's own total and refunds,
-- cancellation and payout stay per request (DEC-2026-089 d).
--
-- Closed: gate `plan_checkout` is off until finance confirms the allocation (DEC-2026-089 d).
-- Not built: chargeback accounting for a plan's charge. Such a dispute fails closed and holds
-- every payout in the plan until finance reviews it.

insert into private.money_feature_gates(name,enabled,reason)
  values('plan_checkout',false,'DEC-2026-089 d: off until finance confirms how one plan charge is allocated to its requests')
  on conflict (name) do nothing;

create table public.money_plan_checkouts(
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.service_request_submissions(id),
  customer_id uuid not null references auth.users(id),
  attempt_number integer not null check (attempt_number>0),
  amount bigint not null check (amount>0),
  currency text not null check (currency='usd'),
  business_key text not null unique,
  stripe_idempotency_key text not null unique,
  stripe_session_id text unique,
  stripe_payment_id text unique,
  checkout_url text,
  status text not null default 'prepared' check (status in ('prepared','session_created','captured','expired','reconcile')),
  failure_code text,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  unique(submission_id,attempt_number)
);
create unique index money_one_open_plan_checkout on public.money_plan_checkouts(submission_id)
  where status in ('prepared','session_created','reconcile');
alter table public.money_plan_checkouts enable row level security;
-- No policy and no grant: the homeowner reads a plan through homeowner_plan_payment, the server
-- writes through the commands below.
revoke all on public.money_plan_checkouts from public,anon,authenticated,service_role;

alter table public.money_checkout_attempts add column plan_checkout_id uuid references public.money_plan_checkouts(id);
create unique index money_plan_checkout_one_attempt on public.money_checkout_attempts(plan_checkout_id,obligation_id)
  where plan_checkout_id is not null;
create index money_checkout_attempts_payment on public.money_checkout_attempts(stripe_payment_id) where stripe_payment_id is not null;
-- One card payment still belongs to one attempt, except the attempts of one plan checkout, which
-- share the plan's payment. The plan row keeps that payment unique among plans, and capture
-- refuses a payment id already recorded on an attempt.
alter table public.money_checkout_attempts drop constraint money_checkout_attempts_stripe_payment_id_key;
create unique index money_checkout_attempts_stripe_payment_id_key on public.money_checkout_attempts(stripe_payment_id)
  where plan_checkout_id is null;

-- A plan's attempt is settled only inside that plan's own capture, and a plan's payment never
-- settles an attempt outside it. Enforced on the table, so the single-capture path
-- (money_process_payment_event, unchanged) refuses both without knowing about plans.
create function private.money_guard_plan_attempt() returns trigger
language plpgsql security definer set search_path to '' as $function$
begin
  if old.plan_checkout_id is not null and new.plan_checkout_id is distinct from old.plan_checkout_id then
    raise exception 'A plan attempt stays in its plan checkout';
  end if;
  if new.plan_checkout_id is not null then
    if new.status='captured' and old.status<>'captured'
      and coalesce(current_setting('mercurius.plan_capture',true),'')<>new.plan_checkout_id::text then
      raise exception 'Plan attempt requires plan capture';
    end if;
  elsif new.stripe_payment_id is not null and new.stripe_payment_id is distinct from old.stripe_payment_id
    and exists(select 1 from public.money_plan_checkouts x where x.stripe_payment_id=new.stripe_payment_id) then
    raise exception 'Plan payment requires plan capture';
  end if;
  return new;
end $function$;
revoke all on function private.money_guard_plan_attempt() from public,anon,authenticated,service_role;
create trigger plan_attempt_guard before update on public.money_checkout_attempts
  for each row execute function private.money_guard_plan_attempt();

-- The ledger entries of one captured attempt of a plan. These are the capture lines of
-- money_process_payment_event (20261018005000), repeated here so that pinned function stays
-- untouched; test 147 proves a plan capture and a single capture of the same terms record the
-- same lines. p_key is the capture journal key.
create function private.money_apply_capture(p_attempt uuid,p_payment text,p_key text,p_event text) returns void
language plpgsql security definer set search_path to '' as $function$
declare a public.money_checkout_attempts; o public.money_obligations; s public.money_snapshots;
  platform bigint; provider bigint; lines jsonb; subsidy bigint; old_split record;
begin
  select x.* into strict o from public.money_obligations x where x.id=(select obligation_id from public.money_checkout_attempts where id=p_attempt) for update;
  select * into strict a from public.money_checkout_attempts where id=p_attempt for update;
  select * into strict s from public.money_snapshots where id=a.snapshot_id;
  if a.status='expired' then raise exception 'Capture on expired session requires reconciliation'; end if;
  if o.current_snapshot_id<>s.id or o.captured+a.amount>s.total then raise exception 'Capture requires reconciliation'; end if;
  insert into public.money_journals(obligation_id,business_key,kind,lines,evidence) values(o.id,p_key,'capture',jsonb_build_array(
    jsonb_build_object('account','stripe_clearing','debit',a.amount,'credit',0),jsonb_build_object('account','customer_advance','debit',0,'credit',a.amount)),p_event);
  update public.money_checkout_attempts set status='captured',stripe_payment_id=p_payment,completed_at=now() where id=a.id;
  update public.money_obligations set captured=captured+a.amount where id=o.id;
  if o.captured+a.amount=s.total then
    select * into strict old_split from private.money_split(o.id,s.subtotal);
    platform:=old_split.fee; subsidy:=old_split.subsidy; provider:=s.subtotal+subsidy-platform+s.tip;
    lines:=jsonb_build_array(jsonb_build_object('account','customer_advance','debit',s.total,'credit',0));
    if subsidy>0 then lines:=lines||jsonb_build_array(jsonb_build_object('account','promotion_subsidy','debit',subsidy,'credit',0)); end if;
    if platform>0 then lines:=lines||jsonb_build_array(jsonb_build_object('account','platform_revenue','debit',0,'credit',platform)); end if;
    if provider>0 then lines:=lines||jsonb_build_array(jsonb_build_object('account','provider_payable','debit',0,'credit',provider)); end if;
    if s.tax>0 then lines:=lines||jsonb_build_array(jsonb_build_object('account','tax_liability','debit',0,'credit',s.tax)); end if;
    insert into public.money_journals(obligation_id,business_key,kind,lines,evidence) values(o.id,'earnings:'||s.id,'earnings',lines,p_event);
    -- The booking is paid: its promotion is committed on the terms of the snapshot.
    perform private.promotion_commit(o.id);
  end if;
end $function$;
revoke all on function private.money_apply_capture(uuid,text,text,text) from public,anon,authenticated,service_role;

-- The public single checkout keeps its checks; an attempt that belongs to a plan is never opened
-- as a separate checkout (that would be a second way to pay the same request).
CREATE OR REPLACE FUNCTION private.money_prepare_checkout_admitted(p_snapshot uuid, p_mode text)
 RETURNS public.money_checkout_attempts
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid := auth.uid(); source_request public.service_requests;
begin
  if actor is null then
    raise exception 'Homeowner authorization required' using errcode = '42501';
  end if;
  select r.* into source_request
    from public.money_snapshots s
    join public.money_obligations o on o.id = s.obligation_id
    join public.service_requests r on r.id = o.service_request_id
    where s.id = p_snapshot and o.customer_id = actor;
  if not found then
    raise exception 'Homeowner authorization required' using errcode = '42501';
  end if;
  if source_request.zip_code is null or source_request.service_catalog_id is null then
    raise exception 'Request ZIP and catalog service required for checkout'
      using errcode = '22023';
  end if;
  if not private.r0_trial_admitted(
      actor, source_request.zip_code, source_request.service_catalog_id) then
    raise exception 'Trial invitation required for checkout'
      using errcode = '42501';
  end if;
  return private.money_checkout_source_guarded(p_snapshot,p_mode);
end $function$;
revoke all on function private.money_prepare_checkout_admitted(uuid,text) from public,anon,authenticated,service_role;

create or replace function public.money_prepare_checkout(p_snapshot uuid,p_mode text) returns public.money_checkout_attempts
language plpgsql security definer set search_path to '' as $function$
declare a public.money_checkout_attempts;
begin
  a:=private.money_prepare_checkout_admitted(p_snapshot,p_mode);
  if a.plan_checkout_id is not null and a.status<>'captured' then
    raise exception 'This service is being paid with its plan' using errcode='55000';
  end if;
  return a;
end $function$;

create function private.money_plan_checkout_view(p_plan uuid) returns jsonb
language sql stable security definer set search_path to '' as $function$
  select jsonb_build_object('id',p.id,'amount',p.amount,'currency',p.currency,'stripe_idempotency_key',p.stripe_idempotency_key,
    'created_at',p.created_at,'expires_at',p.expires_at,'status',p.status,'stripe_session_id',p.stripe_session_id,'checkout_url',p.checkout_url,
    'lines',(select jsonb_agg(jsonb_build_object('request_id',r.id,'name',r.service_type,'amount',a.amount) order by i.selection_index)
      from public.money_checkout_attempts a join public.money_obligations o on o.id=a.obligation_id
      join public.service_requests r on r.id=o.service_request_id
      join public.service_request_submission_items i on i.service_request_id=r.id
      where a.plan_checkout_id=p.id))
  from public.money_plan_checkouts p where p.id=p_plan
$function$;
revoke all on function private.money_plan_checkout_view(uuid) from public,anon,authenticated,service_role;

create function public.money_prepare_plan_checkout(p_request uuid) returns jsonb
language plpgsql security definer set search_path to '' as $function$
declare actor uuid:=auth.uid(); sub public.service_request_submissions; p public.money_plan_checkouts; m record;
  o public.money_obligations; s public.money_snapshots; a public.money_checkout_attempts;
  members uuid[]:='{}'; total bigint:=0; ends timestamptz; n integer; key text;
begin
  if actor is null then raise exception 'Homeowner authorization required' using errcode='42501'; end if;
  select x.* into sub from public.service_request_submissions x
    join public.service_request_submission_items i on i.submission_id=x.id
    where i.service_request_id=p_request and x.customer_id=actor for update of x;
  if not found then raise exception 'Homeowner authorization required' using errcode='42501'; end if;
  if not private.money_gate('plan_checkout') then raise exception 'Plan checkout is not activated' using errcode='55000'; end if;
  select * into p from public.money_plan_checkouts where submission_id=sub.id order by attempt_number desc limit 1 for update;
  -- Like a single checkout: an attempt that has not expired is the agreement; return it.
  if found and p.status<>'expired' then return private.money_plan_checkout_view(p.id); end if;
  n:=coalesce(p.attempt_number,0)+1;
  -- Lock order (PHASE-7-AUDIT-COMPLETENESS-M1B §2): each request's advisory lock and row, in request
  -- order, before any obligation. The guarded prepare below then re-takes them in the same order.
  for m in select r.id request_id from public.service_request_submission_items i
      join public.service_requests r on r.id=i.service_request_id
      where i.submission_id=sub.id order by r.id loop
    perform pg_advisory_xact_lock(hashtextextended(m.request_id::text,0));
    perform 1 from public.service_requests where id=m.request_id for update;
  end loop;
  for m in select r.id request_id,x.id obligation_id
      from public.service_request_submission_items i
      join public.service_requests r on r.id=i.service_request_id
      left join public.money_obligations x on x.service_request_id=r.id
      where i.submission_id=sub.id and r.status::text<>'cancelled' and coalesce(r.frequency,'one-time')='one-time'
      order by r.id loop
    if m.obligation_id is null then raise exception 'Plan not ready: every service needs confirmed terms' using errcode='55000'; end if;
    select * into strict o from public.money_obligations where id=m.obligation_id for update;
    if o.current_snapshot_id is null then raise exception 'Plan not ready: every service needs confirmed terms' using errcode='55000'; end if;
    select * into strict s from public.money_snapshots where id=o.current_snapshot_id;
    if o.captured>=s.total then continue; end if;  -- already paid on its own
    if o.captured>0 then raise exception 'Plan not ready: a service is partly paid' using errcode='55000'; end if;
    if exists(select 1 from public.money_checkout_attempts x where x.obligation_id=o.id and x.status in ('prepared','session_created','reconcile')) then
      raise exception 'A separate checkout is already open for a service in this plan' using errcode='55000';
    end if;
    a:=private.money_prepare_checkout_admitted(s.id,'full');
    if a.status<>'prepared' or a.plan_checkout_id is not null or a.stripe_session_id is not null or a.amount<>s.total then
      raise exception 'A separate checkout is already open for a service in this plan' using errcode='55000';
    end if;
    members:=members||a.id; total:=total+a.amount; ends:=least(coalesce(ends,a.expires_at),a.expires_at);
  end loop;
  if coalesce(array_length(members,1),0)<2 then
    raise exception 'A plan payment needs at least two unpaid services' using errcode='55000';
  end if;
  key:='plan:'||sub.id||':'||n;
  insert into public.money_plan_checkouts(submission_id,customer_id,attempt_number,amount,currency,business_key,stripe_idempotency_key,expires_at)
    values(sub.id,actor,n,total,'usd',key,'mercurius:money-plan-v1:'||key,ends) returning * into p;
  update public.money_checkout_attempts set plan_checkout_id=p.id where id=any(members);
  return private.money_plan_checkout_view(p.id);
end $function$;
revoke all on function public.money_prepare_plan_checkout(uuid) from public,anon,authenticated,service_role;
grant execute on function public.money_prepare_plan_checkout(uuid) to authenticated;

-- Every request of a plan checkout, then its obligations, in the repository's lock order.
create function private.money_lock_plan_checkout(p_plan uuid) returns void
language plpgsql security definer set search_path to '' as $function$
begin
  perform private.money_lock_lifecycle(array(select obligation_id from public.money_checkout_attempts where plan_checkout_id=p_plan));
  perform 1 from public.money_obligations where id in (select obligation_id from public.money_checkout_attempts where plan_checkout_id=p_plan) order by id for update;
end $function$;
revoke all on function private.money_lock_plan_checkout(uuid) from public,anon,authenticated,service_role;

create function public.money_attach_plan_checkout(p_plan uuid,p_session text,p_url text) returns void
language plpgsql security definer set search_path to '' as $function$
declare p public.money_plan_checkouts;
begin
  select * into strict p from public.money_plan_checkouts where id=p_plan for update;
  if p_session is null or p_session not like 'cs_%' or p_url is null or p_url !~ '^https://checkout.stripe.com/' then raise exception 'Invalid Stripe session'; end if;
  if p.stripe_session_id is not null and p.stripe_session_id<>p_session then raise exception 'Session reconciliation required'; end if;
  if p.status not in ('prepared','session_created','captured') then raise exception 'Attempt not attachable'; end if;
  update public.money_plan_checkouts set stripe_session_id=p_session,checkout_url=p_url,
    status=case when status='captured' then status else 'session_created' end where id=p.id;
end $function$;

create function public.money_flag_plan_checkout(p_plan uuid,p_code text) returns void
language plpgsql security definer set search_path to '' as $function$
declare p public.money_plan_checkouts;
begin
  select * into strict p from public.money_plan_checkouts where id=p_plan for update;
  perform private.money_lock_plan_checkout(p.id);
  update public.money_plan_checkouts set status='reconcile',failure_code=p_code where id=p.id and status in ('prepared','session_created');
  update public.money_checkout_attempts set status='reconcile',failure_code=p_code where plan_checkout_id=p.id and status in ('prepared','session_created');
  update public.money_obligations set reconciliation_open=true where id in (select obligation_id from public.money_checkout_attempts where plan_checkout_id=p.id);
end $function$;
revoke all on function public.money_attach_plan_checkout(uuid,text,text),public.money_flag_plan_checkout(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.money_attach_plan_checkout(uuid,text,text),public.money_flag_plan_checkout(uuid,text) to service_role;

create function public.money_process_plan_event(p_event text) returns text
language plpgsql security definer set search_path to '' as $function$
declare e public.money_webhook_events; p public.money_plan_checkouts; a public.money_checkout_attempts; pid text; code text;
begin
  select * into strict e from public.money_webhook_events where event_id=p_event for update;
  if e.status in ('processed','dead_letter') then return e.status; end if;
  update public.money_webhook_events set status='processing',attempt_count=attempt_count+1 where event_id=p_event;
  begin
    select * into strict p from public.money_plan_checkouts where id=(e.payload->>'plan_checkout_id')::uuid for update;
    if e.event_type='plan_capture' then
      pid:=e.payload->>'payment_id';
      if p.amount is distinct from (e.payload->>'amount')::bigint or p.currency is distinct from (e.payload->>'currency') or coalesce(pid,'') not like 'pi_%' then raise exception 'Capture mismatch'; end if;
      if p.status='captured' then
        if p.stripe_payment_id<>pid then raise exception 'Duplicate payment conflict'; end if;
      else
        if p.status='expired' then raise exception 'Capture on expired session requires reconciliation'; end if;
        if exists(select 1 from public.money_checkout_attempts x where x.stripe_payment_id=pid) then raise exception 'Payment identity conflict'; end if;
        if (select coalesce(sum(x.amount),0) from public.money_checkout_attempts x where x.plan_checkout_id=p.id)<>p.amount then raise exception 'Plan allocation mismatch'; end if;
        -- All or nothing: any request that cannot take its share fails the whole event for review.
        perform private.money_lock_plan_checkout(p.id);
        perform set_config('mercurius.plan_capture',p.id::text,true);
        for a in select * from public.money_checkout_attempts x where x.plan_checkout_id=p.id order by x.obligation_id loop
          perform private.money_apply_capture(a.id,pid,'capture:'||pid||':'||a.obligation_id,e.event_id);
        end loop;
        perform set_config('mercurius.plan_capture','',true);
        update public.money_plan_checkouts set status='captured',stripe_payment_id=pid,completed_at=now() where id=p.id;
      end if;
    elsif e.event_type='plan_checkout_expired' then
      if coalesce(e.payload->>'session_id','') not like 'cs_%' or (p.stripe_session_id is not null and p.stripe_session_id<>e.payload->>'session_id') then raise exception 'Expired session identity mismatch'; end if;
      if p.status='captured' then raise exception 'Paid session cannot expire'; end if;
      perform private.money_lock_plan_checkout(p.id);
      update public.money_checkout_attempts set status='expired' where plan_checkout_id=p.id and status<>'captured';
      update public.money_plan_checkouts set status='expired',stripe_session_id=e.payload->>'session_id' where id=p.id;
    else raise exception 'Unsupported event requires reconciliation'; end if;
    update public.money_webhook_events set status='processed',processed_at=now(),last_error=null,next_retry_at=null where event_id=p_event;
    return 'processed';
  exception when others then
    get stacked diagnostics code=returned_sqlstate;
    update public.money_webhook_events set status=case when attempt_count>=5 then 'dead_letter' else 'failed' end,last_error=code,next_retry_at=now()+interval '5 minutes' where event_id=p_event;
    return 'failed';
  end;
end $function$;
revoke all on function public.money_process_plan_event(text) from public,anon,authenticated,service_role;

-- money_process_event: routes the two plan events; a plan attempt cannot expire on its own; a
-- dispute on a plan's charge fails closed. Otherwise unchanged from 20260923001000. This function is
-- pinned by the Phase 7 drift guards (tests 137, 144, 145); the pins move with this migration and
-- the lock order is recorded in docs/agent/PLAN-CHECKOUT-LOCK-ORDER.md.
CREATE OR REPLACE FUNCTION public.money_process_event(p_event text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare e public.money_webhook_events; a public.money_checkout_attempts; o public.money_obligations; d public.money_disputes; state text; code text;
begin
  select * into strict e from public.money_webhook_events where event_id=p_event for update;
  if exists(select 1 from public.money_event_exclusions where event_id=p_event) then return 'reviewed_no_effect'; end if;
  if private.money_refund_event_resettles(e) then return private.money_process_refund_resettlement(p_event); end if;
  if e.event_type in ('capture','refund') then return public.money_process_payment_event(p_event); end if;
  if e.event_type in ('plan_capture','plan_checkout_expired') then return public.money_process_plan_event(p_event); end if;
  if e.status in ('processed','dead_letter') then return e.status; end if;
  update public.money_webhook_events set status='processing',attempt_count=attempt_count+1 where event_id=p_event;
  begin
    if e.event_type='observation' then
      -- Retained, nonfinancial observations do not regress successful payment/job state.
      null;
    elsif e.event_type='checkout_expired' then
      select * into strict a from public.money_checkout_attempts where id=(e.payload->>'attempt_id')::uuid;
      if a.plan_checkout_id is not null then raise exception 'Plan attempt requires plan expiry'; end if;
      perform 1 from public.money_obligations where id=a.obligation_id for update;
      select * into strict a from public.money_checkout_attempts where id=a.id for update;
      if coalesce(e.payload->>'session_id','') not like 'cs_%' or (a.stripe_session_id is not null and a.stripe_session_id<>e.payload->>'session_id') then raise exception 'Expired session identity mismatch'; end if;
      if a.status='captured' then raise exception 'Paid session cannot expire'; end if;
      update public.money_checkout_attempts set status='expired',stripe_session_id=e.payload->>'session_id' where id=a.id;
    elsif e.event_type='dispute' then
      -- TRACE-172: a dispute on a plan's one charge is not split by rule yet. It fails here, which
      -- holds every payout in the plan (money_payable) until finance reviews the event.
      if exists(select 1 from public.money_plan_checkouts x where x.stripe_payment_id=e.payload->>'payment_id') then raise exception 'Plan payment dispute requires reconciliation'; end if;
      select * into strict a from public.money_checkout_attempts where stripe_payment_id=e.payload->>'payment_id' and status='captured';
      select * into strict o from public.money_obligations where id=a.obligation_id for update;
      state:=e.payload->>'state';
      if state is null or state not in ('open','won','lost') or e.payload->>'currency' is distinct from 'usd'
        or (e.payload->>'amount')::bigint is null or (e.payload->>'amount')::bigint>a.amount then raise exception 'Dispute mismatch'; end if;
      select * into d from public.money_disputes where provider_id=e.payload->>'dispute_id' for update;
      if not found then
        insert into public.money_disputes(provider_id,obligation_id,payment_id,amount,status)
          values(e.payload->>'dispute_id',o.id,a.stripe_payment_id,(e.payload->>'amount')::bigint,'open') returning * into d;
        insert into public.money_journals(obligation_id,business_key,kind,lines,evidence) values(o.id,'dispute-open:'||d.provider_id,'chargeback_suspense',jsonb_build_array(
          jsonb_build_object('account','chargeback_suspense','debit',d.amount,'credit',0),jsonb_build_object('account','stripe_clearing','debit',0,'credit',d.amount)),e.event_id);
      elsif d.obligation_id<>o.id or d.payment_id<>a.stripe_payment_id or d.amount<>(e.payload->>'amount')::bigint then raise exception 'Dispute identity conflict'; end if;
      if d.status<>'open' and state<>'open' and d.status<>state then raise exception 'Conflicting dispute outcomes'; end if;
      if d.status='open' and state in ('won','lost') then
        update public.money_disputes set status=state where provider_id=d.provider_id;
        if state='won' then
          insert into public.money_journals(obligation_id,business_key,kind,lines,evidence) values(o.id,'dispute-won:'||d.provider_id,'chargeback_won',jsonb_build_array(
            jsonb_build_object('account','stripe_clearing','debit',d.amount,'credit',0),jsonb_build_object('account','chargeback_suspense','debit',0,'credit',d.amount)),e.event_id);
        end if;
      end if;
      insert into public.money_dispute_events(event_id,dispute_id,state) values(e.event_id,d.provider_id,state);
      update public.money_obligations set dispute_open=exists(select 1 from public.money_disputes x where x.obligation_id=o.id and
        (x.status='open' or (x.status='lost' and not exists(select 1 from public.money_chargeback_resolutions r where r.dispute_id=x.provider_id)))) where id=o.id;
    else raise exception 'Provider reconciliation required'; end if;
    update public.money_webhook_events set status='processed',processed_at=now(),last_error=null,next_retry_at=null where event_id=p_event;
    return 'processed';
  exception when others then
    get stacked diagnostics code=returned_sqlstate;
    update public.money_webhook_events set status=case when attempt_count>=5 then 'dead_letter' else 'failed' end,last_error=code,next_retry_at=now()+interval '5 minutes' where event_id=p_event;
    return 'failed';
  end;
end $function$;

-- Refund capacity is counted per request. Until now one payment belonged to one request, so
-- summing by payment id alone was the same thing; with a plan's shared payment it is not.
CREATE OR REPLACE FUNCTION private.money_refund_blocker(p_obligation uuid, p_payment text, p_service bigint, p_tax bigint, p_tip bigint)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare o public.money_obligations; s public.money_snapshots; a public.money_checkout_attempts;
begin
  select * into o from public.money_obligations where id=p_obligation;
  if not found then return 'not_found'; end if;
  select * into s from public.money_snapshots where id=o.current_snapshot_id;
  if not found then return 'not_found'; end if;
  if p_service is null or p_tax is null or p_tip is null or least(p_service,p_tax,p_tip)<0 or p_service+p_tax+p_tip=0 then return 'refund_amount_invalid'; end if;
  select * into a from public.money_checkout_attempts where obligation_id=o.id and stripe_payment_id=p_payment and status='captured';
  if not found then return 'payment_not_captured'; end if;
  if o.captured<s.total and (p_tax<>0 or p_tip<>0) then return 'deposit_service_only'; end if;
  if (select coalesce(sum(service),0)+p_service>s.subtotal or coalesce(sum(tax),0)+p_tax>s.tax or coalesce(sum(tip),0)+p_tip>s.tip
    from public.money_refund_authorizations r where r.obligation_id=o.id and not exists(select 1 from public.money_refund_releases z where z.authorization_id=r.id)) then return 'refund_exceeds_components'; end if;
  if (select coalesce(sum(service+tax+tip),0)+p_service+p_tax+p_tip from public.money_refund_authorizations r where r.obligation_id=o.id and r.payment_id=p_payment and not exists(select 1 from public.money_refund_releases z where z.authorization_id=r.id))>a.amount then
    return 'refund_exceeds_payment';
  end if;
  if private.money_ach_unpaid_statement(o.id) then return 'on_ach_statement'; end if;
  if exists(select 1 from public.money_disputes where obligation_id=o.id and status in ('open','lost')) then return 'chargeback_open'; end if;
  return null;
end $function$;

CREATE OR REPLACE FUNCTION public.money_authorize_refund(p_obligation uuid, p_payment text, p_service bigint, p_tax bigint, p_tip bigint, p_key text, p_actor uuid, p_approver uuid, p_policy text, p_reason text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare o public.money_obligations; s public.money_snapshots; existing public.money_refund_authorizations; result uuid;
begin
  perform public.money_require_finance(p_actor); perform public.money_require_finance(p_approver);
  perform public.money_require_review(p_actor,p_approver,jsonb_build_object('operation','refund','obligation',p_obligation,'payment',p_payment,'service',p_service,'tax',p_tax,'tip',p_tip,'key',p_key,'policy',p_policy,'reason',p_reason));
  select * into strict o from public.money_obligations where id=p_obligation for update;
  select * into strict s from public.money_snapshots where id=o.current_snapshot_id;
  select * into existing from public.money_refund_authorizations where business_key=p_key;
  if found then
    if existing.obligation_id<>p_obligation or existing.payment_id<>p_payment or existing.service<>p_service or existing.tax<>p_tax or existing.tip<>p_tip
      or existing.created_by<>p_actor or existing.approved_by<>p_approver or existing.policy_evidence<>p_policy or existing.reason<>p_reason then raise exception 'Refund idempotency conflict'; end if;
    return existing.id;
  end if;
  if o.captured<s.total and (p_tax<>0 or p_tip<>0) then raise exception 'Deposit refunds apply only to service advance'; end if;
  if not exists(select 1 from public.money_checkout_attempts where obligation_id=o.id and stripe_payment_id=p_payment and status='captured') then raise exception 'Captured payment required'; end if;
  -- Include pending authorizations: no concurrent oversubscription of refundable components.
  if (select coalesce(sum(service),0)+p_service>s.subtotal or coalesce(sum(tax),0)+p_tax>s.tax or coalesce(sum(tip),0)+p_tip>s.tip from public.money_refund_authorizations r where r.obligation_id=o.id and not exists(select 1 from public.money_refund_releases z where z.authorization_id=r.id))
    then raise exception 'Refund exceeds remaining components'; end if;
  if (select coalesce(sum(service+tax+tip),0)+p_service+p_tax+p_tip from public.money_refund_authorizations r where r.obligation_id=o.id and r.payment_id=p_payment and not exists(select 1 from public.money_refund_releases z where z.authorization_id=r.id))
    > (select amount from public.money_checkout_attempts where obligation_id=o.id and stripe_payment_id=p_payment and status='captured') then raise exception 'Refund exceeds payment'; end if;
  insert into public.money_refund_authorizations(obligation_id,payment_id,service,tax,tip,business_key,created_by,approved_by,policy_evidence,reason)
    values(o.id,p_payment,p_service,p_tax,p_tip,p_key,p_actor,p_approver,p_policy,p_reason) returning id into result;
  return result;
end $function$;

CREATE OR REPLACE FUNCTION private.money_cancellation_refund_line(p_operation uuid, p_payment text)
 RETURNS TABLE(obligation_id uuid, refund_percent integer, assessment_hash text, target_service bigint, target_tax bigint, target_tip bigint, service bigint, tax bigint, tip bigint, policy_evidence text, business_key text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare op public.job_operations; o public.money_obligations; s public.money_snapshots;
  decision public.money_provider_replacement_decisions; attempt public.money_checkout_attempts; pct integer; prior_capacity bigint; line_total bigint;
  line_start bigint; line_end bigint; allocated_service bigint; allocated_tax bigint; allocated_tip bigint;
begin
  select j.* into strict op from public.job_operations j where j.id=p_operation;
  if op.kind in ('provider_cancel','no_show') then
    select * into decision from public.money_provider_replacement_decisions where operation_id=op.id and outcome='no_replacement';
    if decision.id is null then
      raise exception 'Recorded no-replacement decision required for provider cancellation';
    end if;
    op.policy_assessment:=op.policy_assessment || jsonb_build_object('refund_percent',100,'replacement_decision',to_jsonb(decision));
  elsif op.kind<>'customer_cancel' then
    raise exception 'Recorded no-replacement decision required for provider cancellation';
  end if;
  if op.policy_assessment->>'policy'<>'CFG-006/007'
    or coalesce(op.policy_assessment->>'refund_percent','') !~ '^(0|50|100)$' then
    raise exception 'Approved cancellation assessment required';
  end if;
  select x.* into strict o from public.money_obligations x where x.service_request_id=op.job_id;
  select x.* into strict s from public.money_snapshots x where x.id=o.current_snapshot_id;
  select a.* into strict attempt from public.money_checkout_attempts a
    where a.obligation_id=o.id and a.stripe_payment_id=p_payment and a.status='captured';
  if not exists(select 1 from public.service_requests r where r.id=op.job_id and r.status='cancelled') then
    raise exception 'Canonical cancelled service required';
  end if;
  pct:=(op.policy_assessment->>'refund_percent')::integer;
  assessment_hash:=encode(sha256(convert_to(
    jsonb_build_object('operation_id',op.id,'job_id',op.job_id,'actor_id',op.actor_id,
      'kind',op.kind,'reason',op.reason,'before',op.before_value,'assessment',op.policy_assessment,
      'created_at',op.created_at)::text,'UTF8')),'hex');
  refund_percent:=pct;
  obligation_id:=o.id;
  if o.captured>=s.total then
    target_service:=round(s.subtotal::numeric*pct/100)::bigint;
    target_tax:=round(s.tax::numeric*pct/100)::bigint;
    target_tip:=round(s.tip::numeric*pct/100)::bigint;
  else
    target_service:=round(o.captured::numeric*pct/100)::bigint;
    target_tax:=0; target_tip:=0;
  end if;
  -- Earlier adjustments and pending authorizations count toward the policy target.
  select greatest(target_service-coalesce(sum(r.service),0),0),
    greatest(target_tax-coalesce(sum(r.tax),0),0),
    greatest(target_tip-coalesce(sum(r.tip),0),0)
    into target_service,target_tax,target_tip
    from public.money_refund_authorizations r where r.obligation_id=o.id and not exists(select 1 from public.money_refund_releases z where z.authorization_id=r.id)
      and not exists(select 1 from public.money_operation_refund_sources x
        where x.authorization_id=r.id and x.operation_id=p_operation);
  select coalesce(sum(greatest(a.amount-coalesce(r.reserved,0),0)),0)::bigint into prior_capacity
    from public.money_checkout_attempts a
    left join lateral (select sum(x.service+x.tax+x.tip)::bigint reserved
      from public.money_refund_authorizations x where x.obligation_id=o.id and x.payment_id=a.stripe_payment_id and not exists(select 1 from public.money_refund_releases z where z.authorization_id=x.id)
        and not exists(select 1 from public.money_operation_refund_sources z
          where z.authorization_id=x.id and z.operation_id=p_operation)) r on true
    where a.obligation_id=o.id and a.status='captured' and a.stripe_payment_id is not null
      and (coalesce(a.completed_at,a.created_at),a.id)<(coalesce(attempt.completed_at,attempt.created_at),attempt.id);
  line_start:=least(prior_capacity,target_service+target_tax+target_tip);
  line_total:=least(
    greatest(attempt.amount-coalesce((select sum(r.service+r.tax+r.tip)
      from public.money_refund_authorizations r where r.obligation_id=o.id and r.payment_id=p_payment and not exists(select 1 from public.money_refund_releases z where z.authorization_id=r.id)
        and not exists(select 1 from public.money_operation_refund_sources z
          where z.authorization_id=r.id and z.operation_id=p_operation)),0),0),
    greatest(target_service+target_tax+target_tip-line_start,0));
  line_end:=line_start+line_total;
  service:=greatest(least(line_end,target_service)-greatest(line_start,0),0);
  tax:=greatest(least(line_end,target_service+target_tax)-greatest(line_start,target_service),0);
  tip:=greatest(least(line_end,target_service+target_tax+target_tip)-greatest(line_start,target_service+target_tax),0);
  policy_evidence:='phase4-operation:'||op.id||':'||assessment_hash;
  business_key:='phase4-cancel:'||op.id||':'||p_payment;
  return next;
end $function$;

-- What a homeowner sees about paying for a plan. Advisory: money_prepare_plan_checkout decides.
create function private.money_plan_payment_state(p_submission uuid) returns jsonb
language plpgsql stable security definer set search_path to '' as $function$
declare services jsonb; latest public.money_plan_checkouts; ready integer; waiting integer; open boolean:=private.money_gate('plan_checkout');
begin
  select jsonb_agg(jsonb_build_object('request_id',t.id,'service_type',t.service_type,'state',t.state,
      'amount',case when t.state in ('ready','paid') then t.total end) order by t.selection_index)
    into services
    from (select r.id,r.service_type,i.selection_index,s.total,
        case when r.status::text='cancelled' then 'removed'
          when coalesce(r.frequency,'one-time')<>'one-time' then 'per_visit'
          when s.id is not null and o.captured>=s.total then 'paid'
          when r.quote_status='submitted' then 'quote_needs_answer'
          when r.status::text not in ('scheduled','in_progress','pending_review','vendor_completed','homeowner_confirmed','completed','review_requested','reviewed','closed') then 'waiting_provider'
          when s.id is null or s.expires_at<=now() or o.captured>0 or o.dispute_open or o.reconciliation_open then 'confirming_price'
          when exists(select 1 from public.money_checkout_attempts a where a.obligation_id=o.id and a.plan_checkout_id is null
            and a.status in ('prepared','session_created','reconcile')) then 'separate_checkout'
          else 'ready' end state
      from public.service_request_submission_items i
      join public.service_requests r on r.id=i.service_request_id
      left join public.money_obligations o on o.service_request_id=r.id
      left join public.money_snapshots s on s.id=o.current_snapshot_id
      where i.submission_id=p_submission) t;
  select count(*) filter (where x->>'state'='ready'),count(*) filter (where x->>'state' in ('quote_needs_answer','waiting_provider','confirming_price','separate_checkout'))
    into ready,waiting from jsonb_array_elements(services) x;
  select * into latest from public.money_plan_checkouts where submission_id=p_submission order by attempt_number desc limit 1;
  return jsonb_build_object('plan_id',p_submission,'services',services,'activated',open,
    'total',(select coalesce(sum((x->>'amount')::bigint),0) from jsonb_array_elements(services) x where x->>'state'='ready'),
    'payable',open and ready>=2 and waiting=0 and (latest.id is null or latest.status in ('prepared','session_created','expired')),
    'checkout_status',latest.status);
end $function$;
revoke all on function private.money_plan_payment_state(uuid) from public,anon,authenticated,service_role;

create function public.homeowner_plan_payment(p_request uuid) returns jsonb
language plpgsql stable security definer set search_path to '' as $function$
declare actor uuid:=auth.uid(); sub_id uuid;
begin
  if actor is null then raise exception 'Homeowner authorization required' using errcode='42501'; end if;
  select x.id into sub_id from public.service_request_submissions x
    join public.service_request_submission_items i on i.submission_id=x.id
    where i.service_request_id=p_request and x.customer_id=actor;
  if sub_id is null then return null; end if;
  return private.money_plan_payment_state(sub_id);
end $function$;
revoke all on function public.homeowner_plan_payment(uuid) from public,anon,authenticated,service_role;
grant execute on function public.homeowner_plan_payment(uuid) to authenticated;

-- The homeowner's plans that can be paid now, for the dashboard. Empty while the gate is closed.
create function public.homeowner_plans_to_pay() returns jsonb
language plpgsql stable security definer set search_path to '' as $function$
declare actor uuid:=auth.uid(); result jsonb;
begin
  if actor is null then raise exception 'Homeowner authorization required' using errcode='42501'; end if;
  if not private.money_gate('plan_checkout') then return '[]'::jsonb; end if;
  select coalesce(jsonb_agg(jsonb_build_object('plan_id',t.state->'plan_id','total',t.state->'total',
      'request_id',(select x->'request_id' from jsonb_array_elements(t.state->'services') x where x->>'state'='ready' limit 1),
      'services',(select count(*) from jsonb_array_elements(t.state->'services') x where x->>'state'='ready')) order by t.created_at),'[]'::jsonb)
    into result
    from (select x.created_at,private.money_plan_payment_state(x.id) state from public.service_request_submissions x
      where x.customer_id=actor and (select count(*) from public.service_request_submission_items i where i.submission_id=x.id)>=2) t
    where (t.state->>'payable')::boolean;
  return result;
end $function$;
revoke all on function public.homeowner_plans_to_pay() from public,anon,authenticated,service_role;
grant execute on function public.homeowner_plans_to_pay() to authenticated;
