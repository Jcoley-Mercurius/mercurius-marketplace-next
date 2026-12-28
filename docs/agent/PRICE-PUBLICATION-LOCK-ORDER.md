# Booking price publication: lock order and pin revisit (#376)

Migration `20270111001000_price_publication.sql` lets two finance operators publish a one-time booking's
payable price through the existing review gateway. SQL 144 T-B8 says that when a traced money writer
changes, the lock trace must be revisited. This is that revisit: implementation evidence for the Codex
money review, not an acceptance.

The established order is L1 request advisory lock → L2 dispute row → L3 request row → L4 obligation
(`PLAN-CHECKOUT-LOCK-ORDER.md` §1).

| Command | Locks, in order |
|---|---|
| `money_operator_request_price` | L1 → L3 → the priced rows (`private.money_source`, shared) → review key lock. Never L4: the obligation is only read |
| `money_operator_execute_review`, `snapshot` branch | review row → review-subject lock → L1 → L3 → unchanged `money_publish_snapshot` (L1 and L3 re-entrant → priced rows, shared → L4) |
| `money_price_preview` | the priced rows only, shared, for the length of the read. The same as the existing `money_preview_commercial_source` |
| `money_price_queue`, `private.money_price_blocker` | none |

- No branch takes L1 or L3 after L4. The review row and review-subject lock come first, as for every
  other operation of the gateway, and nothing holding L1, L3 or L4 goes on to take them.
- The preview takes shared locks on provider and catalog rows without L1. It then takes nothing else,
  so it can wait but cannot close a cycle.

## Pin that changed

| Pin | Function | Change |
|---|---|---|
| 144 T-B8, 145 G3 | `public.money_operator_execute_review(uuid)` | Two `snapshot` branches added: its locks, and its call to the unchanged kernel. Removing them gives the earlier value `14\|a46139ff…` exactly |

New value: `14|b5131489b34dd38ef3189d4faf694d71`. Earlier governance records and
`scripts/m1b-isolation-guard-readback.sql` keep the values of their own pushes; a readback after this
migration must expect the new one.

## Races

`scripts/price-publication-concurrency.mjs` (throwaway isolated database): a repeated submission stores one
review; of two approved prices for one booking one is published and the other is void; one review run twice
publishes once; a correction racing the homeowner's checkout never replaces the price being paid.
