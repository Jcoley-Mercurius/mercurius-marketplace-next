/* eslint-disable @next/next/no-img-element -- Reviewed, pre-generated WebP crops with their own srcset, as on /homeowners. */
import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { STANDARD_COMMISSION_LABEL } from "@/lib/commission";
import { cn } from "@/lib/utils";
import { VENDORS_CLOSING_IMAGE as photo } from "@/lib/vendorsPage/imagery";
import { VENDOR_APPLY_CTA, VENDOR_APPLY_PATH, VENDOR_GET_STARTED_ID } from "./VendorsHero";

// TRACE-202: the application path, the answers applicants relied on from the previous page, and the
// closing action. "See how it works" lands on the first section, so it takes focus and clears the
// sticky header. The answers are native <details>: they open without script and by keyboard.
// Payout, commission, offer and review wording restate TRACE-200 and the previous page; the rules
// themselves live in governance/CONFIGURATION-DECISIONS.md.
const steps = [
  { title: "Apply", body: "Tell us about your services, coverage area and credentials. Allow about 10 minutes." },
  { title: "Set up your profile", body: "If approved, join the portal and submit your storefront for review." },
  { title: "Choose your jobs", body: "Respond to matched offers, then track work, photos and payouts in the portal." },
];

const answers = [
  {
    question: "What does it cost?",
    answer: `Joining is free, with no setup fee or lead fees. On a completed Marketplace job, Mercurius keeps ${STANDARD_COMMISSION_LABEL} of the service subtotal. Tips are all yours.`,
  },
  {
    question: "What do I need to apply?",
    answer: "A valid business license or contractor registration, proof of liability insurance, and a clean background check. You also need professional equipment and transportation, and a phone or computer for the web portal, job updates and completion photos.",
  },
  {
    question: "How do approval and storefront review work?",
    answer: "Our team reviews each application against current network needs, and timing may vary. If you’re approved, we email you an invitation to the vendor portal. There you add your business details, services and prices, and Mercurius approves your profile before homeowners can see it. Approval doesn’t guarantee jobs.",
  },
  {
    question: "How do matched offers work?",
    answer: "When a request fits your services and area, we offer it to you alone. You have up to four hours to accept or decline.",
  },
  {
    question: "When am I paid?",
    answer: "Upload photos of the finished work. A payout becomes eligible 48 hours after the homeowner confirms the work is complete, unless it is on hold, and is paid in a weekly transfer Mercurius prepares. The eligible date is not a set transfer date, and a transfer that failed or that Mercurius is still confirming with the bank isn’t counted as paid.",
  },
];

export function VendorsGetStarted() {
  return (
    <>
      <section id={VENDOR_GET_STARTED_ID} tabIndex={-1} aria-labelledby="get-started-title" className="scroll-mt-20 border-t border-border bg-background py-12 outline-none md:py-16">
        <div className="container-wide">
          <h2 id="get-started-title" className="text-balance text-[1.75rem] font-bold leading-tight tracking-tight text-foreground sm:text-4xl">How to get started</h2>
          <ol className="mt-8 grid gap-x-10 lg:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step.title} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3 border-t border-border py-5">
                <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-full border border-border-strong text-sm font-semibold text-foreground tabular-nums">{index + 1}</span>
                <div>
                  <h3 className="text-lg font-semibold leading-snug text-foreground">{step.title}</h3>
                  <p className="mt-1 leading-relaxed text-muted-foreground">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-2 leading-relaxed text-muted-foreground">Homeowner booking opens by invitation. Early offers may be limited.</p>

          <h3 className="mt-10 text-xl font-bold tracking-tight text-foreground sm:text-2xl">Before you apply</h3>
          <div className="mt-4 border-b border-border">
            {answers.map(({ question, answer }) => (
              <details key={question} className="group border-t border-border">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-3 text-base font-semibold text-foreground outline-none hover:text-commitment focus-visible:ring-3 focus-visible:ring-focus-ring [&::-webkit-details-marker]:hidden">
                  {question}
                  <ChevronDown aria-hidden="true" className="size-5 shrink-0 text-commitment transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                </summary>
                <p className="max-w-3xl pb-5 leading-relaxed text-muted-foreground">{answer}</p>
              </details>
            ))}
          </div>
          <p className="mt-4 text-muted-foreground">
            Something else?{" "}
            <Link href="/contact" className="inline-flex min-h-11 items-center font-semibold text-commitment underline underline-offset-4 hover:no-underline">Contact Mercurius</Link>
          </p>
        </div>
      </section>

      <section aria-labelledby="vendors-closing-title" className="border-t border-border bg-background py-12 md:py-14">
        <div className="container-wide grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-16">
          <div>
            <h2 id="vendors-closing-title" className="text-balance text-[1.75rem] font-bold leading-tight tracking-tight text-foreground sm:text-4xl">Join the local provider network.</h2>
            <p className="mt-3 max-w-md text-lg leading-relaxed text-muted-foreground">For service businesses in Cape Coral, Fort Myers and greater Lee County.</p>
            <Link href={VENDOR_APPLY_PATH} className={cn(buttonVariants({ variant: "commitment", size: "lg" }), "mt-6 h-12 w-full px-7 text-base sm:w-auto")}>
              {VENDOR_APPLY_CTA}<ArrowRight aria-hidden="true" />
            </Link>
          </div>
          <figure>
            <img src={photo.src} srcSet={photo.srcSet} sizes="(min-width: 1280px) 39rem, (min-width: 1024px) 50vw, (min-width: 640px) calc(100vw - 3rem), calc(100vw - 2rem)" width={photo.width} height={photo.height} alt={photo.alt} loading="lazy" decoding="async"
              className="aspect-[2/1] w-full rounded-2xl bg-secondary object-cover" />
            <figcaption className="mt-2 text-sm text-muted-foreground">Representative image</figcaption>
          </figure>
        </div>
      </section>
    </>
  );
}
