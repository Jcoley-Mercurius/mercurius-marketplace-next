/* eslint-disable @next/next/no-img-element -- Reviewed, pre-generated WebP crops with their own srcset, as on /services. */
import Link from "next/link";
import { MOSAIC_PHOTOS, type MosaicServiceId } from "@/lib/homeownersPage/imagery";
import { serviceDetailHrefFor } from "@/lib/serviceDetail/routes";
import { serviceRowHref } from "@/lib/servicesPage/rowAnchor";
import { cn } from "@/lib/utils";

// TRACE-201: the photographic mosaic. Each tile is one link to that service's reviewed page
// (TRACE-206), or to its row on /services when it has none; both carry its early-access (or, for
// an invited account, request) action. From 1024 px the four
// tiles interlock along three parallel diagonals; below that the first two stack and the last two
// share a row with one diagonal between them. `--s` is the horizontal run of a full-height diagonal
// from 1024 px, and twice the run of the half-height ones.
type Tile = { id: MosaicServiceId; label: string; box: string; sizes: string; focus?: string };
const tiles: readonly Tile[] = [
  {
    id: "lawn-mowing", label: "Lawn Care", sizes: "(min-width: 1024px) 32rem, 100vw", focus: "object-[45%_50%]",
    box: "col-span-2 aspect-[16/9] sm:aspect-[5/2] lg:inset-y-0 lg:left-0 lg:w-[40%] lg:[clip-path:polygon(0_0,100%_0,calc(100%-var(--s))_100%,0_100%)]",
  },
  {
    id: "pool-service", label: "Pool Service", sizes: "(min-width: 1024px) 48rem, 100vw", focus: "object-[50%_60%]",
    box: "col-span-2 aspect-[16/9] sm:aspect-[5/2] lg:right-0 lg:top-0 lg:h-[calc(50%-0.3125rem)] lg:w-[calc(60%+var(--s)/2-0.625rem)] lg:[clip-path:polygon(calc(var(--s)/2)_0,100%_0,100%_100%,0_100%)]",
  },
  {
    id: "house-cleaning", label: "House Cleaning", sizes: "(min-width: 1024px) 27rem, 55vw", focus: "object-[40%_35%]",
    box: "mr-[calc(var(--s)/-4)] aspect-[1/1] [clip-path:polygon(0_0,100%_0,calc(100%-var(--s)/2)_100%,0_100%)] sm:aspect-[3/2] lg:bottom-0 lg:left-[calc(40%-var(--s)+0.625rem)] lg:mr-0 lg:h-[calc(50%-0.3125rem)] lg:w-[calc(30%+var(--s)/2)] lg:[clip-path:polygon(calc(var(--s)/2)_0,100%_0,calc(100%-var(--s)/2)_100%,0_100%)]",
  },
  {
    id: "handyman", label: "Handyman", focus: "object-[55%_35%]", sizes: "(min-width: 1024px) 27rem, 55vw",
    box: "ml-[calc(var(--s)/-4)] aspect-[1/1] [clip-path:polygon(calc(var(--s)/2)_0,100%_0,100%_100%,0_100%)] sm:aspect-[3/2] lg:bottom-0 lg:right-0 lg:ml-0 lg:h-[calc(50%-0.3125rem)] lg:w-[calc(30%+var(--s)-1.25rem)]",
  },
];

export function ServiceMosaic() {
  return (
    <section aria-labelledby="featured-services-title" className="bg-background py-6 md:py-8">
      <div className="container-wide">
        <h2 id="featured-services-title" className="sr-only">Featured services</h2>
        <ul className="relative grid grid-cols-2 gap-2.5 overflow-hidden rounded-2xl [--s:3rem] sm:[--s:4rem] lg:block lg:h-[27rem] lg:[--s:6rem]">
          {tiles.map(({ id, label, box, sizes, focus }) => {
            const photo = MOSAIC_PHOTOS[id];
            return (
              <li key={id} className={cn("relative lg:absolute lg:aspect-auto", box)}>
                <Link href={serviceDetailHrefFor(id) ?? `/services${serviceRowHref(id)}`} data-mosaic-service={id} className="group absolute inset-0 block overflow-hidden bg-secondary outline-none">
                  <img src={photo.src} srcSet={photo.srcSet} sizes={sizes} width={photo.width} height={photo.height} alt="" loading="lazy" decoding="async"
                    className={cn("absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100", focus)} />
                  <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                  <span aria-hidden="true" className="absolute inset-0 group-focus-visible:shadow-[inset_0_0_0_4px_#fff,inset_0_0_0_8px_#163e2b]" />
                  <span className="absolute bottom-3 left-4 text-lg font-bold tracking-tight text-white group-hover:underline group-hover:underline-offset-4 sm:bottom-4 sm:left-5 sm:text-xl">{label}</span>
                  <span className="sr-only">, view service</span>
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-sm text-muted-foreground">Representative images</p>
      </div>
    </section>
  );
}
