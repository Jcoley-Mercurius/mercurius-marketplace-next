// TRACE-161, TRACE-198: stable in-page anchors for the /services catalog. The URL fragment names
// what the catalog shows: the category directory (`#all-services`), one category
// (`#category-<id>`) or one service's row (`#service-<id>`). Each is a plain anchor in the initial
// HTML; with scripts, the catalog also opens the category that holds a row and moves focus.

const SERVICE_PREFIX = "service-";
const CATEGORY_PREFIX = "category-";
const ID = /^[a-z0-9][a-z0-9-]{0,63}$/;

/** The "All home services" heading; the hero's secondary action jumps here. */
export const ALL_SERVICES_ANCHOR = "all-services";
export const ALL_SERVICES_HREF = `#${ALL_SERVICES_ANCHOR}` as const;

/** The element id of a service's catalog row, from its catalog id. */
export const serviceRowAnchor = (serviceId: string) => `${SERVICE_PREFIX}${serviceId}`;

/** The in-page link to a service's catalog row. */
export const serviceRowHref = (serviceId: string) => `#${serviceRowAnchor(serviceId)}` as const;

/** The element id of a category's service list, from its catalog id. */
export const categoryAnchor = (categoryId: string) => `${CATEGORY_PREFIX}${categoryId}`;

/** The in-page link to a category's service list. */
export const categoryHref = (categoryId: string) => `#${categoryAnchor(categoryId)}` as const;

export type CatalogTarget = { kind: "directory" } | { kind: "category"; id: string } | { kind: "service"; id: string };

/** What a URL fragment asks the catalog to show, or null for a fragment that is not the catalog's. */
export function catalogTargetFromHash(hash: string): CatalogTarget | null {
  const fragment = hash.startsWith("#") ? hash.slice(1) : hash;
  if (fragment === "" || fragment === ALL_SERVICES_ANCHOR) return { kind: "directory" };
  for (const [prefix, kind] of [[SERVICE_PREFIX, "service"], [CATEGORY_PREFIX, "category"]] as const) {
    if (!fragment.startsWith(prefix)) continue;
    const id = fragment.slice(prefix.length);
    return ID.test(id) ? { kind, id } : null;
  }
  return null;
}

/** Window event the catalog listens for; its detail is the fragment to open. */
export const OPEN_CATALOG_EVENT = "mercurius:open-catalog";

/**
 * Records the fragment in the address bar (a new history entry, as a plain anchor would) and asks
 * the catalog to open it. Dispatched even when the fragment is unchanged, so activating the same
 * link again still scrolls and focuses. `pushState` rather than a native jump, because Next.js
 * cannot return to a history entry it did not record.
 */
export function openCatalogHref(href: `#${string}`) {
  if (window.location.hash !== href) window.history.pushState(null, "", href);
  window.dispatchEvent(new CustomEvent<string>(OPEN_CATALOG_EVENT, { detail: href }));
}
