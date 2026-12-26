// TRACE-214 (provisional): photos on /plan-builder, Concept C+. No new image: every placement
// reuses a reviewed file already in the repository. Placement, provenance and owner review status:
// docs/imagery/plan-builder-imagery-manifest.json.
//
// Each photo illustrates a kind of home or service. None is a provider's team, work or results,
// and none says anything about availability. A service without a reviewed photo shows an icon.

import type { HomeSignal } from "@/lib/planBuilderGuide";
import { SERVICES_CLOSING_IMAGE, SERVICES_HERO_IMAGE, categoryPhoto, featuredPhoto, responsive, type ResponsiveImage } from "@/lib/servicesPage/imagery";

export const PLAN_HERO_IMAGE = SERVICES_HERO_IMAGE;

/** The Find a Pro pressure-washing tile (AI-generated, approved for that page; new placement here). */
const pressureWashing = responsive("tile-pressure-washing", "tile", [320, 480, 720], 3 / 2, "find-a-pro");

/** By exact catalog service id. Alt text is empty on the page: the service name beside it names it. */
const SERVICE_PHOTOS: Record<string, ResponsiveImage | null> = {
  "lawn-mowing": featuredPhoto("lawn-mowing"),
  "house-cleaning": featuredPhoto("house-cleaning"),
  "pool-service": featuredPhoto("pool-service"),
  handyman: featuredPhoto("handyman"),
  "pressure-washing": pressureWashing,
  // The HVAC category photo: a room with a wall air-conditioning unit.
  "ac-maintenance": categoryPhoto("hvac-mechanical"),
};

export function servicePhoto(serviceId: string): ResponsiveImage | null {
  return Object.hasOwn(SERVICE_PHOTOS, serviceId) ? SERVICE_PHOTOS[serviceId] : null;
}

/** The four pictured "About your home" details. The other three are plain choices. */
export const SIGNAL_PHOTOS: Partial<Record<HomeSignal, ResponsiveImage>> = {
  lawn: categoryPhoto("lawn-landscape")!,
  pool: featuredPhoto("pool-service"),
  indoor: categoryPhoto("cleaning")!,
  outdoor: SERVICES_CLOSING_IMAGE.banner,
};

export const BENEFIT_PHOTOS = {
  routine: featuredPhoto("lawn-mowing"),
  projects: pressureWashing,
  costs: categoryPhoto("cleaning")!,
} as const;
