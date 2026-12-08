"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarClock } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { useVendorRenewal } from "@/components/vendor/VendorRenewalContext";
import { summarizeRenewalNotice } from "@/lib/renewalNotice";
import { cn } from "@/lib/utils";

// TRACE-072: tells a vendor which of its own compliance evidence expires within the
// notice window or has lapsed. The server returns only the item, expiry and state.
// The notice is advisory; operators work the authoritative queue. If it cannot load,
// nothing is shown rather than an unrelated error on every vendor page.
// TRACE-135: a temporary exception is documentation pending, never a document on file being
// renewed (DEC-2026-047); it is worded by its Eastern follow-up date. Dates are Eastern.
// TRACE-166: on the Vendor Overview the same warning, with the same wording and actions, is
// the first "Needs attention" item, read from the same response. The notice stands down there
// only while the Overview reports it is showing it; if the Overview cannot (it failed to load,
// or no business is linked), the notice is shown as on every other vendor page.

export function VendorEvidenceRenewalNotice() {
  const { notice, overview } = useVendorRenewal();
  const onOverview = usePathname() === "/vendor";
  const summary = summarizeRenewalNotice(notice);

  if (!summary) return null;
  if (onOverview && overview !== "cannot") return null;
  const { lapsed } = summary;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-4 sm:px-6 sm:pt-6 md:px-8">
      <section
        aria-labelledby="evidence-renewal-title"
        className={cn(
          "rounded-xl border px-4 py-3.5 text-sm",
          lapsed ? "border-status-danger bg-status-danger-bg" : "border-status-warning bg-status-warning-bg",
        )}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <CalendarClock aria-hidden="true" className={cn("mt-0.5 h-5 w-5 shrink-0", lapsed ? "text-status-danger" : "text-status-warning")} />
            <div className="min-w-0 space-y-1.5">
              <h2 id="evidence-renewal-title" className="font-medium text-foreground">{summary.title}</h2>
              <ul className="space-y-0.5 text-foreground">
                {summary.lines.map((line) => (
                  <li key={line.key} className="break-words">
                    <span className="font-medium">{line.label}</span>
                    {" · "}
                    {line.text}
                  </li>
                ))}
              </ul>
              <p className="text-xs leading-5 text-foreground">{summary.body}</p>
            </div>
          </div>
          <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto">
            {summary.upload && (
              <Link href={summary.upload.href} className={cn(buttonVariants({ variant: "outline" }), "min-h-11 w-full bg-background sm:w-auto")}>
                {summary.upload.label}
              </Link>
            )}
            <Link href={summary.contact.href} className={cn(buttonVariants({ variant: "outline" }), "min-h-11 w-full bg-background sm:w-auto")}>
              {summary.contact.label}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
