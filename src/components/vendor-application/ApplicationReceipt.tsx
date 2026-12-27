"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { attachmentSummary } from "@/lib/vendorApplication/submission";
import { APPLICATION_CONTAINER } from "./ApplicationShell";
import { Notice } from "./fields";

// TRACE-216: shown only after the application route confirmed the saved application (201 with
// its id). The document statement uses the finalize route's confirmed count; a file that was
// selected or transferred but not confirmed is never reported as attached, nor as lost.

const nextSteps = [
  ["Application review", "Our team reviews your business details, services, coverage and credentials."],
  ["Follow-up if needed", "We may contact you for additional information or supporting documents."],
  ["Invitation if approved", "If approved, a vendor portal invitation is sent to your application email."],
  ["Profile preparation and onboarding", "Profile preparation and listing review follow separately. Approval does not guarantee jobs."],
] as const;

export function ApplicationReceipt({ firstName, businessName, selected, confirmed }: { firstName: string; businessName: string; selected: number; confirmed: number }) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
  }, []);
  const { state, unresolved } = attachmentSummary({ selected, confirmed });
  const name = firstName.trim();
  const business = businessName.trim();
  return (
    <main id="main-content" tabIndex={-1} className={cn(APPLICATION_CONTAINER, "py-10 outline-none sm:py-16")}>
      <div className="mx-auto max-w-[730px]">
        <span aria-hidden="true" className="flex size-[70px] items-center justify-center rounded-full border border-commitment/30 bg-commitment/5">
          <Check className="size-9 text-commitment" strokeWidth={2.5} />
        </span>
        <h1 ref={title} tabIndex={-1} className="mt-4 text-[2.375rem] font-bold leading-[1.08] tracking-tight text-foreground outline-none sm:text-[3.25rem]">Application received.</h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground [overflow-wrap:anywhere] sm:text-lg">
          Thank you{name ? `, ${name}` : ""}. Your application{business ? ` for ${business}` : ""} has been received for review. It is pending review; it is not an approval, an account or a listing.
        </p>

        {state === "all" && (
          <Notice title="Documents attached" className="mt-8">
            {confirmed === 1 ? "1 supporting document confirmed attached." : `${confirmed} supporting documents confirmed attached.`}
          </Notice>
        )}
        {state === "none" && (
          <Notice title="No documents included" className="mt-8">
            Supporting documents are optional at application. Our team may request them during review.
          </Notice>
        )}
        {state === "partial" && (
          <Notice tone="warning" title="Application received; document issue" className="mt-8">
            {confirmed} of {selected} selected {selected === 1 ? "document" : "documents"} confirmed attached.{" "}
            {unresolved === 1 ? "1 could not be confirmed, so it may or may not have reached us" : `${unresolved} could not be confirmed, so they may or may not have reached us`}; our team may request {unresolved === 1 ? "it" : "them"} during review. Your application itself is saved. Do not send a duplicate application.
          </Notice>
        )}

        <h2 className="mt-8 text-2xl font-semibold tracking-tight text-foreground">What happens next</h2>
        <ol className="mt-5 border-b border-border">
          {nextSteps.map(([heading, detail], index) => (
            <li key={heading} className="flex gap-4 border-t border-border py-5">
              <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-commitment/5 text-sm font-semibold text-commitment">{index + 1}</span>
              <div>
                <h3 className="text-[1.0625rem] font-semibold text-foreground">{heading}</h3>
                <p className="mt-1 text-[0.9375rem] leading-relaxed text-muted-foreground">{detail}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-[0.8125rem] leading-snug text-muted-foreground">Review times vary. We do not send a tracking link, so keep your application email monitored.</p>

        <div className="mt-6 flex flex-col gap-x-6 gap-y-2 sm:flex-row sm:items-center">
          <Link href="/vendors" className={cn(buttonVariants({ variant: "commitment" }), "h-[50px] px-8 text-[0.9375rem] font-semibold")}>For Vendors<ArrowRight aria-hidden="true" /></Link>
          <Link href="/contact" className="inline-flex min-h-11 items-center justify-center rounded-lg px-2 text-[0.9375rem] font-semibold text-commitment underline-offset-4 hover:underline">Contact Mercurius</Link>
        </div>
      </div>
    </main>
  );
}
