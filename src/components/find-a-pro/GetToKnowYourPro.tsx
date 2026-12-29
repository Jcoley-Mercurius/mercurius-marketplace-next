/* eslint-disable @next/next/no-img-element -- Reviewed, pre-generated WebP crops with their own srcset, as on /homeowners. */
import Link from "next/link";
import { ArrowRight, ClipboardCheck, Images, Layers } from "lucide-react";
import { KNOW_YOUR_PRO_IMAGE as photo } from "@/lib/findAPro/imagery";

// TRACE-206: what a profile holds, so a homeowner knows why to open one. Each point names
// something the live profile shows only when the provider has published it; nothing here is a
// rating, a credential or a guarantee. The provider claim is the application-review wording the
// directory and /homeowners already carry.
const points = [
  { icon: ClipboardCheck, title: "Business details", detail: "Read how each business describes itself and where it is based." },
  { icon: Layers, title: "Services and published prices", detail: "See the services a professional lists, with a price where they have published one." },
  { icon: Images, title: "Photos of their work", detail: "Look through the photos a professional has added to their own profile." },
];

export function GetToKnowYourPro() {
  return (
    <section aria-labelledby="know-your-pro-title" className="border-t border-border bg-background py-10 md:py-14">
      <div className="container-wide">
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-16">
          <figure>
            <img src={photo.src} srcSet={photo.srcSet} sizes="(min-width: 1760px) 760px, (min-width: 1440px) 44vw, (min-width: 1024px) 38rem, (min-width: 640px) calc(100vw - 3rem), calc(100vw - 2rem)" width={photo.width} height={photo.height} alt={photo.alt} loading="lazy" decoding="async"
              className="aspect-[3/2] w-full rounded-2xl bg-secondary object-cover object-[40%_40%] sm:aspect-[2/1] lg:aspect-[3/2]" />
            <figcaption className="mt-2 text-sm text-muted-foreground">Representative image</figcaption>
          </figure>
          <div>
            <h2 id="know-your-pro-title" className="text-balance text-[1.75rem] font-bold leading-tight tracking-tight text-foreground sm:text-4xl">Get to know your pro.</h2>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted-foreground">
              Open a profile to explore a professional&apos;s services, published details and the work they have chosen to show, then decide who fits your home.
            </p>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-muted-foreground">
              Providers apply with license, insurance, and background-check documentation that Mercurius reviews before they join the network.
            </p>
            <Link href="/how-it-works" className="mt-5 inline-flex min-h-11 items-center gap-1.5 text-base font-semibold text-commitment underline underline-offset-4">
              How Mercurius works<ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </div>
        <ul className="mt-10 grid gap-6 border-t border-border pt-8 sm:grid-cols-3 sm:gap-8">
          {points.map(({ icon: Icon, title, detail }) => (
            <li key={title} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-4">
              <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-full bg-secondary text-commitment"><Icon className="size-5" /></span>
              <div>
                <h3 className="text-lg font-semibold leading-snug text-foreground">{title}</h3>
                <p className="mt-1 leading-relaxed text-muted-foreground">{detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
