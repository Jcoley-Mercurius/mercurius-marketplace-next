import { describe, expect, it } from "vitest";
import {
  FALLBACK_IMAGE,
  SITE_DESCRIPTION,
  SITE_ORIGIN,
  providerDescription,
  providerImage,
  providerMetadata,
  shorten,
  type ListingForMetadata,
} from "@/lib/providerProfile/metadata";

const ID = "00000000-0000-4000-8000-000000000f01";
const listing = (extra: Partial<ListingForMetadata> = {}): ListingForMetadata => ({
  id: ID, name: "Synthetic Shoreline Cleaning", logo_url: null, bio: null, tagline: null, ...extra,
});

describe("provider page metadata (TRACE-156)", () => {
  it("uses the provider's own words for the description: tagline, then description", () => {
    expect(providerDescription(listing({ tagline: "  A   tagline. ", bio: "A description." }))).toBe("A tagline.");
    expect(providerDescription(listing({ tagline: "   ", bio: "A\ndescription." }))).toBe("A description.");
  });

  it("falls back to the site description, adding only the provider's name", () => {
    expect(providerDescription(listing())).toBe(`Synthetic Shoreline Cleaning on Mercurius. ${SITE_DESCRIPTION}.`);
  });

  it("shortens a long description at a word boundary", () => {
    const long = "Synthetic words ".repeat(30).trim();
    const short = shorten(long);
    expect(short.length).toBeLessThanOrEqual(160);
    expect(short.endsWith("…")).toBe(true);
    expect(long.startsWith(short.slice(0, -1))).toBe(true);
    expect(short.slice(0, -1).endsWith(" ")).toBe(false);
    expect(shorten("Short.")).toBe("Short.");
  });

  it("offers only an https logo to a share preview", () => {
    expect(providerImage(listing({ logo_url: "https://media.example.invalid/logo.png" }))).toEqual({ url: "https://media.example.invalid/logo.png", alt: "Synthetic Shoreline Cleaning logo" });
    for (const logo_url of [null, "", "http://media.example.invalid/logo.png", "/mds/logo.svg", "javascript:alert(1)", "data:image/png;base64,AAAA"]) {
      expect(providerImage(listing({ logo_url }))).toEqual({ url: FALLBACK_IMAGE, alt: "Mercurius" });
    }
  });

  it("gives one canonical address per provider and the same values to every preview", () => {
    const metadata = providerMetadata({ status: "ready", listing: listing({ tagline: "A tagline." }) });
    const url = `${SITE_ORIGIN}/providers/${ID}`;
    expect(metadata.title).toBe("Synthetic Shoreline Cleaning | Mercurius");
    expect(metadata.alternates).toEqual({ canonical: url });
    expect(metadata.openGraph).toMatchObject({ url, title: metadata.title, description: "A tagline.", siteName: "Mercurius" });
    expect(metadata.twitter).toMatchObject({ card: "summary", title: metadata.title, description: "A tagline." });
    expect(metadata.robots).toBeUndefined();
  });

  it("describes nothing for a missing or unreadable listing", () => {
    expect(providerMetadata({ status: "missing" })).toEqual({ title: "Provider not found | Mercurius", robots: { index: false, follow: true } });
    expect(providerMetadata({ status: "unavailable" })).toEqual({});
  });
});
