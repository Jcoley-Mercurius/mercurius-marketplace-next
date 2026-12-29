import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ArrowLink, CAPTION, Eyebrow, HEADING_2, LEAD, Photo } from "@/components/home/HomeParts";
import type { HomeServiceTile } from "@/lib/homePage/services";
import type { FeaturedPhotoKey } from "@/lib/servicesPage/imagery";
import { cn } from "@/lib/utils";

// TRACE-215 (Homepage 2.0 B+): "What does your home need?". The tiles are the /services featured
// services (TRACE-161, TRACE-205), named as the catalog names them and linked where that page
// links them. With all four, the wide layout is the approved mosaic: lawn on the left, cleaning
// and pool side by side, handyman as a horizontal tile under them. With fewer, an even grid; with
// none, the heading and the link to the full catalog remain. No tile states a price or supply.
type Placement = { item: string; link: string; frame: string; position: string; sizes: string; note?: string };

const HALF = "(min-width: 1024px) 0px, (min-width: 340px) calc((100vw - 2.75rem) / 2 * 1.13), calc(100vw - 2rem)";
const MOSAIC: Record<FeaturedPhotoKey, Placement> = {
  "lawn-mowing": {
    item: "lg:row-span-2", link: "lg:flex lg:h-full lg:flex-col", frame: "aspect-[2/1] min-[340px]:aspect-[4/3] lg:aspect-auto lg:min-h-0 lg:flex-1", position: "object-center lg:object-[42%_50%]",
    sizes: "(min-width: 1920px) 580px, (min-width: 1440px) 33vw, (min-width: 1280px) 510px, (min-width: 1024px) 41vw, (min-width: 340px) calc((100vw - 2.75rem) / 2 * 1.13), calc(100vw - 2rem)",
  },
  "house-cleaning": {
    item: "", link: "", frame: "aspect-[2/1] min-[340px]:aspect-[4/3] lg:aspect-[21/10]", position: "object-center lg:object-[51%_25%]",
    sizes: HALF.replace("0px", "31vw"),
  },
  "pool-service": {
    item: "", link: "", frame: "aspect-[2/1] min-[340px]:aspect-[4/3] lg:aspect-[21/10]", position: "object-center lg:object-[50%_35%]",
    sizes: HALF.replace("0px", "31vw"),
  },
  handyman: {
    item: "lg:col-span-2", link: "lg:grid lg:grid-cols-[minmax(0,0.36fr)_minmax(0,1fr)] lg:items-center lg:gap-5",
    frame: "aspect-[2/1] min-[340px]:aspect-[4/3] lg:aspect-[19/10]", position: "object-center lg:object-[50%_47%]",
    sizes: HALF.replace("0px", "23vw"), note: "Repairs and projects",
  },
};
const EVEN: Placement = {
  item: "", link: "", frame: "aspect-[2/1] min-[340px]:aspect-[4/3]", position: "object-center",
  sizes: "(min-width: 1920px) 590px, (min-width: 1440px) 34vw, (min-width: 1280px) 440px, (min-width: 1024px) 36vw, (min-width: 340px) calc((100vw - 2.75rem) / 2 * 1.13), calc(100vw - 2rem)",
};

export function ServiceMosaic({ tiles }: { tiles: HomeServiceTile[] }) {
  const mosaic = tiles.length === 4;
  return (
    <section aria-labelledby="home-services-title" className="container-wide">
      <div className="py-10 sm:py-12 lg:py-14">
        <div className="lg:flex lg:items-end lg:justify-between lg:gap-10">
          <div>
            <Eyebrow>Explore services</Eyebrow>
            <h2 id="home-services-title" className={cn(HEADING_2, "mt-4")}>What does your home need?</h2>
            <p className={cn(LEAD, "mt-2 max-w-3xl")}>From everyday upkeep to one-time projects, explore services that fit your home.</p>
          </div>
          <ArrowLink href="/services" className="mt-1 lg:mb-1 lg:mt-0 lg:shrink-0">Browse all services</ArrowLink>
        </div>

        {tiles.length > 0 && (
          <ul
            data-home-services={mosaic ? "mosaic" : "grid"}
            className={cn(
              "mt-4 grid grid-cols-1 gap-x-3 gap-y-5 min-[340px]:grid-cols-2 sm:gap-x-4 lg:mt-8 lg:gap-x-[1.125rem]",
              mosaic ? "lg:grid-cols-[minmax(0,0.58fr)_minmax(0,0.5fr)_minmax(0,0.5fr)] lg:gap-y-4" : "lg:grid-cols-3",
            )}
          >
            {tiles.map((tile) => {
              const place = mosaic ? MOSAIC[tile.id] : EVEN;
              return (
                <li key={tile.id} className={place.item}>
                  <Link href={tile.href} data-home-service={tile.id} className={cn("group block rounded-2xl", place.link)}>
                    <Photo photo={tile.photo} alt="" sizes={place.sizes} frame={place.frame} position={place.position} />
                    <span className="mt-2.5 flex items-center justify-between gap-2 lg:mt-3">
                      <span className="min-w-0">
                        <span className="block text-base font-semibold leading-6 text-foreground [overflow-wrap:anywhere] group-hover:underline group-hover:underline-offset-4 sm:text-lg lg:text-xl">{tile.name}</span>
                        {place.note && <span className="hidden text-[0.9375rem] leading-6 text-muted-foreground lg:block">{place.note}</span>}
                      </span>
                      <ArrowRight aria-hidden="true" className="size-5 shrink-0 text-commitment transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        {tiles.length > 0
          ? <p className={cn(CAPTION, "mt-4")}>Representative imagery. Service availability varies by area and provider.</p>
          : <p className={cn(LEAD, "mt-6")}>Service availability varies by area and provider. The Services page lists the full catalog.</p>}
      </div>
    </section>
  );
}
