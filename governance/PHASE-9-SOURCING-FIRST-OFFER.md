# Phase 9 — requests awaiting a first offer in the Sourcing queue (TRACE-196)

**Status:** slice 2 (reader, [#332](https://github.com/Jcoley-Mercurius/mercurius-marketplace-next/issues/332)) **built for Codex review; not merged and not on hosted.** Slice 1 (client, [#331](https://github.com/Jcoley-Mercurius/mercurius-marketplace-next/issues/331)) is live (§1).
**Date:** 2026-12-21 (America/New_York).
**Authority:** DEC-2026-105; MPS §9; [7.5G-2 plan](PHASE-7-SOURCING-QUEUE-PLAN-7-5G-2.md) X-2 and §14 (entry rules, item, overlap).
**Base:** `main` `9a75b6b`. Branch `claude/phase9-first-offer-reader`. Independent of Phase 8 closeout.

## 1. Release condition: the compatible client is live

Met 2026-12-22 UTC and recorded on #331. `www.mercuriusmarketplace.com` serves `dpl_85o98DdNJCuDDDtdZkGHyntDh2G5` (`9a75b6b`, the merge of #333). The owner signed in and confirmed that Sourcing loads normally; the live JavaScript contains `awaiting_first_offer` and `Awaiting first offer`. An older client refuses the whole answer when it meets the new kind.

## 2. What changes

`20270108001000_sourcing_first_offer.sql` replaces only `public.admin_sourcing_queue()`:

- **Entry:** also a request that meets X-2, one stored condition each: `pending`; `awaiting_match`; no assigned provider; not a plan visit; an offer count of zero; no `job_match_attempts` row of any outcome; no recorded rematch failure. Provider eligibility is not checked.
- **Kind:** `awaiting_first_offer` for those requests.

Item fields, related event, flags, order, grants and attributes are unchanged. The overview count follows because the summary counts this reader's items. The matcher, commands, tables and policies are not touched.

If a request that meets X-2 has a recorded provider cancel or no-show (possible only for a provider assigned without an offer), the related event names that operation, as for every other kind. Otherwise it is `request_created`.

## 3. The reader being replaced

Captured locally on `main` `9a75b6b` before the change. Its fingerprint equals the hosted readback of 2026-11-28 ([7.5G-2 record](PHASE-7-SOURCING-QUEUE-7-5G-2.md) §3 and §6.1).

| | Captured original | After `20270108001000` |
|---|---|---|
| `md5(pg_get_functiondef(…))` | `195b245cf986728412b5df5b0cf2e091` | `b4851f20f6678884e471c748f03fac9f` |
| Grants (`proacl`) | `{postgres=X/postgres,authenticated=X/postgres}` | same |
| Owner; volatility; security; search path | `postgres`; `STABLE`; definer; `""` | same |

## 4. Recovery

**Order matters: restore the reader before rolling the client back past #331.** An older client shows "The sourcing queue's answer couldn't be read." while the reader returns the new kind.

The restore is a new forward migration containing exactly the text below. It is kept here, **not** in `supabase/migrations`, where a merge would apply it. No data is written, so nothing needs repair.

```sql
-- Forward restore of public.admin_sourcing_queue() as defined by 20261206001000 (before #332).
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
          else 'legacy_sourcing' end as kind,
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
      where r.status = 'pending' and r.matching_status in ('exhausted', 'awaiting_consent', 'sourcing')
    ) x
  ), '[]'::jsonb));
end $$;
alter function public.admin_sourcing_queue() owner to postgres;
revoke all on function public.admin_sourcing_queue() from public, anon, authenticated, service_role;
grant execute on function public.admin_sourcing_queue() to authenticated;
```

**Rehearsed locally, 2026-12-21:** change applied, then this text. The restored definition is byte-identical to the captured original, with the same grants, owner, volatility, security mode and search path. SQL 134 as it stood on `main` (exactly three kinds) passed 104/104 on the restored reader. The change was then re-applied with the same fingerprint as before.

## 5. Evidence (local, synthetic data)

- **SQL 167** (new) 51/51. Requests are saved through `submit_service_requests` and moved by the real matching, offer, decline, expiry, release, cancel and deposit-review commands.
- **SQL 134** 104/104, changed on purpose: r17 (never offered) is now listed; four kinds; counts 18 and 19.
- **SQL 108** changed on purpose: its overview parity check now covers Sourcing (below).
- **Each entry condition removed in turn** fails a named test in SQL 167:

| Condition removed | Fails |
|---|---|
| `pending` | M3, N1 |
| `awaiting_match` only | N2 |
| No assigned provider | N3 |
| Not a plan visit | N4 |
| Offer count of zero | N5 |
| No offer row | N6 (six outcomes) |
| No rematch failure | N7 (`n_failure`) |

- **Unchanged:** `admin_operations_summary()` `5d98e8493d8ccbf6bbd561f3db003710`, as recorded for 7.5G-2. The other 935 functions in `public` and `private` (matcher and 209 money functions included), relation grants, policies and triggers have the same fingerprints with the change applied and with the original restored.
- **Full SQL suite:** 157 of 158 files passed on the first run (11,259 tests). The one failure, SQL 108's "every summarized count equals its queue", compared the Sourcing count with zero because the test did not map that queue; it now reads the queue, and passes 154/154 alone. The same test passes unmodified on the original reader.
- **Clean replay:** the PR's CI run 50963826859 on `0068270` replayed every migration from empty and passed the full suite: 158 files, 11,259 tests.

## 6. Release steps (each needs the owner's authorization at the time)

1. Codex review.
2. **Migration order.** Open PR #336 holds `20270107001000`. If this one reaches hosted first, that one becomes older than the last applied migration, and a plain `supabase db push` refuses it. Release this after #336, or renumber. (#334, `20270106001000`, is already on `main`.)
3. Read-only hosted preflight: `20270108001000` is not applied; the reader's fingerprint is `195b245c…`; `supabase db push --linked --dry-run` lists only this migration.
4. Push the migration, then merge (DEC-2026-037). A merge also applies pending migrations, because the Supabase integration deploys `main`; do not merge as a way to test.
5. Read back: fingerprint `b4851f20…` and grants; `/admin/sourcing` loads; its count equals the overview's Sourcing count. Record counts only.

Expect the first count to rise by every never-offered request already waiting. That is the purpose, not a fault.

## 7. Findings outside this slice (nothing changed)

- **F-1: an offer can hide an unrecorded deposit review.** `create_job_offer_internal` sets `pricing_mode` to `custom_quote` on every quote offer. A `deposit_quote` request whose offering has no deposit amount above zero then stops counting as a deposit job, so its `deposit_review` item leaves the quote queue without being reviewed. With an amount above zero the item stays (SQL 167 D3). "Making the offer clears only the Sourcing entry" therefore holds only in the second case.
  - *Resolved by #384 (migration `20270110001000`):* the deposit check now also reads the offering the homeowner chose and a `deposit_quote` offering of any amount, so the item stays queued after the offer and after acceptance until a reviewed decision is recorded (SQL 169 D1–D5).
- **F-2: "Release match" on `/admin/requests` looks unusable.** The page calls `release_job_match` as the signed-in operator, but only `service_role` may execute it (`20260731005523`). Seen on the local database; not checked on hosted.
  - *Resolved by #384:* the button is removed. **Offer next** (after the deadline) and **Force offer** (before it, with a recorded reason) already recover the request and record it (SQL 169, browser test in `portals.spec.ts`). `release_job_match` stays service-only.
