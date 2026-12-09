"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { SectionHeading } from "@/components/vendor/portal/PortalPrimitives";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { formatCents, type VendorEarnings } from "@/lib/vendorEarnings";
import {
  completedInPeriod, formatMinutes, last30Days, last30Href, payoutsReceived, summarizeOffers30,
  type CompletionRow, type OfferAttempt,
} from "@/lib/vendorLast30Days";

// TRACE-169: "Last 30 days" on the vendor Overview. Three counts, each from rows the vendor can
// already read, each linking to those rows for the same period. A read that fails shows as
// unavailable; no number is estimated.

export const OFFER_ATTEMPT_COLUMNS = "id, service_request_id, offered_at, responded_at, outcome";

type Attempts = OfferAttempt[] | "loading" | "error";

/** The vendor's own offer attempts made on or after `sinceIso` (RLS limits the rows to this vendor). */
export function useOfferAttempts(contractorId: string | null, sinceIso: string | null) {
  const [attempts, setAttempts] = useState<Attempts>("loading");
  useEffect(() => {
    if (!contractorId || !sinceIso) return;
    let live = true;
    void createClient().from("job_match_attempts").select(OFFER_ATTEMPT_COLUMNS)
      .eq("contractor_id", contractorId).gte("offered_at", sinceIso).order("offered_at", { ascending: false })
      .then(({ data, error }) => { if (live) setAttempts(error ? "error" : ((data ?? []) as OfferAttempt[])); });
    return () => { live = false; };
  }, [contractorId, sinceIso]);
  return attempts;
}

export function VendorLast30Days({ contractorId, requests, now, earnings, earningsError }: {
  contractorId: string;
  requests: readonly CompletionRow[];
  now: number;
  earnings: VendorEarnings | null;
  earningsError: boolean;
}) {
  const period = last30Days(now);
  const attempts = useOfferAttempts(contractorId, period?.startIso ?? null);
  if (!period) return null;

  const offers = Array.isArray(attempts) ? summarizeOffers30(attempts, period) : null;
  const completed = completedInPeriod(requests, period).length;
  const payouts = earnings?.provider_found ? payoutsReceived(earnings.statements, period) : null;
  const pending = "…", unavailable = "—";

  const cards = [
    {
      key: "offers", label: "Offers received", href: last30Href.offers,
      value: offers ? String(offers.received) : attempts === "error" ? unavailable : pending,
      note: attempts === "error" ? "Could not be loaded. No number is estimated." : "Counted on the date each offer was made to you.",
    },
    {
      key: "completed", label: "Jobs completed", href: last30Href.completed,
      value: String(completed),
      note: "Counted on the date you submitted completion. Cancelled work is not counted.",
    },
    {
      key: "payouts", label: "Payouts received", href: last30Href.payouts,
      value: payouts ? formatCents(payouts.cents) : earningsError ? unavailable : pending,
      note: earningsError && !payouts ? "Could not be loaded. No amount is estimated."
        : "Paid in weekly statements whose week ended in this period. The bank date is not shown.",
    },
  ];

  return (
    <section aria-labelledby="last-30-days" data-testid="last-30-days">
      <SectionHeading id="last-30-days" title="Last 30 days" description={`${period.label} (Eastern Time). Each card opens the records behind its number for the same dates.`} />
      <ul className="grid gap-3 sm:grid-cols-3 sm:gap-4" aria-label="Last 30 days">
        {cards.map((card) => (
          <li key={card.key} className="flex">
            <Link
              href={card.href}
              data-testid={`last30-${card.key}`}
              aria-label={`${card.label}: ${card.value === unavailable ? "unavailable" : card.value === pending ? "loading" : card.value}, ${period.label}. Open the records.`}
              className={cn(
                "group flex w-full flex-col rounded-2xl border border-border bg-card p-4 transition-colors sm:p-5",
                "hover:border-accent-border hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-focus-ring",
              )}
            >
              <span className="flex items-start justify-between gap-2 text-sm font-medium text-foreground">
                {card.label}
                <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
              <span className="mt-2 block text-3xl font-semibold tabular-nums tracking-tight text-foreground sm:text-4xl">{card.value}</span>
              <span className="mt-1.5 block text-xs leading-5 text-muted-foreground">{card.note}</span>
            </Link>
          </li>
        ))}
      </ul>

      <details className="group mt-3 rounded-xl border border-border bg-card" data-testid="last30-details">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-focus-ring [&::-webkit-details-marker]:hidden">
          <span>Acceptance rate and response time <span className="font-normal text-muted-foreground">· last 30 days</span></span>
          <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" aria-hidden="true" />
        </summary>
        <div className="border-t border-border px-4 py-4">
          {!offers ? (
            <p role={attempts === "error" ? "alert" : "status"} className="text-sm text-muted-foreground">
              {attempts === "error" ? "Your offers for this period could not be loaded, so no rate or time is shown." : "Loading your offers…"}
            </p>
          ) : (
            <>
              <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
                <div>
                  <dt className="text-sm text-muted-foreground">Acceptance rate</dt>
                  <dd className="mt-0.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">{offers.acceptanceRate === null ? "—" : `${offers.acceptanceRate}%`}</dd>
                  <dd className="text-xs leading-5 text-muted-foreground">
                    {offers.decided === 0 ? "No decided offers in this period." : `${offers.accepted} accepted of ${offers.decided} decided (accepted, declined or response window closed).`}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">Median response time</dt>
                  <dd className="mt-0.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">{offers.medianResponseMinutes === null ? "—" : formatMinutes(offers.medianResponseMinutes)}</dd>
                  <dd className="text-xs leading-5 text-muted-foreground">
                    {offers.responses === 0 ? "No answered offers in this period." : `From offer to your answer, across ${offers.responses} ${offers.responses === 1 ? "offer" : "offers"} you accepted or declined.`}
                  </dd>
                </div>
              </dl>
              <p className="mt-3 text-xs leading-5 text-muted-foreground">
                Both use the {offers.received} {offers.received === 1 ? "offer" : "offers"} made to you {period.label}.
                {offers.pending + offers.withdrawn > 0 ? ` ${offers.pending + offers.withdrawn} still open or withdrawn by Mercurius ${offers.pending + offers.withdrawn === 1 ? "is" : "are"} not counted as decided.` : ""}
                {" "}Track record below covers all time.
              </p>
            </>
          )}
        </div>
      </details>
    </section>
  );
}
