import { CAPTION, Eyebrow, HEADING_2, LEAD, Photo, SECTION_RULE } from "@/components/home/HomeParts";
import { HOME_REGION_IMAGE } from "@/lib/homePage/imagery";
import { cn } from "@/lib/utils";

// TRACE-215 (Homepage 2.0 B+): "Local by design." The service area is worded as CFG-001 and the
// FAQ state it (record, deviation D-1): no new area and no availability promise. The photograph is
// a real aerial of Cape Coral, credited to its author with links to the source and the licence;
// it shows a place, not coverage.
const { credit } = HOME_REGION_IMAGE;
const creditLink = "font-medium text-foreground underline underline-offset-2";

export function LocalByDesign() {
  return (
    <section aria-labelledby="home-region-title" className="container-wide">
      <div className={cn(SECTION_RULE, "grid gap-5 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1fr)] lg:gap-16")}>
        <div className="lg:pt-6">
          <Eyebrow>Rooted in Southwest Florida</Eyebrow>
          <h2 id="home-region-title" className={cn(HEADING_2, "mt-4")}>Local by design.</h2>
          <p className={cn(LEAD, "mt-2 max-w-lg")}>Mercurius serves Lee County, Florida, including Cape Coral and Fort Myers. Service availability varies by location and provider.</p>
        </div>
        <figure>
          <Photo
            photo={HOME_REGION_IMAGE}
            alt={HOME_REGION_IMAGE.alt}
            sizes="(min-width: 1920px) 881px, (min-width: 1440px) 50vw, (min-width: 1280px) 760px, (min-width: 1024px) 62vw, calc(100vw - 2rem)"
            frame="aspect-[5/2] lg:aspect-[35/12]"
            position="object-[43%_50%] lg:object-center"
          />
          <figcaption className={CAPTION}>
            Photo: <a href={credit.sourceUrl} rel="noopener noreferrer" className={creditLink}>&ldquo;{credit.title}&rdquo;</a> by {credit.author},{" "}
            <a href={credit.licenceUrl} rel="license noopener noreferrer" className={creditLink}>{credit.licence}</a>. Cropped and resized.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
