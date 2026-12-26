/* eslint-disable @next/next/no-img-element -- Reviewed, pre-generated WebP crops with their own srcset (scripts/build-services-page-imagery.mjs), as on /homeowners. */
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Mail, Search, UserRound } from "lucide-react";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { EarlyAccessExperience } from "@/components/early-access/EarlyAccessExperience";
import { EARLY_ACCESS_HERO_IMAGE as hero } from "@/lib/earlyAccessPage/imagery";
import { earlyAccessServicesFromQuery } from "@/lib/earlyAccessExperience";

export const metadata: Metadata = {
  alternates: { canonical: "https://www.mercuriusmarketplace.com/early-access" },
  title: "Join early access | Mercurius Marketplace",
  description: "Lee County homeowners can join Mercurius early access. Booking opens by invitation in stages as approved providers become available.",
};

const steps = [
  { icon: UserRound, title: "Join early access", body: "Tell us your interests and ZIP code." },
  { icon: Search, title: "Explore local services", body: "Browse real services and approved local providers.", link: { href: "/services", label: "Browse services" } },
  { icon: Mail, title: "Invitations open in stages", body: "Eligible homeowners may be invited as their area and services are ready. An invitation isn’t guaranteed." },
];

// TRACE-103 (R0.3): the public early-access entry. TRACE-208: the approved A+ composition
// (governance/EARLY-ACCESS-PAGE-A-PLUS.md). `surface-pure-white` makes this route's page and
// panel surfaces #fff in the light theme only; the shared tokens are untouched.
export default async function EarlyAccessPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { service } = await searchParams;
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main id="main-content" tabIndex={-1} className="surface-pure-white flex-1 bg-background">
        <EarlyAccessExperience
          preselected={earlyAccessServicesFromQuery(service)}
          eyebrow={
            <p className="flex items-center gap-3 text-sm font-semibold uppercase tracking-[0.14em] text-foreground">
              <span aria-hidden="true" className="h-5 w-1 rounded-full bg-coral" />
              Lee County early access
            </p>
          }
          heading={
            <h1 id="early-access-heading" className="mt-4 text-balance text-[2.25rem] font-bold leading-[1.06] tracking-tight text-foreground sm:text-5xl xl:text-[3.5rem]">
              A better way to care for your home starts here.
            </h1>
          }
          promise={
            <>
              <span aria-hidden="true" className="mt-5 block h-1 w-14 rounded-full bg-coral" />
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground sm:text-xl">
                Discover local professionals and explore the services your home needs. Booking opens by invitation.
              </p>
              <p className="mt-4 text-base font-semibold text-foreground">Free to join · No account or payment required</p>
            </>
          }
          photo={
            <figure className="xl:flex xl:h-full xl:flex-col">
              <div data-early-access-photo className="relative aspect-[3/2] overflow-hidden rounded-2xl bg-secondary lg:aspect-[4/3] xl:aspect-auto xl:max-h-[46rem] xl:min-h-[24rem] xl:flex-1">
                <img
                  src={hero.src}
                  srcSet={hero.srcSet}
                  sizes="(min-width: 1280px) 600px, (min-width: 1024px) calc(100vw - 39rem - 7rem), (min-width: 640px) calc(100vw - 3rem), calc(100vw - 2rem)"
                  width={hero.width}
                  height={hero.height}
                  alt={hero.alt}
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover object-[55%_45%]"
                />
              </div>
              <figcaption className="mt-2 text-xs text-muted-foreground">Representative image</figcaption>
            </figure>
          }
          nextSteps={
            <section aria-labelledby="early-access-next-heading" className="mt-10 border-t border-border pt-8 sm:mt-12 lg:mt-14 xl:grid xl:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] xl:items-start xl:gap-10">
              <h2 id="early-access-next-heading" className="text-2xl font-bold tracking-tight text-foreground sm:text-[1.75rem]">What happens next</h2>
              <ol className="mt-5 grid gap-6 md:grid-cols-3 md:gap-0 xl:mt-0">
                {steps.map(({ icon: Icon, title, body, link }) => (
                  <li key={title} className="flex items-start gap-3.5 md:border-l md:border-coral-border md:px-6 md:first:border-l-0 md:first:pl-0 md:last:pr-0">
                    <Icon aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-commitment" />
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-foreground">{title}</h3>
                      <p className="mt-1 text-sm leading-6 text-muted-foreground">{body}</p>
                      {link && (
                        <Link href={link.href} className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-commitment underline underline-offset-4">
                          {link.label}<ArrowRight aria-hidden="true" className="size-4" />
                        </Link>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          }
        />
      </main>
      <Footer />
    </div>
  );
}
