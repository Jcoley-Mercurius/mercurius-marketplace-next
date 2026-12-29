import { ArrowLink, CAPTION, Eyebrow, HEADING_2, LEAD, Photo, SECTION_RULE } from "@/components/home/HomeParts";
import { SpotlightProviders } from "@/components/home/SpotlightProviders";
import { HOME_PROFESSIONALS_IMAGE } from "@/lib/homePage/imagery";
import { cn } from "@/lib/utils";

// TRACE-215 (Homepage 2.0 B+): "Meet the people behind the work." The heading, the directory link
// and the photo are in the initial HTML; the listed businesses load in the browser under the
// existing selection (SpotlightProviders). The photo is generated and captioned as not a listed
// provider, and sits in its own figure, apart from every business name.
export function LocalProfessionals() {
  return (
    <section aria-labelledby="home-professionals-title" className="container-wide">
      <div className={SECTION_RULE}>
        <div className="lg:flex lg:items-end lg:justify-between lg:gap-10">
          <div>
            <Eyebrow>Discover local businesses</Eyebrow>
            <h2 id="home-professionals-title" className={cn(HEADING_2, "mt-4")}>Meet the people behind the work.</h2>
            <p className={cn(LEAD, "mt-2 max-w-3xl")}>Find local businesses, explore their service profiles, and learn more about what they offer.</p>
          </div>
          <ArrowLink href="/providers" className="mt-1 lg:mb-1 lg:mt-0 lg:shrink-0">Find a Pro</ArrowLink>
        </div>
        <div className="mt-4 grid gap-6 lg:mt-8 lg:grid-cols-[minmax(0,0.55fr)_minmax(0,1fr)] lg:gap-11">
          <figure>
            <Photo
              photo={HOME_PROFESSIONALS_IMAGE}
              alt={HOME_PROFESSIONALS_IMAGE.alt}
              sizes="(min-width: 1920px) 554px, (min-width: 1440px) 32vw, (min-width: 1280px) 440px, (min-width: 1024px) 34vw, calc(100vw - 2rem)"
              frame="aspect-[23/10] lg:aspect-[3/2]"
              position="object-[55%_13%] lg:object-[55%_50%]"
            />
            <figcaption className={CAPTION}>Representative image; not a listed provider.</figcaption>
          </figure>
          <SpotlightProviders />
        </div>
      </div>
    </section>
  );
}
