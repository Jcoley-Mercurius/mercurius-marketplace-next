-- TRACE-185: tell the homeowner their plan is ready when the last thing in its way was a separate
-- checkout that has now closed.
--
-- A plan is not payable while one of its services has its own checkout open
-- (private.money_plan_payment_state, state `separate_checkout`). When that checkout expired or was
-- otherwise closed, nothing asked for the plan to be looked at again, so the notice (TRACE-178)
-- waited for the next recorded change to the plan, which might never come.
--
-- A checkout attempt leaving its open states is a recorded event. This adds a third queueing
-- trigger beside the two from 20261222001000: it only adds a row to private.plan_ready_checks, and
-- the existing deferred trigger there runs the existing check at commit. The check, its lock, the
-- once-per-plan ledger and the wording are unchanged. The trigger writes to no money table and
-- does nothing while the plan_checkout gate is closed.
--
-- Not covered, as before: a plan that becomes payable only because time passed (nothing is
-- recorded) or because the gate was opened.
--
-- Additive only. No existing function, table, trigger, policy or grant is changed.
create function private.plan_ready_queue_attempt() returns trigger
language plpgsql security definer set search_path to '' as $function$
begin
  if not private.money_gate('plan_checkout') then return null; end if;
  insert into private.plan_ready_checks(submission_id)
    select i.submission_id
      from public.money_obligations o
      join public.service_request_submission_items i on i.service_request_id = o.service_request_id
     where o.id = new.obligation_id;
  return null;
end $function$;
revoke all on function private.plan_ready_queue_attempt() from public, anon, authenticated, service_role;

-- A service's own checkout (not the plan's) stopped being open.
create trigger plan_ready_queue_attempt
  after update of status on public.money_checkout_attempts
  for each row
  when (new.plan_checkout_id is null
    and old.status in ('prepared', 'session_created', 'reconcile')
    and new.status not in ('prepared', 'session_created', 'reconcile'))
  execute function private.plan_ready_queue_attempt();
