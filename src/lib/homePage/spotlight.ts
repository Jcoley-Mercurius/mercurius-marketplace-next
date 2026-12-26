// TRACE-215: which businesses the home page lists under "Explore provider profiles". The rule is
// the existing one and is not changed here: active placements, newest first, at most four
// (read by the component), shown only while the business is in the public listing (TRACE-104).
// There is no refill, re-ranking or substitute when a placement's business is not listed.

export const SPOTLIGHT_LIMIT = 4;

export type SpotlightRow = { featureId: string; id: string; name: string; logoUrl: string | null };

const record = (value: unknown) => (typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {});
const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/**
 * Placements in the order read, each matched to its public listing. Returns null when either read
 * is not a list, so the caller shows the "could not be confirmed" state instead of an empty one.
 */
export function spotlightRows(placements: unknown, listings: unknown): SpotlightRow[] | null {
  if (!Array.isArray(placements) || !Array.isArray(listings)) return null;
  const listed = new Map<string, { name: string; logoUrl: string | null }>();
  for (const item of listings) {
    const row = record(item);
    const id = text(row.id);
    const name = text(row.name);
    if (id && name) listed.set(id, { name, logoUrl: text(row.logo_url) || null });
  }
  const seen = new Set<string>();
  return placements.flatMap((item): SpotlightRow[] => {
    const row = record(item);
    const id = text(row.contractor_id);
    const provider = listed.get(id);
    if (!provider || seen.has(id)) return [];
    seen.add(id);
    return [{ featureId: text(row.id) || id, id, ...provider }];
  }).slice(0, SPOTLIGHT_LIMIT);
}

/** Up to two letters for a business with no logo, or whose logo did not load. */
export function providerInitials(name: string): string {
  const letters = name.split(/\s+/).map((word) => word.replace(/[^\p{L}\p{N}]/gu, "").charAt(0)).filter(Boolean);
  return letters.slice(0, 2).join("").toUpperCase() || "•";
}
