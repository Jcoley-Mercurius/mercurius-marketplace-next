import { responsive, type ResponsiveImage } from "@/lib/servicesPage/imagery";

/**
 * Images for /vendors (TRACE-202). All four were generated with Higgsfield; none is a photograph
 * of a real person, business, home or job. Provenance and review
 * state: docs/imagery/vendors-imagery-manifest.json. The files are built by
 * scripts/build-services-page-imagery.mjs --set=vendors. They illustrate a kind of local service
 * business; they are never a Mercurius provider, a provider's team or completed work.
 */
export type Photo = ResponsiveImage & { alt: string };
const image = (key: string, crop: string, widths: readonly number[], ratio: number) => responsive(key, crop, widths, ratio, "vendors");

export const VENDORS_HERO_IMAGE = {
  alt: "Two service professionals in work shirts reviewing a clipboard beside a white work van in the driveway of a stucco home with palm trees.",
  /** 5:4, beside the headline from 1024 px. */
  panel: image("hero-vendors", "panel", [640, 960, 1280, 1560], 5 / 4),
  /** 3:2, below the headline and actions on smaller screens. */
  banner: image("hero-vendors", "banner", [640, 960, 1280], 3 / 2),
} as const;

export const TRADESPERSON_IMAGE: Photo = {
  alt: "A tradesperson in a cap and tool belt fitting a handle to the front door of a stucco home.",
  ...image("tradesperson-door", "split", [640, 960, 1280, 1872], 3 / 2),
};

/** Illustrates planning a day. Never presented as a Mercurius screen or a planned tool. */
export const PLANNING_IMAGE: Photo = {
  alt: "A service professional in a navy polo sitting in the doorway of a work van, planning on a tablet, with tool bins beside her.",
  ...image("planning-van", "split", [640, 960, 1280, 1872], 3 / 2),
};

export const VENDORS_CLOSING_IMAGE: Photo = {
  alt: "A lawn-care professional in a green shirt and cap edging a lawn with a string trimmer in front of a white home with a tile roof and palm trees.",
  ...image("closing-lawn-pro", "wide", [640, 960, 1280, 1872], 2),
};
