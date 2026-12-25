import Link from "next/link";
import { ClipboardList, Inbox, Store } from "lucide-react";

// TRACE-202: one static illustration of the vendor portal. It is labelled "Illustrative preview",
// names no provider or customer, holds no control and is not a screenshot. The offer's terms are
// the product's own: an offer goes to one provider, and the response window is four hours
// (CONFIGURATION-DECISIONS, Exclusivity). Real storefronts are one link away in the directory.
const areas = [
  { icon: Inbox, label: "Matched offer", detail: "A request that fits your services and area, offered to you alone.", current: true },
  { icon: Store, label: "Public profile", detail: "Your services, photos and prices, shown to homeowners once Mercurius approves it." },
  { icon: ClipboardList, label: "Job record", detail: "Status, updates, completion photos and the payout for each job." },
];
const offer = [
  ["Service area", "Cape Coral, FL"],
  ["Preferred time", "Weekday mornings"],
  ["Pricing", "Quote required"],
  ["Response window", "Up to 4 hours"],
];

export function VendorPortalExample() {
  return (
    <section aria-labelledby="portal-title" className="border-t border-border bg-background py-12 md:py-16">
      <div className="container-wide grid items-center gap-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-16">
        <div>
          <h2 id="portal-title" className="text-balance text-[1.75rem] font-bold leading-tight tracking-tight text-foreground sm:text-4xl">Your Marketplace work, in one place.</h2>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted-foreground">
            Manage your public profile, review a matched offer, and track job records and payouts through the vendor portal.
          </p>
          <Link href="/providers" className="mt-4 inline-flex min-h-11 items-center text-base font-semibold text-commitment underline underline-offset-4 hover:no-underline">
            Browse live provider profiles
          </Link>
        </div>

        <figure aria-label="Example: a matched offer in the vendor portal" className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <figcaption className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border px-5 py-3 text-sm">
            <span className="font-semibold text-foreground">Mercurius vendor portal</span>
            <span className="text-muted-foreground">Illustrative preview, with made-up details</span>
          </figcaption>
          <div className="grid md:grid-cols-[15rem_minmax(0,1fr)]">
            <ul className="divide-y divide-border border-b border-border md:border-b-0 md:border-r">
              {areas.map(({ icon: Icon, label, detail, current }) => (
                <li key={label} className={current ? "bg-muted px-5 py-3.5" : "px-5 py-3.5"}>
                  <p className="flex items-center gap-2.5 text-sm font-semibold text-foreground">
                    <Icon aria-hidden="true" className="size-4 shrink-0 text-commitment" />{label}
                    {current && <span className="sr-only">, shown here</span>}
                  </p>
                  <p className="mt-1 text-sm leading-snug text-muted-foreground">{detail}</p>
                </li>
              ))}
            </ul>
            <div className="px-5 py-5 sm:px-6">
              <p className="text-xl font-semibold tracking-tight text-foreground">Drywall repair</p>
              <p className="mt-1 text-sm text-muted-foreground">One matched provider at a time.</p>
              <dl className="mt-4 grid grid-cols-2 gap-2.5">
                {offer.map(([label, value]) => (
                  <div key={label} className="rounded-lg border border-border px-3 py-2.5">
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="mt-0.5 text-sm font-semibold text-foreground">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 text-sm font-medium text-foreground">Review the scope, then accept or decline.</p>
            </div>
          </div>
        </figure>
      </div>
    </section>
  );
}
