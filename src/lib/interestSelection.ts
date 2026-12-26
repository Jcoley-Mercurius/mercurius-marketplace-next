// TRACE-103 / TRACE-209: the one set of rules for choosing early-access service interests.
// Both presentations of the picker (the account card and the public photo-led form) call
// these, so "still exploring" and service choices stay mutually exclusive in the same way
// and neither presentation keeps a second copy of the selection.

export type InterestService = { id: string; name: string; categoryId: string };
export type InterestCategory = { id: string; name: string };
export type InterestGroup = { category: InterestCategory; services: InterestService[] };
export type InterestChoice = { serviceIds: string[]; stillExploring: boolean };

/** Catalog services under their categories, in catalog order. Services whose category is not
 *  in the read fall under "Other services"; a category with no service is left out. */
export function groupInterestServices(categories: readonly InterestCategory[], services: readonly InterestService[]): InterestGroup[] {
  const all = [...categories];
  const known = new Set(all.map((category) => category.id));
  if (services.some((service) => !known.has(service.categoryId))) all.push({ id: "", name: "Other services" });
  return all
    .map((category) => ({ category, services: services.filter((service) => (known.has(service.categoryId) ? service.categoryId : "") === category.id) }))
    .filter((group) => group.services.length > 0);
}

/** Choosing or removing a service. Choosing any service always clears "still exploring". */
export function chooseService(selected: readonly string[], serviceId: string, checked: boolean): InterestChoice {
  return {
    serviceIds: checked ? [...new Set([...selected, serviceId])] : selected.filter((item) => item !== serviceId),
    stillExploring: false,
  };
}

/** Choosing "still exploring" clears every service; clearing it leaves the services as they were. */
export function chooseStillExploring(selected: readonly string[], checked: boolean): InterestChoice {
  return { serviceIds: checked ? [] : [...selected], stillExploring: checked };
}

/** Groups narrowed to services whose own name or category name contains the search text.
 *  Display only: it never changes what is selected. An empty search returns every group. */
export function filterInterestGroups(groups: readonly InterestGroup[], search: string): InterestGroup[] {
  const needle = search.trim().toLowerCase();
  if (!needle) return [...groups];
  return groups
    .map((group) => group.category.name.toLowerCase().includes(needle)
      ? group
      : { category: group.category, services: group.services.filter((service) => service.name.toLowerCase().includes(needle)) })
    .filter((group) => group.services.length > 0);
}
