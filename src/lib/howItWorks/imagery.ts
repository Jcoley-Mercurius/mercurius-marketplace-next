import { responsive } from "@/lib/servicesPage/imagery";

/**
 * Representative photos for /how-it-works and the /vendors walkthrough (TRACE-200). Source,
 * licence and approval status: docs/imagery/how-it-works-imagery-manifest.json. They illustrate a
 * kind of home or job; they are never a provider's team or completed work.
 */
export const HOW_IT_WORKS_HERO_IMAGE = {
  alt: "A quiet residential street with tile-roofed homes, paver driveways, palm trees and trimmed lawns under a blue sky.",
  /** 3:2, beside the introduction from 1024 px. */
  panel: responsive("hero-street", "panel", [720, 1080, 1440], 3 / 2, "how-it-works"),
  /** 2:1, below the introduction and actions on smaller screens. */
  banner: responsive("hero-street", "banner", [640, 960, 1280], 2, "how-it-works"),
} as const;

/** From the /services photo set. */
export const EXAMPLE_JOB_IMAGE = {
  alt: "Hands taping a seam in a drywall repair.",
  ...responsive("category-repairs-trades", "card", [400, 640, 960], 3 / 2),
} as const;

/** From the provider-profile photo set. */
export const PROVIDER_WALKTHROUGH_IMAGE = {
  alt: "A technician with a backpack sprayer treating shrubs beside a light stucco house.",
  ...responsive("pest-control", "wide", [480, 720, 960], 16 / 9, "services"),
} as const;
