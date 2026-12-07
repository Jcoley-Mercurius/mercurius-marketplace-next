-- Phase 7 M2 (TRACE-162, closeout checklist item 5): matching measurement.
-- Authority: DEC-2026-078 (K-3 option (a): homeowner notice when consent or a new search is needed),
-- DEC-2026-079 (K-5: eligible-provider counts and a code-defined matching version), DEC-2026-080
-- (K-6: built now), DEC-2026-081 (K-7: no "sourced" outcome; nothing sent to PostHog); Codex ruling
-- S-1 (one private append-only record). Plan: governance/PHASE-7-MATCHING-MEASUREMENT-M2-PLAN.md.
--
-- Additive. Restates one function, private.offer_next_for_request_internal (outside the money
-- fingerprint), from its live definition (20261117001000). Its early returns, state updates,
-- needs_admin_review, the offer_terms_blocks insert and the call to create_job_offer_internal are
-- unchanged. The candidate rows are read once and both the selection (same filter, same order) and
-- the counts come from that one read. No eligibility, ranking, exclusion, gate, consent, quote or
-- money rule changes. create_job_offer_internal, find_eligible_packages_core and one_time_offer_basis
-- (money fingerprint) are called, never restated.

-- 1. Versions -------------------------------------------------------------------------------------
-- matching_version changes whenever eligibility, exclusion, gating, consent or ranking rules change.
-- ranking_version is the label create_job_offer_internal writes on match_offered (SQL 142 keeps the
-- two equal; changing it is a money-fingerprint change).
create function private.matching_version() returns text
language sql immutable set search_path = '' as $$ select 'matching-v1'::text $$;
create function private.ranking_version() returns text
language sql immutable set search_path = '' as $$ select 'balanced-v2'::text $$;

-- 2. The run record (S-1) ---------------------------------------------------------------------------
-- One row per matching run that changes state: an offer made, a move into consent needed, or a move
-- into exhausted. Counts are of distinct providers at that run; no provider list is kept. Append-only
-- by privilege: no API role holds any privilege and record_matching_run only inserts. Rows go with
-- their request (cascade), as job_match_attempts do.
create table private.matching_runs (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests(id) on delete cascade,
  -- clock_timestamp, not now(): one transaction can run the matcher several times (a lifecycle
  -- batch, a decline that re-offers), and the records must keep the order they were made in.
  created_at timestamptz not null default clock_timestamp(),
  actor_id uuid,
  previous_matching_status text,
  outcome text not null check (outcome in ('offered', 'consent_needed', 'exhausted')),
  exhaustion_kind text check (exhaustion_kind in
    ('replacement_window_closed', 'gate_blocked', 'offers_exhausted', 'no_eligible_providers', 'not_offerable')),
  offer_id uuid unique references public.job_match_attempts(id) on delete cascade,
  plan_visit boolean not null,
  matching_version text not null,
  ranking_version text not null,
  eligible_providers integer check (eligible_providers >= 0),
  previously_offered integer check (previously_offered >= 0),
  gate_blocked integer check (gate_blocked >= 0),
  other_blocked integer check (other_blocked >= 0),
  offerable_providers integer check (offerable_providers >= 0),
  constraint matching_runs_kind check ((outcome = 'exhausted') = (exhaustion_kind is not null)),
  constraint matching_runs_offer check ((outcome = 'offered') = (offer_id is not null)),
  -- Counts are all present, except for a closed replacement window, where none are taken.
  constraint matching_runs_counts_present check (
    case when exhaustion_kind is not distinct from 'replacement_window_closed'
      then num_nonnulls(eligible_providers, previously_offered, gate_blocked, other_blocked, offerable_providers) = 0
      else num_nulls(eligible_providers, previously_offered, gate_blocked, other_blocked, offerable_providers) = 0 end),
  constraint matching_runs_identity check (eligible_providers is null
    or eligible_providers = previously_offered + gate_blocked + other_blocked + offerable_providers),
  -- The outcome and kind agree with the counts.
  constraint matching_runs_outcome_counts check (case
    when outcome in ('offered', 'consent_needed') then offerable_providers > 0
    when exhaustion_kind = 'gate_blocked' then offerable_providers = 0 and gate_blocked > 0
    when exhaustion_kind = 'offers_exhausted' then offerable_providers = 0 and gate_blocked = 0 and previously_offered > 0
    when exhaustion_kind = 'no_eligible_providers' then eligible_providers = 0
    when exhaustion_kind = 'not_offerable' then eligible_providers > 0 and eligible_providers = other_blocked
    else true end)
);
create index matching_runs_request on private.matching_runs(request_id, created_at);
alter table private.matching_runs enable row level security;
revoke all on private.matching_runs from public, anon, authenticated, service_role;

-- 3. Recording a run, and the homeowner notice (DEC-2026-078) -----------------------------------------
-- Called by the matcher under the request lock, in its transaction. An 'offered' run is always
-- recorded. A 'consent_needed' or 'exhausted' run is recorded, and notified, only when it changes the
-- request's state: a re-run that leaves awaiting_consent or exhausted as it was writes nothing.
-- The notice goes to the request's homeowner only, never for a plan visit, with standard wording: no
-- provider name, count, reason or time. The homeowner page shows its own fixed copy for these titles
-- (homeownerNotificationPresentation.ts) and opens /dashboard?job=<id>.
create function private.record_matching_run(p_request public.service_requests, p_outcome text, p_kind text,
  p_offer_id uuid, p_counts integer[])
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  target text := case p_outcome when 'consent_needed' then 'awaiting_consent' when 'exhausted' then 'exhausted' end;
  plan_visit boolean := p_request.recurrence_parent_id is not null;
  run_id uuid;
begin
  if p_request.id is null then return null; end if;
  if p_outcome <> 'offered' and p_request.matching_status is not distinct from target then return null; end if;

  insert into private.matching_runs(request_id, actor_id, previous_matching_status, outcome, exhaustion_kind, offer_id,
    plan_visit, matching_version, ranking_version,
    eligible_providers, previously_offered, gate_blocked, other_blocked, offerable_providers)
  values (p_request.id, auth.uid(), p_request.matching_status, p_outcome, p_kind, p_offer_id,
    plan_visit, private.matching_version(), private.ranking_version(),
    p_counts[1], p_counts[2], p_counts[3], p_counts[4], p_counts[5])
  returning id into run_id;

  if p_outcome in ('consent_needed', 'exhausted') and not plan_visit and p_request.customer_id is not null then
    insert into public.notifications(user_id, type, severity, title, body, link, related_request_id, related_contractor_id)
    values (p_request.customer_id, 'job_status',
      case p_outcome when 'consent_needed' then 'warning' else 'info' end,
      case p_outcome when 'consent_needed' then 'Provider choice needed' else 'Not available yet in your area' end,
      case p_outcome
        when 'consent_needed' then 'Your preferred provider can''t take this request. Open it on your dashboard to allow another eligible provider or cancel it.'
        else 'No eligible provider accepted this request. Open it on your dashboard for its status.' end,
      '/dashboard', p_request.id, null);
  end if;
  return run_id;
end $$;
revoke all on function private.matching_version(), private.ranking_version(),
  private.record_matching_run(public.service_requests, text, text, uuid, integer[])
  from public, anon, authenticated, service_role;

-- 4. The matcher -------------------------------------------------------------------------------------
-- Restated from 20261117001000. Changes marked M2; the rest is unchanged.
CREATE OR REPLACE FUNCTION private.offer_next_for_request_internal(_request_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, pg_temp
AS $$
DECLARE
  pending_offer uuid;
  candidate record;
  r public.service_requests;
  active boolean;
  pool jsonb;          -- M2: the candidate rows, read once
  counts integer[];    -- M2: eligible, previously offered, gate-blocked, other-blocked, offerable
  kind text;           -- M2
  offer uuid;          -- M2
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(_request_id::text, 0));

  SELECT * INTO r FROM public.service_requests request WHERE request.id = _request_id;
  IF r.status NOT IN ('pending', 'matched') OR r.matching_status IN ('matched', 'awaiting_homeowner', 'awaiting_terms') THEN
    RETURN NULL;
  END IF;

  UPDATE public.job_match_attempts
  SET outcome = 'expired', responded_at = now(), updated_at = now(),
      reason = COALESCE(reason, 'Response window expired')
  WHERE service_request_id = _request_id
    AND outcome = 'pending'
    AND expires_at <= now();

  SELECT id INTO pending_offer
  FROM public.job_match_attempts
  WHERE service_request_id = _request_id AND outcome = 'pending'
  LIMIT 1;
  IF pending_offer IS NOT NULL THEN RETURN pending_offer; END IF;

  -- TRACE-132 (E5): the automatic search ends 24 hours before the appointment the provider left.
  IF private.replacement_search_closed(r) THEN
    UPDATE public.service_requests
    SET contractor_id = NULL, assigned_at = NULL, match_expires_at = NULL, status = 'pending',
        matching_status = 'exhausted', needs_admin_review = true, updated_at = now()
    WHERE id = _request_id;
    -- M2: no candidates are evaluated here, so no counts.
    PERFORM private.record_matching_run(r, 'exhausted', 'replacement_window_closed', NULL, NULL);
    RETURN NULL;
  END IF;

  -- O-10: the gate is read once, share-locked, for the whole selection; candidates that can't be
  -- offered (other terms while the gate is off, unpriceable scope, a declined content, a promotion)
  -- are skipped and the next one is tried.
  active := private.offer_terms_active(true);

  -- M2: the candidate rows are read once (one statement), with the plan-visit restriction (TRACE-132
  -- E7: a plan visit stays with the plan's provider), whether the provider already had an offer on
  -- this request, and the offer basis for the others. The selection and the counts both use this set.
  SELECT coalesce(jsonb_agg(jsonb_build_object(
      'contractor_id', eligible.contractor_id, 'package_id', eligible.package_id,
      'package_tier_id', eligible.package_tier_id, 'preferred', eligible.preferred,
      'rank_order', eligible.rank_order, 'attempted', previous.attempted,
      'basis', CASE WHEN previous.attempted THEN NULL ELSE private.one_time_offer_basis(r, eligible.contractor_id,
        eligible.package_id, eligible.package_tier_id, eligible.path, eligible.promotion_id, active) END)), '[]'::jsonb)
  INTO pool
  FROM private.find_eligible_packages_core(_request_id) eligible
  CROSS JOIN LATERAL (SELECT EXISTS (
    SELECT 1 FROM public.job_match_attempts attempt
    WHERE attempt.service_request_id = _request_id
      AND attempt.contractor_id = eligible.contractor_id
      AND attempt.outcome IN ('accepted', 'declined', 'expired', 'withdrawn')) AS attempted) previous
  WHERE r.recurrence_parent_id IS NULL OR eligible.contractor_id = r.preferred_contractor_id;

  SELECT (c->>'contractor_id')::uuid AS contractor_id, (c->>'package_id')::uuid AS package_id,
    (c->>'package_tier_id')::uuid AS package_tier_id
  INTO candidate
  FROM jsonb_array_elements(pool) c
  WHERE NOT (c->>'attempted')::boolean
    AND c->'basis'->>'basis' <> 'blocked'
  ORDER BY (c->>'preferred')::boolean DESC, (c->>'rank_order')::integer
  LIMIT 1;

  -- M2: counts of distinct providers (DEC-2026-079).
  SELECT ARRAY[count(*), count(*) FILTER (WHERE p.attempted),
      count(*) FILTER (WHERE NOT p.attempted AND NOT p.offerable AND p.inactive),
      count(*) FILTER (WHERE NOT p.attempted AND NOT p.offerable AND NOT p.inactive),
      count(*) FILTER (WHERE NOT p.attempted AND p.offerable)]::integer[]
  INTO counts
  FROM (
    SELECT c->>'contractor_id' AS contractor_id, bool_or((c->>'attempted')::boolean) AS attempted,
      coalesce(bool_or(c->'basis'->>'basis' <> 'blocked'), false) AS offerable,
      coalesce(bool_or(c->'basis'->>'basis' = 'blocked' AND c->'basis'->>'reason' = 'inactive'), false) AS inactive
    FROM jsonb_array_elements(pool) c
    GROUP BY c->>'contractor_id'
  ) p;

  IF candidate.contractor_id IS NOT NULL AND NOT private.fallback_permitted(_request_id,candidate.contractor_id) THEN
    UPDATE public.service_requests
    SET contractor_id = NULL,
        assigned_at = NULL,
        match_expires_at = NULL,
        status = 'pending',
        matching_status = 'awaiting_consent',
        needs_admin_review = true,
        updated_at = now()
    WHERE id = _request_id;
    PERFORM private.record_matching_run(r, 'consent_needed', NULL, NULL, counts); -- M2
    RETURN NULL;
  END IF;

  IF candidate.contractor_id IS NULL THEN
    -- O-10 recovery: a one-time request left without an offer while the gate is off is recorded, so
    -- operations can retry it after activation. A request priced with add-ons doesn't even list
    -- other-terms candidates while the gate is off, so every such exhaustion is recorded; the
    -- candidates skipped only because of the gate are listed when known.
    IF NOT active AND r.id IS NOT NULL AND r.recurrence_parent_id IS NULL AND coalesce(r.frequency, 'one-time') = 'one-time' THEN
      INSERT INTO private.offer_terms_blocks(request_id, candidates)
      SELECT _request_id, coalesce(jsonb_agg(jsonb_build_object('contractor_id', e.contractor_id, 'package_id', e.package_id,
          'package_tier_id', e.package_tier_id) ORDER BY e.rank_order), '[]'::jsonb)
      FROM private.find_eligible_packages_core(_request_id) e
      WHERE NOT EXISTS (SELECT 1 FROM public.job_match_attempts previous
          WHERE previous.service_request_id = _request_id AND previous.contractor_id = e.contractor_id
            AND previous.outcome IN ('accepted', 'declined', 'expired', 'withdrawn'))
        AND private.one_time_offer_basis(r, e.contractor_id, e.package_id, e.package_tier_id, e.path, e.promotion_id, false)->>'reason' = 'inactive';
    END IF;
    UPDATE public.service_requests
    SET contractor_id = NULL,
        assigned_at = NULL,
        match_expires_at = NULL,
        status = 'pending',
        matching_status = 'exhausted',
        needs_admin_review = true,
        updated_at = now()
    WHERE id = _request_id;
    -- M2: the exhaustion kind, in this order (plan §3.3).
    kind := CASE WHEN counts[3] > 0 THEN 'gate_blocked'
      WHEN counts[2] > 0 THEN 'offers_exhausted'
      WHEN counts[1] = 0 THEN 'no_eligible_providers'
      ELSE 'not_offerable' END;
    PERFORM private.record_matching_run(r, 'exhausted', kind, NULL, counts);
    RETURN NULL;
  END IF;

  -- M2: the offer is recorded after it is created; if creating it fails, nothing is recorded.
  offer := private.create_job_offer_internal(
    _request_id, candidate.contractor_id, candidate.package_id,
    candidate.package_tier_id, false
  );
  PERFORM private.record_matching_run(r, 'offered', NULL, offer, counts);
  RETURN offer;
END;
$$;
