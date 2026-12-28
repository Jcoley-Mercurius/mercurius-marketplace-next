// TRACE-219: the approved photo pools for the account-entry pages. One photo is chosen per
// visit from the pool for the page's own audience (the route decides it, never the email
// typed, an account, a role or a session). Sources, crops and approvals:
// docs/imagery/auth-imagery-manifest.json.

export type EntryAudience = "homeowner" | "vendor";

export type EntryPhoto = {
  key: string;
  src: string;
  srcSet: string;
  /** Where the 3:2 source is anchored inside the 507:330 frame. */
  objectPosition: string;
};

/** The frame the boards draw; the page reserves this box whether or not a photo loads. */
export const ENTRY_PHOTO_FRAME = { width: 507, height: 330 } as const;

function photo(key: string, base: string, widths: number[], fallbackWidth: number, objectPosition = "50% 50%"): EntryPhoto {
  return {
    key,
    src: `${base}-${fallbackWidth}.webp`,
    srcSet: widths.map((width) => `${base}-${width}.webp ${width}w`).join(", "),
    objectPosition,
  };
}

export const ENTRY_PHOTOS: Record<EntryAudience, readonly EntryPhoto[]> = {
  homeowner: [
    photo("home-neighborhood", "/images/homeowners/hero-homeowners-panel", [720, 1080], 1080, "55% 45%"),
    photo("home-entryway", "/images/auth/home-entryway", [640, 1080], 1080),
    photo("home-lanai", "/images/home/managed-experience-full", [480, 768, 1080], 1080, "55% 50%"),
    photo("home-welcome", "/images/auth/home-welcome", [640, 1080], 1080, "50% 35%"),
    photo("home-landscape", "/images/homeowners/landscape-lawn-half", [480, 720, 960], 960),
  ],
  vendor: [
    photo("vendor-team", "/images/vendors/hero-vendors-panel", [640, 960, 1280], 960, "50% 40%"),
    photo("vendor-handyman", "/images/auth/vendor-handyman", [640, 1080], 1080, "50% 35%"),
    photo("vendor-lawn", "/images/auth/vendor-lawn", [640, 1080], 1080),
    photo("vendor-professional", "/images/auth/vendor-professional", [640, 1080], 1080, "50% 35%"),
    photo("vendor-partners", "/images/auth/vendor-partners", [640, 1080], 1080, "50% 35%"),
  ],
};

/** Maps a random number in [0, 1) to one photo of the pool. */
export function pickEntryPhoto(audience: EntryAudience, random: number): EntryPhoto {
  const pool = ENTRY_PHOTOS[audience];
  const draw = Number.isFinite(random) ? random : 0;
  const index = Math.min(pool.length - 1, Math.max(0, Math.floor(draw * pool.length)));
  return pool[index];
}
