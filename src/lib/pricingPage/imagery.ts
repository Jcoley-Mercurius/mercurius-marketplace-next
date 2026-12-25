import { LANDSCAPE_PAIR, type Photo } from "@/lib/homeownersPage/imagery";

/**
 * The /pricing hero image (TRACE-203). It reuses the "landscape-lawn" crops built for /homeowners
 * (docs/imagery/homeowners-imagery-manifest.json): an AI-generated image, not a photograph of a real
 * home, customer, provider or job, captioned "Representative image". The owner approved it for its
 * /homeowners placement; this placement is pending the owner's review (record D-1). Set this to
 * null for the approved no-image hero: the layout, the tests and the page still hold.
 */
export const PRICING_HERO_IMAGE: Photo | null = LANDSCAPE_PAIR[1];
