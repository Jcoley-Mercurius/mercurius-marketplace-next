// SYNTHETIC review data for the gated /mds/profile-projects prototype. The business, projects,
// titles, captions and images are fictional and drawn inline; nothing here is a provider record.

import { SYNTHETIC_PROJECT_SCENES as scene } from "@/components/mds/profiles/profileFixtures";
import type { ProfileMedia } from "@/lib/providerProfile/model";

export const PROJECT_PROTOTYPE_PROVIDER = "Palmetto Exterior Care (synthetic)";

let order = 0;
const photo = (id: string, image_url: string, caption: string | null, services: string[], pair?: { id: string; role: "before" | "after"; title: string; companion: string }): ProfileMedia => ({
  id, image_url, caption, sort_order: order++, service_ids: services,
  ...(pair ? { pair_id: pair.id, pair_role: pair.role, project_title: pair.title, companion_id: pair.companion } : {}),
});

/** One synthetic gallery. Each service below reads a different amount from it. */
export const PROJECT_PROTOTYPE_MEDIA: ProfileMedia[] = [
  // Pressure washing — complete: a titled pair with both captions, a second pair, and a single photo.
  photo("pw-1", scene.drivewayBefore, "Synthetic caption: driveway with tyre marks and algae before washing.", ["pressure-washing"], { id: "pw-driveway", role: "before", title: "Synthetic project: driveway and front walk", companion: "pw-2" }),
  photo("pw-2", scene.drivewayAfter, "Synthetic caption: same driveway after a surface clean and rinse.", ["pressure-washing"], { id: "pw-driveway", role: "after", title: "Synthetic project: driveway and front walk", companion: "pw-1" }),
  photo("pw-3", scene.patio, "Synthetic caption: paver patio after washing.", ["pressure-washing"]),
  // Window cleaning — partial: a pair with no captions, a pair whose "before" is assigned elsewhere, one single.
  photo("wc-1", scene.screenBefore, null, ["window-cleaning"], { id: "wc-screens", role: "before", title: "Synthetic project: lanai screens", companion: "wc-2" }),
  photo("wc-2", scene.screenAfter, null, ["window-cleaning"], { id: "wc-screens", role: "after", title: "Synthetic project: lanai screens", companion: "wc-1" }),
  photo("wc-3", scene.windowsSide, "Synthetic caption: side windows before cleaning.", ["gutter-guard-install"], { id: "wc-front", role: "before", title: "Synthetic project: front windows", companion: "wc-4" }),
  photo("wc-4", scene.windowsAfter, "Synthetic caption: front picture window after cleaning.", ["window-cleaning"], { id: "wc-front", role: "after", title: "Synthetic project: front windows", companion: "wc-3" }),
  photo("wc-5", scene.windowsFront, null, ["window-cleaning"]),
  // Unassigned photos: the only thing a service with no assignments can show.
  photo("gen-1", scene.vanAndYard, "Synthetic caption: a finished yard.", []),
  photo("gen-2", scene.crew, null, []),
];

export const PROJECT_PROTOTYPE_CASES = [
  { id: "complete", serviceId: "pressure-washing", serviceName: "Pressure washing", label: "Complete", note: "A titled before/after pair with captions on both photos, plus one more photo assigned to the service." },
  { id: "partial", serviceId: "window-cleaning", serviceName: "Window cleaning", label: "Partial", note: "One pair has no captions, so no description is shown. One pair's “before” photo is assigned to a different service, so only the “after” appears. One photo has no caption." },
  { id: "sparse", serviceId: "gutter-cleaning", serviceName: "Gutter cleaning", label: "Sparse", note: "Nothing is assigned to this service. The provider's unassigned photos are shown under a general label, and the illustrative stock photo stays in its own panel." },
] as const;
