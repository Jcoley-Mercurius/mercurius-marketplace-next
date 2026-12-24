/* eslint-disable @next/next/no-img-element -- Reviewed, pre-generated WebP crops with their own srcset, as on /services. */
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { LOCAL_PROFESSIONAL_IMAGE as photo } from "@/lib/homeownersPage/imagery";
import { cn } from "@/lib/utils";

// TRACE-201: the trust split and the three-step introduction (TRACE-200 keeps the full walkthrough
// on /how-it-works). The provider claim is the application-review wording this page already
// carried: what an application includes and that Mercurius reviews it. No certification,
// guarantee or testimonial.
const steps = [
  { title: "Join early access", desc: "Tell us your ZIP code and the services you need. It’s free." },
  { title: "Receive your invitation", desc: "We open by area and service, and email you if yours is selected." },
  { title: "Request, approve and confirm", desc: "You see the price before work starts, and confirm when the job is done." },
];

export function LocalProfessionals() {
  return (
    <>
      <section aria-labelledby="local-professionals-title" className="bg-background pb-8 pt-10 md:pb-10 md:pt-14">
        <div className="container-wide grid items-center gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-16">
          <figure>
            <img src={photo.src} srcSet={photo.srcSet} sizes="(min-width: 1024px) 40rem, (min-width: 640px) calc(100vw - 3rem), calc(100vw - 2rem)" width={photo.width} height={photo.height} alt={photo.alt} loading="lazy" decoding="async"
              className="aspect-[3/2] w-full rounded-2xl bg-secondary object-cover object-[60%_30%] sm:aspect-[2/1]" />
            <figcaption className="mt-2 text-sm text-muted-foreground">Representative image</figcaption>
          </figure>
          <div>
            <h2 id="local-professionals-title" className="text-balance text-[1.75rem] font-bold leading-tight tracking-tight text-foreground sm:text-4xl">Local professionals. Greater clarity.</h2>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted-foreground">
              Local providers apply to join Mercurius. Applications include license, insurance, and background-check documentation for Mercurius to review before a provider joins the network.
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="getting-started-title" className="bg-background pb-12 md:pb-16">
        <div className="container-wide">
          <h2 id="getting-started-title" className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">Getting started</h2>
          <ol className="mt-6 grid gap-6 lg:grid-cols-3 lg:gap-10">
            {steps.map((step, index) => (
              <li key={step.title} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-4">
                <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-full bg-commitment text-lg font-bold text-commitment-foreground tabular-nums">{index + 1}</span>
                <div>
                  <h3 className="text-lg font-semibold leading-snug text-foreground">{step.title}</h3>
                  <p className="mt-1 leading-relaxed text-muted-foreground">{step.desc}</p>
                </div>
              </li>
            ))}
          </ol>
          <Link href="/how-it-works" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "mt-8 h-12 w-full border-2 border-commitment px-7 text-base text-commitment hover:text-commitment sm:w-auto")}>
            See the full walkthrough<ArrowRight aria-hidden="true" />
          </Link>
        </div>
      </section>
    </>
  );
}
