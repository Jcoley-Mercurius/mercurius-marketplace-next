import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ExampleCard, ExampleRows } from "@/components/how-it-works/ExampleCard";
import { buttonVariants } from "@/components/ui/button";
import { STANDARD_COMMISSION_LABEL } from "@/lib/commission";
import { PROVIDER_WALKTHROUGH_IMAGE as photo } from "@/lib/howItWorks/imagery";
import { cn } from "@/lib/utils";

export const PROVIDER_WALKTHROUGH_ID = "how-it-works";

// TRACE-200: the provider side of the walkthrough. The page's "See How It Works" links land here, so
// the section takes focus and clears the sticky header.
const steps: readonly { title: string; body: string; example?: boolean }[] = [
  { title: "Apply", body: "Tell us about your business, the services and Lee County areas you cover, and your credentials. It takes about 10 minutes." },
  { title: "We review your application", body: "Our team reviews each one against current network needs. If you’re approved, we email you an invitation to the vendor portal. Approval doesn’t guarantee jobs." },
  { title: "Set up your profile", body: "Add your business details, services and prices. Mercurius approves your profile before homeowners can see it." },
  { title: "Answer matched offers", body: "When a request fits your services and area, we offer it to you alone. You have up to four hours to accept or decline.", example: true },
  { title: "Finish the work and get paid", body: `Upload photos of the finished work. Once the homeowner confirms it’s done, your payout becomes eligible 48 hours later, unless it’s on hold, and goes out in a weekly bank transfer. Mercurius keeps ${STANDARD_COMMISSION_LABEL} of the service subtotal; tips are all yours.` },
];

export function ProviderWalkthrough() {
  return (
    <section id={PROVIDER_WALKTHROUGH_ID} tabIndex={-1} aria-labelledby="provider-walkthrough-title" className="scroll-mt-20 border-y border-border bg-cream py-14 outline-none md:py-20 lg:py-24">
      <div className="container-wide grid gap-10 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-20">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <h2 id="provider-walkthrough-title" className="text-balance text-[1.75rem] font-bold leading-tight tracking-tight text-foreground sm:text-4xl">How it works for providers</h2>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
            From your application to your payout. Homeowner booking is open by invitation for now, so expect few offers at first.
          </p>
          <Link href="/vendors/apply" className={cn(buttonVariants({ variant: "commitment", size: "lg" }), "mt-6 h-12 w-full px-7 text-base sm:w-auto")}>
            Apply to Join<ArrowRight aria-hidden="true" />
          </Link>
          <figure className="mt-8">
            <picture>
              <img src={photo.src} srcSet={photo.srcSet} sizes="(min-width: 1024px) 26rem, (min-width: 640px) calc(100vw - 3rem), calc(100vw - 2rem)" width={photo.width} height={photo.height}
                alt={photo.alt} loading="lazy" decoding="async" className="aspect-[2/1] w-full rounded-2xl bg-secondary object-cover object-[50%_40%] lg:aspect-[3/2]" />
            </picture>
            <figcaption className="mt-2 text-sm text-muted-foreground">Representative photo</figcaption>
          </figure>
        </div>

        <ol className="border-b border-border-strong">
          {steps.map((step, index) => (
            <li key={step.title} className="grid grid-cols-[1.75rem_minmax(0,1fr)] items-baseline gap-x-3 border-t border-border-strong py-7 sm:grid-cols-[3rem_minmax(0,1fr)] sm:gap-x-6">
              <span aria-hidden="true" className="text-3xl font-bold leading-none tracking-tight text-commitment tabular-nums sm:text-4xl">{index + 1}</span>
              <h3 className="text-xl font-semibold leading-snug text-foreground">{step.title}</h3>
              <div className="col-span-2 sm:col-span-1 sm:col-start-2">
                <p className="mt-2 max-w-xl leading-relaxed text-muted-foreground">{step.body}</p>
                {step.example && (
                  <div className="mt-5 max-w-xl">
                    <ExampleCard title="offer" note="You’d then choose “Accept offer” or “Decline.”">
                      <ExampleRows rows={[
                        ["Service", "Drywall repair"],
                        ["Area", "Cape Coral, FL 33904"],
                        ["Preferred", "Tuesday to Friday, mornings"],
                        ["Price", "Set later by your quote"],
                        ["Respond by", "Today, 1:30 PM Eastern"],
                      ]} />
                    </ExampleCard>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
