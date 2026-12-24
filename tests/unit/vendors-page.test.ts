// TRACE-202: the /vendors images against their placement record, and the page's claims.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { STANDARD_COMMISSION_LABEL } from "@/lib/commission";
import { PLANNING_IMAGE, TRADESPERSON_IMAGE, VENDORS_CLOSING_IMAGE, VENDORS_HERO_IMAGE } from "@/lib/vendorsPage/imagery";

const read = (path: string) => readFileSync(path, "utf8");
const manifest = JSON.parse(read("docs/imagery/vendors-imagery-manifest.json"));
const files = (image: { src: string; srcSet: string }) => [image.src, ...image.srcSet.split(", ").map((entry) => entry.split(" ")[0])];
const components = ["AsTheMarketplaceGrows", "VendorPortalExample", "VendorsGetStarted", "VendorsHero", "WhatMercuriusHandles"];
const component = (name: string) => read(`src/components/vendors/${name}.tsx`);
const sources = [read("src/app/vendors/page.tsx"), ...components.map(component)].join("\n");
const copy = sources.replace(/^\s*(\/\/|\{\/\*).*$/gm, "");

describe("/vendors images", () => {
  it("exist at every listed size, and every built file is used", () => {
    const used = new Set([VENDORS_HERO_IMAGE.panel, VENDORS_HERO_IMAGE.banner, TRADESPERSON_IMAGE, PLANNING_IMAGE, VENDORS_CLOSING_IMAGE].flatMap(files));
    for (const file of used) expect(existsSync(`public${file}`), file).toBe(true);
    expect(readdirSync("public/images/vendors").map((name) => `/images/vendors/${name}`).sort()).toEqual([...used].sort());
  });

  it("are recorded as generated, with a job, checksum, review state and the alt text in use", () => {
    expect(manifest.assets.map((asset: { key: string }) => asset.key)).toEqual(["hero-vendors", "tradesperson-door", "planning-van", "closing-lawn-pro"]);
    for (const asset of manifest.assets) {
      expect(asset.sourceLibrary).toBe("Higgsfield (AI-generated)");
      expect(asset.jobId).toMatch(/^[0-9a-f-]{36}$/);
      expect(asset.sourceSha256).toMatch(/^[0-9a-f]{64}$/);
      expect(manifest.approvalStatuses).toContain(asset.approvalStatus);
    }
    expect(manifest.assets.map((asset: { altText: string }) => asset.altText)).toEqual([VENDORS_HERO_IMAGE.alt, TRADESPERSON_IMAGE.alt, PLANNING_IMAGE.alt, VENDORS_CLOSING_IMAGE.alt]);
    // The owner kept the first two on 2026-12-24; the two added afterwards wait for review.
    expect(manifest.assets.map((asset: { approvalStatus: string }) => asset.approvalStatus)).toEqual(["approved_by_owner", "approved_by_owner", "pending_owner_review", "pending_owner_review"]);
  });

  it("are captioned as representative images, never as photos", () => {
    expect(copy).not.toMatch(/Representative photo/);
    for (const name of ["VendorsHero", "WhatMercuriusHandles", "AsTheMarketplaceGrows", "VendorsGetStarted"]) expect(component(name)).toContain(">Representative image</figcaption>");
  });
});

describe("/vendors claims and behaviour", () => {
  it("uses the approved headline and subhead, with “your terms” kept together", () => {
    const hero = component("VendorsHero").replace(/<br[^>]*\/>|\{\/\*.*\*\/\}\s*/g, "").replace(/\s+/g, " ");
    expect(hero).toContain('Reach local homeowners, grow on <span className="whitespace-nowrap">your terms.</span>');
    expect(hero).toContain("Showcase your services, choose the jobs that fit your business, and get Mercurius support from setup through job follow-up.");
    expect(hero).toContain("Cape Coral, Fort Myers &amp; greater Lee County");
  });

  it("takes the commission from the shared display constant and never writes the rate", () => {
    expect(STANDARD_COMMISSION_LABEL).toBe("10%");
    expect(component("VendorsHero")).toContain("`${STANDARD_COMMISSION_LABEL} commission`");
    expect(component("VendorsGetStarted")).toContain("${STANDARD_COMMISSION_LABEL} of the service subtotal");
    expect(copy).not.toMatch(/\d% (commission|of the)/);
  });

  it("carries the payout, offer and review terms applicants relied on", () => {
    const text = component("VendorsGetStarted");
    for (const term of [
      "A payout becomes eligible 48 hours after the homeowner confirms the work is complete, unless it is on hold, and is paid in a weekly transfer Mercurius prepares.",
      "The eligible date is not a set transfer date",
      "we offer it to you alone. You have up to four hours to accept or decline.",
      "Mercurius approves your profile before homeowners can see it. Approval doesn’t guarantee jobs.",
      "A valid business license or contractor registration, proof of liability insurance, and a clean background check.",
      "Homeowner booking opens by invitation.",
    ]) expect(text).toContain(term);
  });

  it("writes the growth items as plans without dates, and states the invitation limit beside them", () => {
    const text = component("AsTheMarketplaceGrows");
    expect(text.match(/body: "(Would|Eligible vendors could)/g)).toHaveLength(4);
    expect(text).toContain("These are plans, with no dates set. Today, homeowner booking opens by invitation, so expect few offers at first.");
    expect(text.replace(/^\s*\/\/.*$/gm, "")).not.toMatch(/\b(soon|coming|launch(es|ing)?|20\d\d|next (month|quarter|year))\b/i);
  });

  it("makes no guarantee, vetting, income or testimonial claim", () => {
    expect(copy.replace("Approval doesn’t guarantee jobs.", "")).not.toMatch(/\bvetted\b|\bcertified\b|\bguarantee|\btestimonial|\btrusted\b|\bsteady (work|income)\b|\bmore (jobs|revenue|income)\b/i);
  });

  it("labels the portal preview as illustrative and links to the live directory", () => {
    const text = component("VendorPortalExample");
    expect(text).toContain('aria-label="Example: a matched offer in the vendor portal"');
    expect(text).toContain("Illustrative preview, with made-up details");
    expect(text).toContain('href="/providers"');
  });

  it("runs no script of its own: no client component, animation library, timer or pointer effect", () => {
    expect(sources).not.toMatch(/"use client"|framer-motion|setInterval|onMouseMove/);
  });

  it("stays white: no tinted band, gradient or dark section", () => {
    expect(sources).not.toMatch(/bg-(hero|cream|primary|muted\b(?! px)|cta-section|gradient)|band-cream|text-gradient/);
  });
});
