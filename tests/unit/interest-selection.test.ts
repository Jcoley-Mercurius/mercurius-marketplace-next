import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { chooseService, chooseStillExploring, filterInterestGroups, groupInterestServices } from "@/lib/interestSelection";
import { EARLY_ACCESS_HERO_IMAGE, SHORTCUT_SERVICE_IDS, isShortcutServiceId, shortcutPhoto } from "@/lib/earlyAccessPage/imagery";
import { FEATURED_PHOTO_KEYS } from "@/lib/servicesPage/imagery";

// TRACE-103 / TRACE-210: the selection rules shared by the account picker and the public
// photo-led picker, and the reviewed images the public page reuses.
const categories = [{ id: "outdoor", name: "Outdoor" }, { id: "indoor", name: "Indoor" }, { id: "empty", name: "Empty" }];
const services = [
  { id: "lawn-mowing", name: "Lawn Care", categoryId: "outdoor" },
  { id: "pest-control", name: "Pest Control", categoryId: "outdoor" },
  { id: "deep-cleaning", name: "Deep Cleaning", categoryId: "indoor" },
  { id: "orphan", name: "Orphan Service", categoryId: "gone" },
];

describe("interest selection rules", () => {
  it("groups in catalog order, drops empty categories and keeps services of an unknown category", () => {
    const groups = groupInterestServices(categories, services);
    expect(groups.map((group) => [group.category.name, group.services.map((service) => service.id)])).toEqual([
      ["Outdoor", ["lawn-mowing", "pest-control"]],
      ["Indoor", ["deep-cleaning"]],
      ["Other services", ["orphan"]],
    ]);
    expect(groupInterestServices([], [])).toEqual([]);
  });

  it("choosing a service clears still exploring and never duplicates an id", () => {
    expect(chooseService(["a"], "b", true)).toEqual({ serviceIds: ["a", "b"], stillExploring: false });
    expect(chooseService(["a", "b"], "b", true)).toEqual({ serviceIds: ["a", "b"], stillExploring: false });
    expect(chooseService(["a", "b"], "a", false)).toEqual({ serviceIds: ["b"], stillExploring: false });
    expect(chooseService([], "a", false)).toEqual({ serviceIds: [], stillExploring: false });
  });

  it("still exploring clears every service; clearing it leaves the services alone", () => {
    expect(chooseStillExploring(["a", "b"], true)).toEqual({ serviceIds: [], stillExploring: true });
    expect(chooseStillExploring(["a"], false)).toEqual({ serviceIds: ["a"], stillExploring: false });
  });

  it("search narrows what is shown by service or category name and returns everything when blank", () => {
    const groups = groupInterestServices(categories, services);
    expect(filterInterestGroups(groups, "  ")).toEqual(groups);
    expect(filterInterestGroups(groups, "CLEAN").map((group) => group.services.map((service) => service.id))).toEqual([["deep-cleaning"]]);
    expect(filterInterestGroups(groups, "outdoor").map((group) => group.services.map((service) => service.id))).toEqual([["lawn-mowing", "pest-control"]]);
    expect(filterInterestGroups(groups, "no such service")).toEqual([]);
    // The catalog groups themselves are never changed by a search.
    expect(groups).toHaveLength(3);
  });
});

describe("early-access imagery", () => {
  const files = (srcSet: string) => srcSet.split(", ").map((entry) => `public${entry.split(" ")[0]}`);

  it("offers the four approved shortcuts, each with a reviewed photo on disk", () => {
    expect([...SHORTCUT_SERVICE_IDS]).toEqual(["lawn-mowing", "pool-service", "house-cleaning", "handyman"]);
    for (const id of SHORTCUT_SERVICE_IDS) {
      expect(FEATURED_PHOTO_KEYS).toContain(id);
      const photo = shortcutPhoto(id);
      expect(photo.width / photo.height).toBeCloseTo(3 / 2, 1);
      for (const file of files(photo.srcSet)) expect(existsSync(file), file).toBe(true);
    }
    expect(isShortcutServiceId("pest-control")).toBe(false);
  });

  it("reuses one hero image with descriptive alt text, and adds no image file of its own", () => {
    expect(EARLY_ACCESS_HERO_IMAGE.alt.length).toBeGreaterThan(40);
    for (const file of files(EARLY_ACCESS_HERO_IMAGE.srcSet)) expect(existsSync(file), file).toBe(true);
    expect(existsSync("public/images/early-access")).toBe(false);
  });

  it("every placement is recorded in the manifest", () => {
    const manifest = JSON.parse(readFileSync("docs/imagery/early-access-imagery-manifest.json", "utf8")) as { placements: { slot: string; files: string }[] };
    expect(manifest.placements.map((placement) => placement.slot)).toEqual(["hero", ...SHORTCUT_SERVICE_IDS]);
    for (const placement of manifest.placements) expect(placement.files).toMatch(/^public\/images\/(homeowners|services-page)\//);
  });

  it("both pickers use the shared rules and the page keeps no static service list", () => {
    for (const file of ["src/components/early-access/ServiceInterestPicker.tsx", "src/components/early-access/PhotoInterestPicker.tsx"]) {
      const source = readFileSync(file, "utf8");
      expect(source, file).toContain("chooseService(");
      expect(source, file).toContain("chooseStillExploring(");
      expect(source, file).toContain("groupInterestServices(");
    }
    const picker = readFileSync("src/components/early-access/PhotoInterestPicker.tsx", "utf8");
    // Labels come from the catalog read: no service name is written into the component.
    expect(picker).not.toMatch(/Lawn Care|Pool Service|House Cleaning|Handyman/);
    const form = readFileSync("src/components/early-access/EarlyAccessForm.tsx", "utf8");
    expect(form).not.toMatch(/posthog|capture\(/i);
  });
});
