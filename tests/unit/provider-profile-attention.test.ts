import { describe, expect, it } from "vitest";
import { PROFILE_SCENARIOS } from "@/components/mds/profiles/profileFixtures";
import { profileAttention } from "@/lib/providerProfile/attention";
import type { ProfileData } from "@/lib/providerProfile/model";

const base = PROFILE_SCENARIOS.find((item) => item.slug === "palmetto-exterior-care")!.data;
const business = (yearsExperience: number | null) => ({ yearsExperience, ourPromise: null, verifiedSpecialty: null, videoUrl: null, completedJobs: null });
const keys = (data: ProfileData) => profileAttention(data).map((item) => item.key);

describe("profile needs attention prototype (TRACE-156)", () => {
  it("asks for photos, a description, experience and location when they are missing", () => {
    const data = { ...base, media: [], provider: { ...base.provider, bio: " ", location: null }, business: business(0) };
    expect(keys(data)).toEqual(expect.arrayContaining(["photos-none", "about-bio", "about-years", "about-location"]));
    expect(keys(data)).not.toContain("photos-captions");
  });

  it("counts uncaptioned and unlinked photos and suggests a pair only when none exists", () => {
    const media = base.media.map((photo, index) => ({ ...photo, caption: index === 0 ? null : "Synthetic caption", service_ids: [] }));
    const items = profileAttention({ ...base, media });
    expect(items.find((item) => item.key === "photos-captions")?.title).toBe("Add a caption to 1 photo");
    expect(items.find((item) => item.key === "photos-services")?.title).toBe(`${media.length} photos are not linked to a service`);
    expect(items.some((item) => item.key === "photos-pairs")).toBe(true);
    const paired = media.map((photo, index) => index < 2 ? { ...photo, pair_id: "p", pair_role: index ? "after" as const : "before" as const } : photo);
    expect(keys({ ...base, media: paired })).not.toContain("photos-pairs");
  });

  it("names quoted services that have no description and ignores fixed prices and inactive offers", () => {
    const packages = base.packages.map((item) => ({ ...item, description: null }));
    const quoted = packages.filter((item) => item.is_active && item.pricing_mode !== "fixed");
    const item = profileAttention({ ...base, packages }).find((entry) => entry.key === "quotes-scope");
    expect(quoted.length).toBeGreaterThan(0);
    for (const offer of quoted) expect(item?.detail).toContain(offer.name);
    expect(keys({ ...base, packages: packages.map((offer) => ({ ...offer, is_active: false })) })).not.toContain("quotes-scope");
  });

  it("treats an unreadable gallery or offer read as unknown, not missing", () => {
    const data = { ...base, media: [], mediaStatus: "unavailable" as const, offersStatus: "unavailable" as const,
      packages: base.packages.map((item) => ({ ...item, description: null })) };
    expect(keys(data).filter((key) => key.startsWith("photos-") || key === "quotes-scope")).toEqual([]);
  });

  it("links only to existing editor sections and never mentions scores, listing or verification", () => {
    const items = profileAttention({ ...base, media: [], provider: { ...base.provider, bio: null, location: null }, business: business(null),
      packages: base.packages.map((item) => ({ ...item, description: null })) });
    for (const item of items) {
      expect(item.editor.href).toMatch(/^\/vendor\/(profile#(profile-media|bio|years|location)|packages)$/);
      expect(`${item.title} ${item.detail}`).not.toMatch(/score|point|%|verif|licen|insur|badge|activ|eligib/i);
    }
  });
});
