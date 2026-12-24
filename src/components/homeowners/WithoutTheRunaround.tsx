/* eslint-disable @next/next/no-img-element -- Reviewed, pre-generated WebP crops with their own srcset, as on /services. */
import { Check } from "lucide-react";
import { LANDSCAPE_PAIR } from "@/lib/homeownersPage/imagery";

const points = ["Request and coordinate online", "Job updates from start to finish"];

// TRACE-201: editorial split. Two photos share one frame, cut by a diagonal that keeps its angle at
// every width (the slant is a fixed length, smaller on phones). They are two views, not a result, so
// nothing here says "before" or "after".
export function WithoutTheRunaround() {
  const [left, right] = LANDSCAPE_PAIR;
  const sizes = "(min-width: 1024px) 28rem, 60vw";
  return (
    <section aria-labelledby="runaround-title" className="bg-background py-10 md:py-14">
      <div className="container-wide grid items-center gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-16">
        <div className="relative aspect-[5/3] overflow-hidden rounded-2xl [--slant:2.5rem] sm:aspect-[5/2] sm:[--slant:4.5rem]">
          <img src={left.src} srcSet={left.srcSet} sizes={sizes} width={left.width} height={left.height} alt={left.alt} loading="lazy" decoding="async"
            className="absolute inset-y-0 left-0 h-full w-[calc(50%+var(--slant)/2-0.25rem)] bg-secondary object-cover [clip-path:polygon(0_0,100%_0,calc(100%-var(--slant))_100%,0_100%)]" />
          <img src={right.src} srcSet={right.srcSet} sizes={sizes} width={right.width} height={right.height} alt={right.alt} loading="lazy" decoding="async"
            className="absolute inset-y-0 right-0 h-full w-[calc(50%+var(--slant)/2-0.25rem)] bg-secondary object-cover [clip-path:polygon(var(--slant)_0,100%_0,100%_100%,0_100%)]" />
        </div>
        <div>
          <h2 id="runaround-title" className="text-balance text-[1.75rem] font-bold leading-tight tracking-tight text-foreground sm:text-4xl">Home services, without the runaround.</h2>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted-foreground">
            From routine care to one-off projects, Mercurius coordinates provider matching, scheduling and job updates, so you spend less time chasing contractors.
          </p>
          <ul className="mt-5 space-y-2.5">
            {points.map((point) => (
              <li key={point} className="flex items-center gap-3 text-base font-medium text-foreground">
                <Check aria-hidden="true" className="size-5 shrink-0 text-commitment" />{point}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
