"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useOfferAttempts } from "@/components/vendor/VendorLast30Days";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatEastern } from "@/lib/offerStatus";
import {
  completedInPeriod, last30Days, offerOutcomeLabel, offerRecords, type VendorReport,
} from "@/lib/vendorLast30Days";

// TRACE-169: the records behind an Overview "Last 30 days" card, in Jobs & Requests. The list
// uses the same rows and the same rule as the card, so its length is the card's number.

type ReportJob = { id: string; service_type: string; status: string; city?: string | null; vendor_completed_at?: string | null };

export function VendorPeriodReport<J extends ReportJob>({ report, jobs, contractorId, now, open, statusLabel }: {
  report: VendorReport;
  jobs: readonly J[];
  contractorId: string | null;
  now: number;
  open: (job: J) => void;
  statusLabel: (status: string) => string;
}) {
  const period = last30Days(now);
  const attempts = useOfferAttempts(report === "offers" ? contractorId : null, period?.startIso ?? null);
  if (!period) return null;

  const title = report === "offers" ? "Offers received" : "Jobs completed";
  const all = report === "offers" ? "/vendor/jobs?queue=offers" : "/vendor/jobs?queue=closed";
  const row = "flex min-h-14 w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 text-left text-sm";

  let body;
  if (report === "offers") {
    if (attempts === "loading") body = <p role="status" className="text-sm text-muted-foreground">Loading your offers…</p>;
    else if (attempts === "error") body = <p role="alert" className="text-sm text-foreground">Your offers for this period could not be loaded. No number is estimated.</p>;
    else {
      const records = offerRecords(attempts, jobs, period);
      const hidden = records.filter((record) => !record.job).length;
      body = records.length === 0 ? <Empty text="No offers were made to you in this period." /> : (
        <>
          <ul aria-label={`Offers received, ${period.label}`} className="divide-y rounded-xl border bg-card">
            {records.map((record) => {
              const text = (
                <>
                  <span className="min-w-0">
                    <span className="block font-medium text-foreground">{record.job ? record.job.service_type : "Request no longer with you"}</span>
                    <span className="block text-xs leading-5 text-muted-foreground">
                      Offered {formatEastern(record.offered_at)}{record.job?.city ? ` · ${record.job.city}` : ""}
                    </span>
                  </span>
                  <span className="text-xs font-medium text-muted-foreground">{offerOutcomeLabel[record.outcome] ?? "Recorded"}</span>
                </>
              );
              return (
                <li key={record.id} data-testid="period-offer">
                  {record.job
                    ? <button type="button" onClick={() => open(record.job!)} className={cn(row, "hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-focus-ring")}>{text}</button>
                    : <div className={row}>{text}</div>}
                </li>
              );
            })}
          </ul>
          {hidden > 0 && (
            <p className="mt-3 text-xs leading-5 text-muted-foreground" data-testid="period-offer-gap">
              {hidden} {hidden === 1 ? "offer is" : "offers are"} counted without job details: once a request is no longer offered or assigned to you, its service and location are not available here.
            </p>
          )}
        </>
      );
    }
  } else {
    const done = completedInPeriod(jobs, period).sort((a, b) => String(b.vendor_completed_at).localeCompare(String(a.vendor_completed_at)));
    body = done.length === 0 ? <Empty text="You did not submit completion for any job in this period." /> : (
      <ul aria-label={`Jobs completed, ${period.label}`} className="divide-y rounded-xl border bg-card">
        {done.map((job) => (
          <li key={job.id} data-testid="period-completed">
            <button type="button" onClick={() => open(job)} className={cn(row, "hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-focus-ring")}>
              <span className="min-w-0">
                <span className="block font-medium text-foreground">{job.service_type}</span>
                <span className="block text-xs leading-5 text-muted-foreground">
                  Completion submitted {formatEastern(job.vendor_completed_at!)}{job.city ? ` · ${job.city}` : ""}
                </span>
              </span>
              <span className="text-xs font-medium text-muted-foreground">{statusLabel(job.status)}</span>
            </button>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <section aria-labelledby="period-report" data-testid="period-report">
      <Link href="/vendor" className="mb-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-sage-dark hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />Back to Overview
      </Link>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 id="period-report" className="font-heading text-lg font-semibold">{title} · last 30 days</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {period.label} (Eastern Time). {report === "offers" ? "Listed by the date each offer was made to you." : "Listed by the date you submitted completion; cancelled work is not included."}
          </p>
        </div>
        <Link href={all} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "min-h-11")}>{report === "offers" ? "Show current offers" : "Show all closed work"}</Link>
      </div>
      {body}
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-xl border border-dashed bg-card/70 px-4 py-10 text-center text-sm text-muted-foreground">{text}</p>;
}
