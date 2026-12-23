// TRACE-200: the walkthrough photos against their provenance records, and the public terms the
// walkthroughs repeat against the pages that hold them.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { STANDARD_COMMISSION_LABEL } from "@/lib/commission";
import { EXAMPLE_JOB_IMAGE, HOW_IT_WORKS_HERO_IMAGE, PROVIDER_WALKTHROUGH_IMAGE } from "@/lib/howItWorks/imagery";

const read = (path: string) => readFileSync(path, "utf8");
const manifest = JSON.parse(read("docs/imagery/how-it-works-imagery-manifest.json"));
const files = (image: { src: string; srcSet: string }) => [image.src, ...image.srcSet.split(", ").map((entry) => entry.split(" ")[0])];
const sources = [
  "src/app/how-it-works/page.tsx", "src/components/vendors/ProviderWalkthrough.tsx",
  ...["ExampleCard", "GoodToKnow", "HowItWorksClosing", "HowItWorksHero", "TodayAndInvited", "Walkthrough"].map((name) => `src/components/how-it-works/${name}.tsx`),
].map(read).join("\n");

describe("walkthrough photos", () => {
  it("exist at every listed size", () => {
    for (const image of [HOW_IT_WORKS_HERO_IMAGE.panel, HOW_IT_WORKS_HERO_IMAGE.banner, EXAMPLE_JOB_IMAGE, PROVIDER_WALKTHROUGH_IMAGE]) {
      for (const file of files(image)) expect(existsSync(`public${file}`), file).toBe(true);
    }
  });

  it("record source, licence and a review state, with the alt text in use", () => {
    expect(manifest.assets).toHaveLength(1);
    const [hero] = manifest.assets;
    expect(hero.altText).toBe(HOW_IT_WORKS_HERO_IMAGE.alt);
    expect(hero.sourcePage).toMatch(/^https:\/\/unsplash\.com\/photos\//);
    expect(hero.licenseUrl).toBe("https://unsplash.com/license");
    expect(hero.sourceSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(manifest.reusedAssets.map((asset: { altText: string }) => asset.altText)).toEqual([EXAMPLE_JOB_IMAGE.alt, PROVIDER_WALKTHROUGH_IMAGE.alt]);
    for (const asset of [...manifest.assets, ...manifest.reusedAssets]) expect(manifest.approvalStatuses).toContain(asset.approvalStatus);
  });

  it("reuse only photos that their own manifest records as approved", () => {
    for (const asset of manifest.reusedAssets) {
      const source = JSON.parse(read(asset.manifest)).assets.find((entry: { key?: string; serviceId?: string }) => (entry.key ?? entry.serviceId) === asset.key);
      expect(source?.approvalStatus, asset.key).toBe("approved_by_owner");
    }
  });
});

describe("walkthrough claims", () => {
  it("make no undefined vetting claim and never call a time a confirmed appointment", () => {
    expect(sources).not.toMatch(/\bvetted\b|background.check|\binsured\b|\bguaranteed (work|satisfaction)/i);
    expect(sources.replace(/^\s*\/\/.*$/gm, "")).not.toMatch(/confirmed appointment/i);
  });

  it("state the published change and cancellation terms", () => {
    const policy = read("src/app/reschedule-policy/page.tsx");
    for (const term of ["48+ Hours Before", "24-48 Hours Before", "A $25 rescheduling fee applies.", "Handled case by case and not guaranteed.", "72+ Hours Before", "24-72 Hours Before", "50% refund."]) expect(policy).toContain(term);
    const summary = read("src/components/how-it-works/GoodToKnow.tsx");
    for (const term of ["48 hours’ notice or more, and $25 between 24 and 48 hours", "case by case and not guaranteed", "72 hours’ notice or more, half between 24 and 72 hours, and none after that"]) expect(summary).toContain(term);
  });

  it("take the provider commission from the shared display constant", () => {
    expect(STANDARD_COMMISSION_LABEL).toBe("10%");
    expect(read("src/components/vendors/ProviderWalkthrough.tsx")).toContain("${STANDARD_COMMISSION_LABEL} of the service subtotal");
  });
});
