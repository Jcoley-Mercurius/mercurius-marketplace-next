-- Phase 9 (TRACE-196, DEC-2026-105, #332): the sourcing queue also lists a request awaiting its first offer.
-- Rules: governance/PHASE-7-SOURCING-QUEUE-PLAN-7-5G-2.md X-2 and section 14. Record, captured original
-- and restore: governance/PHASE-9-SOURCING-FIRST-OFFER.md.
--
-- Replaces only public.admin_sourcing_queue(), last defined in 20261206001000. Two changes:
--   * entry: also 'pending' + 'awaiting_match' with no assigned provider, not a plan visit, an offer count of
--     zero, no job_match_attempts row of any outcome and no recorded rematch failure. awaiting_match alone is
--     no evidence about whether matching ran. Provider eligibility is not checked (owner, 2026-12-21);
--   * kind: such a request is 'awaiting_first_offer'.
-- Item fields, related event, flags, order, STABLE, security definer, search_path, owner and grants are
-- unchanged (CREATE OR REPLACE keeps the owner and grants). No table, column, index, policy, trigger or
-- other function changes, and nothing is written. The overview count follows, because
-- admin_operations_summary() counts this reader's items.
--
-- Release: only after the client that knows this kind is live (#331, verified 2026-12-22 UTC); an older
-- client refuses the whole answer. Rollback: the forward restore in the record, applied BEFORE any client
-- rollback past #331.

create or replace function public.admin_sourcing_queue() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return jsonb_build_object('checked_at', now(), 'items', coalesce((
    select jsonb_agg(jsonb_build_object(
        'request_id', x.id, 'kind', x.kind, 'related_event_at', x.related_event_at, 'related_event', x.related_event,
        'plan_visit', x.plan_visit, 'offer_terms_block', x.offer_terms_block)
      order by x.related_event_at, x.id)
    from (
      select r.id,
        case r.matching_status when 'exhausted' then 'exhausted' when 'awaiting_consent' then 'awaiting_consent'
          when 'awaiting_match' then 'awaiting_first_offer' else 'legacy_sourcing' end as kind,
        case when op.at is null and closed.at is null then r.created_at else greatest(op.at, closed.at) end as related_event_at,
        case when op.at is null and closed.at is null then 'request_created'
          when op.at is not null and (closed.at is null or op.at >= closed.at) then 'provider_operation'
          else 'offer_closed' end as related_event,
        r.recurrence_parent_id is not null as plan_visit,
        r.matching_status = 'exhausted' and exists(
          select 1 from (select b.created_at from private.offer_terms_blocks b where b.request_id = r.id
              order by b.created_at desc, b.id desc limit 1) latest
            where not exists(select 1 from private.offer_terms_retries t
              where t.request_id = r.id and t.created_at > latest.created_at)) as offer_terms_block
      from public.service_requests r
      left join lateral (select max(o.created_at) as at from public.job_operations o
        where o.job_id = r.id and o.kind in ('provider_cancel', 'no_show')) op on true
      left join lateral (select max(greatest(a.declined_at, a.withdrawn_at, a.responded_at)) as at
        from public.job_match_attempts a
        where a.service_request_id = r.id and a.outcome in ('declined', 'expired', 'withdrawn')) closed on true
      where r.status = 'pending' and (r.matching_status in ('exhausted', 'awaiting_consent', 'sourcing')
        -- X-2 (DEC-2026-105): never offered, by stored evidence.
        or (r.matching_status = 'awaiting_match' and r.contractor_id is null and r.recurrence_parent_id is null
          and coalesce(r.match_attempt_count, 0) = 0
          and not exists(select 1 from public.job_match_attempts m where m.service_request_id = r.id)
          and not exists(select 1 from private.offer_terms_rematch_failures f where f.request_id = r.id)))
    ) x
  ), '[]'::jsonb));
end $$;
