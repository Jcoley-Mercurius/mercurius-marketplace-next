// TRACE-220: the entry-photo pools and the one draw a page makes.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ENTRY_PHOTOS, pickEntryPhoto } from "@/lib/auth/entryPhotos";

const publicDir = join(process.cwd(), "public");
const files = (srcSet: string) => srcSet.split(", ").map((entry) => entry.split(" ")[0]);

describe("entry photo pools", () => {
  it("has five photographs per audience and no photograph in both pools", () => {
    expect(ENTRY_PHOTOS.homeowner).toHaveLength(5);
    expect(ENTRY_PHOTOS.vendor).toHaveLength(5);
    const keys = [...ENTRY_PHOTOS.homeowner, ...ENTRY_PHOTOS.vendor].map((photo) => photo.key);
    expect(new Set(keys).size).toBe(10);
    expect(ENTRY_PHOTOS.homeowner.every((photo) => photo.key.startsWith("home-"))).toBe(true);
    expect(ENTRY_PHOTOS.vendor.every((photo) => photo.key.startsWith("vendor-"))).toBe(true);
  });

  it("points only at files that exist", () => {
    for (const photo of [...ENTRY_PHOTOS.homeowner, ...ENTRY_PHOTOS.vendor]) {
      for (const file of [photo.src, ...files(photo.srcSet)]) expect(existsSync(join(publicDir, file)), file).toBe(true);
      expect(files(photo.srcSet)).toContain(photo.src);
    }
  });

  it("matches the imagery manifest", () => {
    const manifest = JSON.parse(readFileSync(join(process.cwd(), "docs/imagery/auth-imagery-manifest.json"), "utf8")) as { assets: { key: string; audience: string; file: string; objectPosition: string; altText: string }[] };
    for (const audience of ["homeowner", "vendor"] as const) {
      expect(manifest.assets.filter((asset) => asset.audience === audience).map(({ key, file, objectPosition }) => ({ key, file, objectPosition })))
        .toEqual(ENTRY_PHOTOS[audience].map((photo) => ({ key: photo.key, file: photo.src, objectPosition: photo.objectPosition })));
    }
    expect(manifest.assets.every((asset) => asset.altText === "")).toBe(true);
  });
});

describe("pickEntryPhoto", () => {
  it("stays inside the audience's pool across the whole range, ends included", () => {
    for (const audience of ["homeowner", "vendor"] as const) {
      for (const random of [0, 0.1999, 0.2, 0.5, 0.9999, 1, -1, Number.NaN]) {
        expect(ENTRY_PHOTOS[audience]).toContain(pickEntryPhoto(audience, random));
      }
    }
  });

  it("gives each photograph an equal fifth of the range", () => {
    for (const audience of ["homeowner", "vendor"] as const) {
      expect([0.1, 0.3, 0.5, 0.7, 0.9].map((random) => pickEntryPhoto(audience, random))).toEqual([...ENTRY_PHOTOS[audience]]);
    }
  });

  it("is the same photograph for the same draw", () => {
    expect(pickEntryPhoto("vendor", 0.42)).toBe(pickEntryPhoto("vendor", 0.42));
  });
});
