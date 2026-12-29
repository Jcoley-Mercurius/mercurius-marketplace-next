import { ClipboardCheck, House, Tag } from "lucide-react";
import { ArrowLink, CAPTION, Eyebrow, HEADING_2, LEAD, Photo, SECTION_RULE } from "@/components/home/HomeParts";
import { HOME_MANAGED_IMAGE } from "@/lib/homePage/imagery";
import { cn } from "@/lib/utils";

// TRACE-215 (Homepage 2.0 B+): "More than finding a pro." Three short rows on discovery, scope and
// pricing, and the managed workflow admitted homeowners use. /how-it-works owns the process itself.
const rows = [
  { icon: House, title: "Discover what you need", detail: "Explore services and local business profiles." },
  { icon: Tag, title: "Understand the work", detail: "Review published pricing or scope-specific quotes." },
  { icon: ClipboardCheck, title: "Coordinate and document", detail: "Admitted homeowners can access the managed service workflow." },
];

export function ManagedDifference() {
  return (
    <section aria-labelledby="home-difference-title" className="container-wide">
      {/* Read in this order on every screen: heading, photo, rows. From 1024 px the photo sits left of both. */}
      <div className={cn(SECTION_RULE, "grid gap-6 lg:grid-cols-[minmax(0,0.72fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-16 lg:gap-y-5")}>
        <div className="lg:col-start-2">
          <Eyebrow>The Mercurius difference</Eyebrow>
          <h2 id="home-difference-title" className={cn(HEADING_2, "mt-4")}>More than finding a pro.</h2>
          <p className={cn(LEAD, "mt-2")}>A marketplace that brings local discovery, clear scope, and coordinated service into one experience.</p>
        </div>
        <figure className="lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <Photo
            photo={HOME_MANAGED_IMAGE}
            alt={HOME_MANAGED_IMAGE.alt}
            sizes="(min-width: 1920px) 646px, (min-width: 1440px) 37vw, (min-width: 1280px) 540px, (min-width: 1024px) 44vw, calc(100vw - 2rem)"
            frame="aspect-[9/5] lg:aspect-[10/7]"
            position="object-center lg:object-[55%_50%]"
          />
          <figcaption className={CAPTION}>Representative imagery</figcaption>
        </figure>
        <div className="lg:col-start-2">
          <ul className="border-t border-border">
            {rows.map(({ icon: Icon, title, detail }) => (
              <li key={title} className="flex items-start gap-4 border-b border-border py-4 lg:py-[1.125rem]">
                <Icon aria-hidden="true" className="mt-0.5 size-7 shrink-0 text-commitment" strokeWidth={1.5} />
                <span>
                  <span className="block text-lg font-semibold leading-6 text-foreground">{title}</span>
                  <span className="block text-[0.9375rem] leading-6 text-muted-foreground">{detail}</span>
                </span>
              </li>
            ))}
          </ul>
          <ArrowLink href="/how-it-works" className="mt-3 lg:mt-5">See how Mercurius works</ArrowLink>
        </div>
      </div>
    </section>
  );
}
