// TRACE-156 PROTOTYPE: content guidance for a provider's own profile. Not used by any live
// route. It reads the same public profile model a homeowner's page is built from and lists
// content that is missing, with the existing editor section where it is added. It is guidance
// only: it has no score, changes nothing about whether a profile is listed or activated, and
// never comments on verification, which Mercurius decides separately.
import type { ProfileData } from "@/lib/providerProfile/model";

export type AttentionGroup = "photos" | "services" | "about";

export type AttentionItem = {
  key: string;
  group: AttentionGroup;
  title: string;
  detail: string;
  /** The existing editor page and section that already handles this content. */
  editor: { label: string; href: string };
};

export const ATTENTION_GROUPS: Record<AttentionGroup, string> = {
  photos: "Photos of your work",
  services: "Services and prices",
  about: "About your business",
};

const EDITORS = {
  photos: { label: "Open your photos", href: "/vendor/profile#profile-media" },
  prices: { label: "Open services and prices", href: "/vendor/packages" },
  bio: { label: "Open your description", href: "/vendor/profile#bio" },
  years: { label: "Open years of experience", href: "/vendor/profile#years" },
  location: { label: "Open your location", href: "/vendor/profile#location" },
} as const;

// Zero is how a blank experience figure is stored, so only a figure above zero counts.
const statedYears = (years: number | null) => (typeof years === "number" && years > 0 ? years : null);
const blank = (value: string | null | undefined) => !value?.trim();
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * What a provider could add, in a fixed order. An unreadable part of the profile yields no item
 * for that part: a failed read is not missing content.
 */
export function profileAttention(data: ProfileData): AttentionItem[] {
  const items: AttentionItem[] = [];
  const serviceIds = new Set(data.packages.filter((item) => item.is_active).map((item) => item.service_id));

  if (data.mediaStatus !== "unavailable") {
    const photos = data.media;
    if (!photos.length) {
      items.push({ key: "photos-none", group: "photos", title: "Add photos of your own work",
        detail: "Your profile has no photos yet. Homeowners see your logo only.", editor: EDITORS.photos });
    } else {
      const uncaptioned = photos.filter((photo) => blank(photo.caption)).length;
      if (uncaptioned) items.push({ key: "photos-captions", group: "photos",
        title: `Add a caption to ${count(uncaptioned, "photo", "photos")}`,
        detail: "A caption says what the photo shows. Without one it is described only as a work example.", editor: EDITORS.photos });
      const general = photos.filter((photo) => !photo.service_ids?.length).length;
      if (general && serviceIds.size > 1) items.push({ key: "photos-services", group: "photos",
        title: `${count(general, "photo is", "photos are")} not linked to a service`,
        detail: "If a photo shows one of your services, link it so it appears when a homeowner picks that service. Photos of the business in general can stay as they are.", editor: EDITORS.photos });
      if (photos.length >= 2 && !photos.some((photo) => photo.pair_id)) items.push({ key: "photos-pairs", group: "photos",
        title: "Pair a before and after, if you have one",
        detail: "Two photos of the same job can be shown together as a before and after project. Only pair photos of the same job.", editor: EDITORS.photos });
    }
  }

  if (data.offersStatus !== "unavailable") {
    const undescribed = data.packages.filter((item) => item.is_active && item.pricing_mode !== "fixed" && blank(item.description));
    if (undescribed.length) items.push({ key: "quotes-scope", group: "services",
      title: `Describe ${count(undescribed.length, "quoted service", "quoted services")}`,
      detail: `Say what the quote covers for ${undescribed.map((item) => item.name).join(", ")}. Homeowners see only the name today.`, editor: EDITORS.prices });
  }

  if (blank(data.provider.bio)) items.push({ key: "about-bio", group: "about", title: "Add a description of your business",
    detail: "A few sentences about who you are and the work you do.", editor: EDITORS.bio });
  if (data.business && statedYears(data.business.yearsExperience) === null) items.push({ key: "about-years", group: "about",
    title: "Add your years of experience", detail: "Nothing is shown about experience until you add it.", editor: EDITORS.years });
  if (blank(data.provider.location)) items.push({ key: "about-location", group: "about", title: "Add where your business is based",
    detail: "Shown as “Based in …” on your card and profile.", editor: EDITORS.location });

  return items;
}
