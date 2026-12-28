-- #376 (L-04): two finance operators publish the payable price of a one-time booking through the existing
-- review gateway: one prepares it, a different one approves exactly that command, and the preparer runs it.
--
-- The kernel is unchanged: public.money_publish_snapshot still requires the approval, prices the booking
-- again from its own source, refuses a changed source and stamps the commission from policy. This adds the
-- operator commands in front of it, which had no signed-in caller before.
--
-- Closed by default: the 'price_publication' gate. No signed-in command opens a gate; it opens as a separate,
-- owner-authorized step, after the tax rules (#377). Prices for recurring visits and promotional bookings
-- are refused here by name.

-- 1. The switch.
insert into private.money_feature_gates(name,enabled,reason)
  values('price_publication',false,'#376: off until tax rules are approved (DEC-2026-015 item 4) and the owner activates price publication')
  on conflict (name) do nothing;

-- 2. A price request carries what the approver was shown beside the exact command.
alter table public.money_review_requests drop constraint money_review_requests_operation_check;
alter table public.money_review_requests add constraint money_review_requests_operation_check check(operation in (
  'event_exclusion','reconciliation_resolution','hold_resolution','refund_authorization','cancellation_refund','chargeback_allocation','ach_preparation','ach_retry','ach_withdrawal','ach_late_settlement','payout_recovery','bank_statement_close','refund_release','refund_late_failure','refund_late_resend','refund_late_release','repayment_reversal','snapshot'));
alter table public.money_review_requests drop constraint money_review_requests_terms_shape;
alter table public.money_review_requests add constraint money_review_requests_terms_shape check(
  case when operation='ach_preparation' then coalesce(jsonb_typeof(terms)='array',false)
    when operation='snapshot' then coalesce(jsonb_typeof(terms)='object',false)
    else terms is null end);

-- 3. The price of one booking, from its own source. The operator supplies only what no source holds: for a
-- fixed price, the tax and its evidence. An accepted quote already carries both, and nothing is added to it.
create function private.money_price_breakdown(p_request uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.service_requests; source jsonb; t public.request_quote_terms; bps integer; result jsonb; subtotal bigint;
begin
  select * into r from public.service_requests where id=p_request;
  if r.id is null then raise exception 'Booking not found' using errcode='P0002'; end if;
  if r.recurrence_parent_id is not null or coalesce(r.frequency,'one-time')<>'one-time' then
    raise exception 'Only a one-time booking can be priced here' using errcode='22023';
  end if;
  bps:=private.money_standard_commission_bps();
  if bps is null then raise exception 'No commission policy is in force' using errcode='55000'; end if;
  source:=private.money_source(p_request);
  if source ? 'promotion' then raise exception 'A booking with a promotion cannot be priced here yet' using errcode='22023'; end if;
  if source->>'kind'='quote' then
    select * into t from public.request_quote_terms where quote_id=r.current_quote_id;
    if t.quote_id is null or t.tax_status<>'confirmed' or t.total_cents is distinct from (source->>'total')::bigint then
      raise exception 'The accepted quote has no complete itemized price; send a new revision' using errcode='22023';
    end if;
    subtotal:=t.subtotal_cents;
    result:=jsonb_build_object('service',t.service_cents,'addons',t.addons_cents,'discount',t.discount_cents,
      'tax',t.tax_cents,'tax_evidence',t.tax_basis,'total',t.total_cents,
      'discount_terms',case when t.discount_cents>0 then 'Discount itemized in the accepted quote, revision '||r.quote_revision end);
  else
    subtotal:=(source->>'service')::bigint+coalesce((source->>'addons')::bigint,0);
    result:=jsonb_build_object('service',(source->>'service')::bigint,'addons',coalesce((source->>'addons')::bigint,0),'discount',0,
      'tax',null,'tax_evidence',null,'total',null,'discount_terms',null);
  end if;
  return result||jsonb_build_object('kind',source->>'kind','source_version',source->>'version','subtotal',subtotal,'tip',0,
    'commission_rate_bps',bps,'commission',round(subtotal::numeric*bps/10000)::bigint,
    'provider_amount',subtotal-round(subtotal::numeric*bps/10000)::bigint);
end $$;

-- Why a price request can no longer be approved or run, without taking a lock. Publication itself prices the
-- booking again and is the final check.
create function private.money_price_blocker(p_request uuid,p_command jsonb,p_terms jsonb) returns text
language plpgsql stable security definer set search_path='' as $$
declare r public.service_requests; o public.money_obligations;
begin
  if not private.money_gate('price_publication') then return 'price_publication_off'; end if;
  select * into r from public.service_requests where id=p_request;
  if r.id is null then return 'not_found'; end if;
  select * into o from public.money_obligations where service_request_id=r.id;
  if exists(select 1 from public.money_commercial_sources c where c.snapshot_id=o.current_snapshot_id and c.reviewed_terms=p_command->'terms') then
    return 'completed';
  end if;
  if r.customer_id is null or r.contractor_id is null or r.status not in ('scheduled','in_progress')
    or r.recurrence_parent_id is not null or coalesce(r.frequency,'one-time')<>'one-time' then return 'not_eligible'; end if;
  if exists(select 1 from public.money_checkout_attempts a where a.obligation_id=o.id) then return 'checkout_started'; end if;
  if private.money_source_context(r) is distinct from p_terms->'context' or r.current_quote_id::text is distinct from p_terms->>'quote'
    or private.one_time_source_problem(r) is not null then return 'source_changed'; end if;
  if o.current_snapshot_id::text is distinct from p_terms->>'replaces' then return 'price_changed'; end if;
  if private.money_standard_commission_bps() is distinct from (p_terms->>'commission_rate_bps')::integer then return 'commission_changed'; end if;
  -- Checkout itself needs 31 minutes left.
  if (p_command#>>'{terms,expires_at}')::timestamptz<=now()+interval '31 minutes' then return 'terms_expired'; end if;
  return null;
end $$;

create function private.money_price_request_details(q public.money_review_requests) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('service_request_id',q.subject,'service_type',r.service_type,
    'payee_name',(select c.name from public.contractors c where c.id=(q.terms#>>'{context,contractor}')::uuid),
    'homeowner_name',(select p.full_name from public.profiles p where p.user_id=(q.terms#>>'{context,customer}')::uuid),
    'kind',q.terms->>'kind','commission_rate_bps',(q.terms->>'commission_rate_bps')::integer,
    'commission',(q.terms->>'commission')::bigint,'provider_amount',(q.terms->>'provider_amount')::bigint,
    'service',(t->>'service')::bigint,'addons',(t->>'addons')::bigint,'discount',(t->>'discount')::bigint,
    'subtotal',(t->>'subtotal')::bigint,'tax',(t->>'tax')::bigint,'tax_evidence',t->>'tax_evidence','tip',(t->>'tip')::bigint,
    'total',(t->>'total')::bigint,'payable_until',t->>'expires_at')
  from (select q.command->'terms' t) x left join public.service_requests r on r.id=q.subject::uuid
$$;

-- 4. The signed-in commands. Each needs the restricted finance authority.
-- Bookings waiting for a payable price: scheduled or started one-time work with no current price and no
-- checkout. Nothing here decides an amount.
create function public.money_price_queue() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  perform public.money_require_finance(auth.uid());
  return jsonb_build_object('active',private.money_gate('price_publication'),'items',coalesce((select jsonb_agg(i.item order by i.at nulls last,i.id) from (
    select r.id,r.scheduled_start_at at,jsonb_build_object('request_id',r.id,'service_type',r.service_type,'scheduled_start_at',r.scheduled_start_at,
      'payee_name',c.name,'homeowner_name',(select p.full_name from public.profiles p where p.user_id=r.customer_id),
      'kind',case when r.current_quote_id is not null then 'quote' else 'offering' end,
      'problem',private.one_time_source_problem(r),
      'price_state',case when s.id is null then 'none' when s.expires_at<=now()+interval '31 minutes' then 'expired' else 'changed' end,
      'open_request_id',(select q.id from public.money_review_requests q where q.operation='snapshot' and q.subject=r.id::text
        and now()<private.money_review_expires_at(q.created_at) and not exists(select 1 from public.money_review_executions x where x.request_id=q.id)
        and private.money_price_blocker(r.id,q.command,q.terms) is null
        order by q.created_at desc limit 1)) item
    from public.service_requests r join public.contractors c on c.id=r.contractor_id
      left join public.money_obligations o on o.service_request_id=r.id
      left join public.money_snapshots s on s.id=o.current_snapshot_id
      left join public.money_commercial_sources m on m.snapshot_id=s.id
    where r.customer_id is not null and r.status in ('scheduled','in_progress') and r.recurrence_parent_id is null
      and coalesce(r.frequency,'one-time')='one-time'
      and not exists(select 1 from public.money_checkout_attempts a where a.obligation_id=o.id)
      and (s.id is null or s.expires_at<=now()+interval '31 minutes'
        or m.evidence->'context' is distinct from private.money_source_context(r) or m.evidence#>>'{quote,id}' is distinct from r.current_quote_id::text)
    order by r.scheduled_start_at nulls last,r.id limit 200) i),'[]'::jsonb));
end $$;

create function public.money_price_preview(p_request uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
  perform public.money_require_finance(auth.uid());
  return private.money_price_breakdown(p_request);
end $$;

create function public.money_operator_request_price(p_request uuid,p_source_version text,p_tax bigint,p_tax_evidence text,
  p_payable_until timestamptz,p_reason text,p_key text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); b jsonb; r public.service_requests; o public.money_obligations; tax bigint; evidence text; command jsonb; terms jsonb;
begin
  perform public.money_require_finance(actor);
  perform private.money_require_key(p_key);
  perform private.money_require_text(p_reason,'Reason');
  if not private.money_gate('price_publication') then raise exception 'Finance review not actionable: price_publication_off' using errcode='55000'; end if;
  -- The established order: request advisory lock, request row, then the priced rows.
  perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));
  perform 1 from public.service_requests where id=p_request for update;
  b:=private.money_price_breakdown(p_request);
  if p_source_version is distinct from b->>'source_version' then raise exception 'Commercial source changed; review current terms' using errcode='40001'; end if;
  if b->>'kind'='quote' then
    -- The homeowner accepted this tax and total; an operator cannot restate them.
    if p_tax is not null or p_tax_evidence is not null then raise exception 'The accepted quote already states its tax' using errcode='22023'; end if;
    tax:=(b->>'tax')::bigint; evidence:=b->>'tax_evidence';
  else
    perform private.money_require_cents((b->>'subtotal')::bigint,p_tax,0);
    perform private.money_require_text(p_tax_evidence,'Tax evidence');
    tax:=p_tax; evidence:=btrim(p_tax_evidence);
  end if;
  if p_payable_until is null or p_payable_until<=now()+interval '31 minutes' then
    raise exception 'Choose a later payable-until time' using errcode='22023';
  end if;
  select * into r from public.service_requests where id=p_request;
  select * into o from public.money_obligations where service_request_id=p_request;
  terms:=jsonb_build_object('service',b->'service','addons',b->'addons','discount',b->'discount','adjustment',0,'subtotal',b->'subtotal',
    'tax',tax,'tip',0,'deposit',0,'total',(b->>'subtotal')::bigint+tax,'currency','usd','source_version',b->>'source_version',
    'policy_version','CFG-005/008:money-v1','tax_evidence',evidence,'promotion_terms',b->'discount_terms','reason',btrim(p_reason),
    'expires_at',to_char(p_payable_until at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));
  command:=jsonb_build_object('operation','snapshot','request',p_request,'terms',terms);
  return private.money_store_review_request(actor,p_key,'snapshot',p_request::text,o.id,command,btrim(p_reason),evidence,true,
    jsonb_build_object('context',private.money_source_context(r),'quote',r.current_quote_id,'replaces',o.current_snapshot_id,'kind',b->>'kind',
      'commission_rate_bps',b->'commission_rate_bps','commission',b->'commission','provider_amount',b->'provider_amount'));
end $$;

revoke all on function private.money_price_breakdown(uuid),private.money_price_blocker(uuid,jsonb,jsonb),
  private.money_price_request_details(public.money_review_requests) from public,anon,authenticated,service_role;
revoke all on function public.money_price_queue(),public.money_price_preview(uuid),
  public.money_operator_request_price(uuid,text,bigint,text,timestamptz,text,text) from public,anon,service_role;
grant execute on function public.money_price_queue(),public.money_price_preview(uuid),
  public.money_operator_request_price(uuid,text,bigint,text,timestamptz,text,text) to authenticated;

-- 5. The shared review gateway, restated from its current definitions. The only changes are the 'snapshot' branches.
CREATE OR REPLACE FUNCTION private.money_request_blocker(p_operation text, p_subject text, p_command jsonb, p_terms jsonb)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if p_operation='snapshot' then
    return private.money_price_blocker(p_subject::uuid,p_command,p_terms);
  elsif p_operation='ach_preparation' then
    return private.money_ach_preparation_blocker(p_subject::date,p_terms);
  elsif p_operation='ach_retry' then
    return private.money_ach_retry_blocker(p_subject::uuid);
  elsif p_operation='ach_withdrawal' then
    return private.money_ach_withdrawal_blocker(p_subject::uuid,p_command->>'status');
  elsif p_operation='ach_late_settlement' then
    return private.money_ach_late_settlement_blocker(p_subject::uuid,p_command->>'bank_ref');
  elsif p_operation='refund_late_failure' then
    return private.money_refund_late_failure_blocker(p_subject::uuid,p_command->>'reference',p_command->>'key');
  elsif p_operation='refund_late_resend' then
    return private.money_refund_late_resend_blocker(p_subject::uuid,p_command->>'reference',p_command->>'key');
  elsif p_operation='refund_late_release' then
    return private.money_refund_late_release_blocker(p_subject::uuid,p_command->>'reference',p_command->>'key');
  elsif p_operation='repayment_reversal' then
    return private.money_repayment_reversal_blocker(p_subject::uuid,(p_command->>'amount')::bigint,(p_command->>'returnable')::bigint,p_command->>'key');
  elsif p_operation='refund_release' then
    return private.money_refund_release_blocker(p_subject::uuid,p_command->>'reference');
  elsif p_operation='payout_recovery' then
    return private.money_payout_recovery_blocker(p_subject::uuid,p_command->>'kind',(p_command->>'amount')::bigint,
      (p_command->>'owed')::bigint,p_command->>'key');
  elsif p_operation='bank_statement_close' then
    return private.money_bank_statement_close_blocker(p_subject::uuid,(p_command->>'lines')::integer,(p_command->>'debits')::bigint,
      (p_command->>'credits')::bigint);
  end if;
  return private.money_command_blocker(p_operation,p_subject,p_command);
end $function$;

CREATE OR REPLACE FUNCTION public.money_operator_execute_review(p_request uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); q public.money_review_requests; approver uuid; blocker text; job uuid;
  payouts uuid[]; i public.money_ach_items;
begin
  perform public.money_require_finance(actor);
  select * into q from public.money_review_requests where id=p_request for update;
  if not found then raise exception 'Finance review request not found' using errcode='P0002'; end if;
  if q.requested_by<>actor then raise exception 'Only the requesting finance operator can execute this command' using errcode='42501'; end if;
  if exists(select 1 from public.money_review_executions where request_id=q.id) then
    return jsonb_build_object('request_id',q.id,'operation',q.operation,'replay',true);
  end if;
  if now()>=private.money_review_expires_at(q.created_at) then
    raise exception 'Finance review request expired; request it again' using errcode='55000';
  end if;
  -- Two requests for the same subject serialize here; the second then sees it completed. Batches
  -- share one lock because weeks of different requests may overlap.
  perform pg_advisory_xact_lock(hashtextextended('money_review_subject:'||q.operation||':'
    ||case when q.operation='ach_preparation' then 'all' else q.subject end,0));
  -- Take the rows the kernel will lock, in the kernel's order, before checking.
  if q.operation='snapshot' then
    perform pg_advisory_xact_lock(hashtextextended(q.subject,0));
    perform 1 from public.service_requests where id=q.subject::uuid for update;
  elsif q.operation='event_exclusion' then
    perform 1 from public.money_webhook_events where event_id=q.subject for update;
  elsif q.operation='cancellation_refund' then
    select job_id into strict job from public.job_operations where id=split_part(q.subject,':',1)::uuid;
    perform pg_advisory_xact_lock(hashtextextended(job::text,0));
    perform 1 from public.service_requests where id=job for update;
    perform 1 from public.money_obligations where service_request_id=job for update;
  elsif q.operation='ach_preparation' then
    payouts:=array(select x.v::uuid from jsonb_array_elements_text(q.command->'obligations') with ordinality x(v,n) order by x.n);
    perform private.money_lock_lifecycle(payouts);
    perform 1 from public.vendor_onboarding where contractor_id in(
      select private.money_effective_contractor(id) from public.money_obligations where id=any(payouts)
    ) order by contractor_id for share;
    perform 1 from public.money_obligations where id=any(payouts) order by id for update;
  elsif q.operation in ('ach_retry','ach_withdrawal','ach_late_settlement') then
    select item.* into strict i from public.money_ach_items item join public.money_ach_attempts attempt on attempt.item_id=item.id
      where attempt.id=q.subject::uuid;
    perform private.money_lock_lifecycle(array[i.obligation_id]);
    perform 1 from public.vendor_onboarding where contractor_id=i.contractor_id for share;
    perform 1 from public.money_obligations where id=i.obligation_id for update;
  elsif q.operation in ('payout_recovery','repayment_reversal','refund_late_release') then
    perform private.money_lock_lifecycle(array[q.obligation_id]);
    perform 1 from public.money_obligations where id=q.obligation_id for update;
  elsif q.operation='bank_statement_close' then
    perform private.money_lock_bank_statements();
    perform 1 from public.money_bank_statements where id=q.subject::uuid for update;
  else
    perform 1 from public.money_obligations where id=q.obligation_id for update;
  end if;
  approver:=private.money_review_approver(q.id);
  if approver is null then
    raise exception 'Separate authenticated approval of exact financial command required' using errcode='42501';
  end if;
  blocker:=private.money_request_blocker(q.operation,q.subject,q.command,q.terms);
  if blocker is not null then raise exception 'Finance review not actionable: %',blocker using errcode='55000'; end if;
  if q.operation='snapshot' then
    perform public.money_publish_snapshot(q.subject::uuid,q.command->'terms',actor,approver);
  elsif q.operation='event_exclusion' then
    perform public.money_exclude_event(q.subject,actor,approver,q.reason,q.evidence);
  elsif q.operation='reconciliation_resolution' then
    perform public.money_resolve_reconciliation(q.subject::uuid,actor,approver,q.reason);
  elsif q.operation='hold_resolution' then
    -- Requests made before owner decision G3 run as approved until they expire.
    perform public.money_require_finance(approver);
    perform public.money_require_review(actor,approver,q.command);
    perform public.money_resolve_hold(q.subject::uuid,actor,q.reason,q.evidence);
  elsif q.operation='refund_authorization' then
    perform public.money_authorize_refund(q.obligation_id,q.command->>'payment',(q.command->>'service')::bigint,(q.command->>'tax')::bigint,
      (q.command->>'tip')::bigint,q.command->>'key',actor,approver,q.command->>'policy',q.command->>'reason');
  elsif q.operation='cancellation_refund' then
    perform public.money_authorize_cancellation_refund(split_part(q.subject,':',1)::uuid,q.command->>'payment',actor,approver,q.reason);
  elsif q.operation='chargeback_allocation' then
    perform public.money_resolve_chargeback_loss(q.subject,(q.command->>'service')::bigint,(q.command->>'tax')::bigint,
      (q.command->>'tip')::bigint,actor,approver,q.reason);
  elsif q.operation='ach_preparation' then
    perform public.money_prepare_ach(q.subject::date,payouts,actor,approver,q.command->>'bank_ref',q.command->>'reason');
  elsif q.operation='ach_retry' then
    perform public.money_retry_ach(i.id,actor,approver);
  elsif q.operation='ach_withdrawal' then
    perform public.money_withdraw_ach(q.subject::uuid,q.command->>'status',actor,approver,q.reason,q.evidence);
  elsif q.operation='ach_late_settlement' then
    perform public.money_record_ach_late_settlement(q.subject::uuid,q.command->>'bank_ref',actor,approver,q.reason,q.evidence);
  elsif q.operation='refund_late_failure' then
    perform public.money_record_refund_late_failure(q.subject::uuid,q.command->>'reference',q.command->>'key',actor,approver,q.reason,q.evidence);
  elsif q.operation='refund_late_resend' then
    perform public.money_resend_late_refund(q.subject::uuid,q.command->>'reference',q.command->>'key',actor,approver,q.reason);
  elsif q.operation='refund_late_release' then
    perform public.money_release_late_refund(q.subject::uuid,q.command->>'reference',q.command->>'key',actor,approver,q.reason,q.evidence);
  elsif q.operation='repayment_reversal' then
    perform public.money_record_repayment_reversal(q.obligation_id,(q.command->>'amount')::bigint,(q.command->>'returnable')::bigint,
      q.command->>'key',actor,approver,q.reason,q.evidence);
  elsif q.operation='refund_release' then
    perform public.money_release_refund(q.subject::uuid,q.command->>'reference',actor,approver,q.reason,q.evidence);
  elsif q.operation='payout_recovery' then
    perform public.money_record_payout_recovery(q.obligation_id,q.command->>'kind',(q.command->>'amount')::bigint,
      (q.command->>'owed')::bigint,q.command->>'key',actor,approver,q.reason,q.evidence);
  elsif q.operation='bank_statement_close' then
    perform public.money_close_bank_statement(q.subject::uuid,(q.command->>'lines')::integer,(q.command->>'debits')::bigint,
      (q.command->>'credits')::bigint,actor,approver,q.reason);
  else
    raise exception 'Unsupported finance review' using errcode='22023';
  end if;
  insert into public.money_review_executions(request_id,actor,approver) values(q.id,actor,approver);
  return jsonb_build_object('request_id',q.id,'operation',q.operation,'replay',false);
end $function$;

CREATE OR REPLACE FUNCTION public.money_finance_operations()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid:=auth.uid();
begin
  perform public.money_require_finance(me);
  return jsonb_build_object(
    'evaluated_at',now(),
    'requests',coalesce((select jsonb_agg(t.item order by t.created_at desc,t.id) from (
      select q.id,q.created_at,jsonb_build_object(
        'request_id',q.id,'operation',q.operation,'subject',q.subject,'obligation_id',q.obligation_id,
        'invoice_number',(select s.invoice_number from public.money_obligations o join public.money_snapshots s on s.id=o.current_snapshot_id where o.id=q.obligation_id),
        'reason',q.reason,'evidence',q.evidence,
        'details',case when q.operation='snapshot' then private.money_price_request_details(q)
          when q.operation in ('refund_authorization','cancellation_refund') then jsonb_build_object(
            'payment_id',q.command->>'payment','service',(q.command->>'service')::bigint,'tax',(q.command->>'tax')::bigint,'tip',(q.command->>'tip')::bigint)
          when q.operation='chargeback_allocation' then jsonb_build_object(
            'dispute_id',q.subject,'service',(q.command->>'service')::bigint,'tax',(q.command->>'tax')::bigint,'tip',(q.command->>'tip')::bigint)
          when q.operation in ('ach_preparation','ach_retry','ach_withdrawal') then private.money_ach_request_details(q,l.live)
          when q.operation in ('ach_late_settlement','payout_recovery') then private.money_recovery_request_details(q)
          when q.operation='bank_statement_close' then private.money_bank_close_request_details(q)
          when q.operation='refund_release' then private.money_refund_release_request_details(q)
          when q.operation in ('refund_late_failure','refund_late_resend','refund_late_release') then private.money_refund_late_request_details(q)
          when q.operation='repayment_reversal' then private.money_repayment_reversal_request_details(q) end,
        'requested_by_me',q.requested_by=me,
        'approved_by_me',exists(select 1 from public.money_review_request_approvals a where a.request_id=q.id and a.approved_by=me),
        'recorded_by_me',q.operation='reconciliation_resolution' and exists(select 1 from public.money_readback_entries e where e.observation_id::text=q.subject and e.actor=me),
        'state',case when x.request_id is not null then 'executed'
          when not l.live then 'expired'
          when b.blocker is not null then 'stale'
          when private.money_review_approver(q.id) is not null then 'approved' else 'awaiting_approval' end,
        'blocker',b.blocker,
        'created_at',q.created_at,'expires_at',private.money_review_expires_at(q.created_at),'executed_at',x.created_at) item
      from public.money_review_requests q left join public.money_review_executions x on x.request_id=q.id
      cross join lateral (select x.request_id is null and now()<private.money_review_expires_at(q.created_at) live) l
      cross join lateral (select case when l.live then private.money_request_blocker(q.operation,q.subject,q.command,q.terms) end blocker) b
      where coalesce(x.created_at,q.created_at)>now()-interval '30 days'
      order by q.created_at desc limit 200) t),'[]'::jsonb),
    'holds',coalesce((select jsonb_agg(jsonb_build_object(
        'hold_id',h.id,'obligation_id',h.obligation_id,
        'invoice_number',(select s.invoice_number from public.money_obligations o join public.money_snapshots s on s.id=o.current_snapshot_id where o.id=h.obligation_id),
        'reason',h.reason,'evidence',h.evidence,'placed_by_me',h.actor=me,'created_at',h.created_at) order by h.created_at,h.id)
      from public.money_holds h where not exists(select 1 from public.money_hold_resolutions r where r.hold_id=h.id)),'[]'::jsonb),
    'readbacks',coalesce((select jsonb_agg(jsonb_build_object(
        'obligation_id',o.id,'invoice_number',s.invoice_number,'reconciliation_open',o.reconciliation_open,
        'net_collected',o.captured-o.refunded_service-o.refunded_tax-o.refunded_tip+private.money_customer_refund_owed(o.id),
        'observation_id',r.id,'observed',r.observed,'expected',r.expected,'currency',r.currency,'evidence',r.evidence,
        'attributed',e.actor is not null,'recorded_by_me',e.actor=me,'recorded_at',r.created_at,
        'resolution_blocker',case when r.id is null then 'not_found' else private.money_review_blocker('reconciliation_resolution',r.id::text) end)
        order by o.created_at,o.id)
      from public.money_obligations o
      left join public.money_snapshots s on s.id=o.current_snapshot_id
      left join lateral (select * from public.money_reconciliation x where x.obligation_id=o.id order by x.observation_sequence desc limit 1) r on true
      left join public.money_readback_entries e on e.observation_id=r.id
      where o.reconciliation_open or (r.id is not null and (r.observed<>r.expected or r.currency<>'usd'))),'[]'::jsonb),
    'events',coalesce((select jsonb_agg(jsonb_build_object(
        'event_id',e.event_id,'event_type',e.event_type,'status',e.status,'attempts',e.attempt_count,
        'holds_all_payouts',e.event_type='reconciliation_required',
        'exclusion_blocker',private.money_review_blocker('event_exclusion',e.event_id),'received_at',e.received_at)
        order by e.received_at,e.event_id)
      from public.money_webhook_events e where e.status<>'processed'
        and not exists(select 1 from public.money_event_exclusions x where x.event_id=e.event_id)),'[]'::jsonb),
    'refunds',coalesce((select jsonb_agg(jsonb_build_object(
        'authorization_id',a.id,'obligation_id',a.obligation_id,
        'invoice_number',(select s.invoice_number from public.money_obligations o join public.money_snapshots s on s.id=o.current_snapshot_id where o.id=a.obligation_id),
        'payment_id',a.payment_id,'amount',a.service+a.tax+a.tip,
        'attempt_status',coalesce(t.status,'not_started'),'provider_reference',t.provider_reference,
        'can_send',me in (a.created_by,a.approved_by),
        'generation',1+(select count(*) from public.money_refund_reissues z where z.authorization_id=a.id),
        'reissue_blocker',case when t.authorization_id is not null and t.status='reconcile' then private.money_reissue_blocker(a.id) end,
        'resend_blocker',case when t.status='failed' then private.money_failed_refund_blocker(a.id) end,
        'release_blocker',case when t.status='failed' then private.money_refund_release_blocker(a.id,t.provider_reference) end,
        'open_release_request_id',(select q.id from public.money_review_requests q where q.operation='refund_release' and q.subject=a.id::text
          and now()<private.money_review_expires_at(q.created_at) and not exists(select 1 from public.money_review_executions x where x.request_id=q.id)
          order by q.created_at desc limit 1),
        'last_readback',(select jsonb_build_object('found',b.found,'provider_status',b.provider_status,'by_me',b.actor=me,'created_at',b.created_at)
          from public.money_refund_readbacks b where b.authorization_id=a.id order by b.readback_sequence desc limit 1),
        'created_at',a.created_at) order by a.created_at,a.id)
      from public.money_refund_authorizations a left join public.money_refund_attempts t on t.authorization_id=a.id
      where not exists(select 1 from public.money_refunds f where f.authorization_id=a.id) and not exists(select 1 from public.money_refund_releases z where z.authorization_id=a.id)),'[]'::jsonb),
    'refund_releases',private.money_refund_release_operations(me),
    'late_refunds',private.money_late_refund_operations(me),
    'cancellations',coalesce((select jsonb_agg(c.item order by c.created_at desc,c.operation_id,c.payment_id) from (
      select j.created_at,j.id operation_id,p.payment_id,jsonb_build_object(
        'operation_id',j.id,'kind',j.kind,'payment_id',p.payment_id,'obligation_id',o.id,'invoice_number',s.invoice_number,
        'refund_percent',(p.preview->>'refund_percent')::integer,
        'service',(p.preview->>'service')::bigint,'tax',(p.preview->>'tax')::bigint,'tip',(p.preview->>'tip')::bigint,
        'blocker',private.money_refund_blocker(o.id,p.payment_id,(p.preview->>'service')::bigint,(p.preview->>'tax')::bigint,(p.preview->>'tip')::bigint),
        'open_request_id',(select q.id from public.money_review_requests q where q.operation='cancellation_refund' and q.subject=j.id||':'||p.payment_id
          and now()<private.money_review_expires_at(q.created_at) and not exists(select 1 from public.money_review_executions x where x.request_id=q.id)
          order by q.created_at desc limit 1),
        'cancelled_at',j.created_at) item
      from public.job_operations j
      join public.money_obligations o on o.service_request_id=j.job_id
      left join public.money_snapshots s on s.id=o.current_snapshot_id
      cross join lateral (select a.stripe_payment_id payment_id,private.money_cancellation_preview(j.id,a.stripe_payment_id) preview
        from public.money_checkout_attempts a where a.obligation_id=o.id and a.status='captured' and a.stripe_payment_id is not null) p
      where j.kind in ('customer_cancel','provider_cancel','no_show')
        and not exists(select 1 from public.money_operation_refund_sources x where x.operation_id=j.id and x.payment_id=p.payment_id)
        and p.preview is not null and (p.preview->>'service')::bigint+(p.preview->>'tax')::bigint+(p.preview->>'tip')::bigint>0
      order by j.created_at desc limit 200) c),'[]'::jsonb),
    'chargebacks',coalesce((select jsonb_agg(jsonb_build_object(
        'dispute_id',d.provider_id,'obligation_id',d.obligation_id,'payment_id',d.payment_id,'amount',d.amount,
        'invoice_number',(select s.invoice_number from public.money_obligations o join public.money_snapshots s on s.id=o.current_snapshot_id where o.id=d.obligation_id),
        'retained',(select jsonb_build_object('service',p.service,'tax',p.tax,'tip',p.tip) from public.money_retained_parts(d.obligation_id) p),
        'blocker',private.money_chargeback_state_blocker(d.provider_id),
        'open_request_id',(select q.id from public.money_review_requests q where q.operation='chargeback_allocation' and q.subject=d.provider_id
          and now()<private.money_review_expires_at(q.created_at) and not exists(select 1 from public.money_review_executions x where x.request_id=q.id)
          order by q.created_at desc limit 1),
        'created_at',d.created_at) order by d.created_at,d.provider_id)
      from public.money_disputes d where d.status='lost'
        and not exists(select 1 from public.money_chargeback_resolutions r where r.dispute_id=d.provider_id)),'[]'::jsonb),
    'ach',private.money_ach_operations(me),
    'recoveries',private.money_recovery_operations(me),
    'repayment_returns',private.money_repayment_return_operations(me),
    'statements',private.money_bank_statement_operations(me));
end $function$;
