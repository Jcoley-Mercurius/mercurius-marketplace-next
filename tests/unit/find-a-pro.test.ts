// TRACE-206: the Find a Pro directory rules, its images against their record, and its claims.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ALL_FILTER, RESULTS_PAGE, cardContextFor, categoriesWithProviders, directoryAddress, filterLabel, matchesSearch,
  pageSizeToReveal, providersForFilter, requestedFilter, resolveFilter, resultsSummary, sameFilter,
  SPOTLIGHT_NOTE, spotlightCandidates, spotlightDay, spotlightFor, spotlightPhotoFor,
} from "@/lib/findAPro/directory";
import { EXPLORE_SERVICE_IDS, EXPLORE_SERVICE_PHOTOS, FIND_A_PRO_CLOSING_IMAGE, FIND_A_PRO_HERO_IMAGE, KNOW_YOUR_PRO_IMAGE } from "@/lib/findAPro/imagery";
import { fetchPublicProviderServicePhotos } from "@/lib/providerProfile/publicMedia";

const read = (path: string) => readFileSync(path, "utf8");
const categories = [{ id: "outdoor", name: "Outdoor Care" }, { id: "interior", name: "Interior & Repair" }, { id: "empty", name: "Nobody Here" }];
const services = [
  { id: "lawn", name: "Lawn Mowing", category_id: "outdoor" },
  { id: "pool", name: "Pool Service", category_id: "outdoor" },
  { id: "handy", name: "Handyman", category_id: "interior" },
];
const catalog = { categories, services };
const provider = (id: string, name: string, listed: string[] | null, location: string | null = "Cape Coral, FL") => ({ id, name, location, services: listed });
const providers = [provider("a", "Alder Yard", ["lawn", "handy"]), provider("b", "Birch Pools", ["pool"], "Fort Myers, FL"), provider("c", "Cedar Repairs", ["handy"]), provider("d", "Dune Collective", [])];
const ids = (list: readonly { id: string }[]) => list.map((item) => item.id);
const name = (id: string) => services.find((service) => service.id === id)?.name ?? id;

describe("the directory filter", () => {
  it("takes only catalog-shaped ids from an address and only ids the active catalog holds", () => {
    expect(requestedFilter(new URLSearchParams("category=//evil&service=Bad Id"))).toEqual({ categoryId: null, serviceId: null });
    expect(resolveFilter(requestedFilter(new URLSearchParams("category=interior")), catalog)).toEqual({ kind: "category", categoryId: "interior" });
    expect(resolveFilter(requestedFilter(new URLSearchParams("service=pool")), catalog)).toEqual({ kind: "service", serviceId: "pool" });
    expect(resolveFilter({ categoryId: "more-active-providers", serviceId: "retired" }, catalog)).toEqual(ALL_FILTER);
    // A service is the narrower filter when an address names both.
    expect(resolveFilter({ categoryId: "interior", serviceId: "pool" }, catalog)).toEqual({ kind: "service", serviceId: "pool" });
    expect(sameFilter({ kind: "service", serviceId: "pool" }, { kind: "service", serviceId: "pool" })).toBe(true);
    expect(sameFilter({ kind: "service", serviceId: "pool" }, { kind: "service", serviceId: "lawn" })).toBe(false);
    expect(sameFilter(ALL_FILTER, { kind: "category", categoryId: "outdoor" })).toBe(false);
    expect(filterLabel({ kind: "category", categoryId: "interior" }, catalog)).toBe("Interior & Repair");
    expect(filterLabel(ALL_FILTER, catalog)).toBeNull();
  });

  it("shows every listed provider once, in the listing's order, and never drops one from All services", () => {
    expect(ids(providersForFilter(providers, ALL_FILTER, services))).toEqual(["a", "b", "c", "d"]);
    expect(ids(providersForFilter(providers, { kind: "category", categoryId: "outdoor" }, services))).toEqual(["a", "b"]);
    expect(ids(providersForFilter(providers, { kind: "category", categoryId: "interior" }, services))).toEqual(["a", "c"]);
    // An exact service never widens to its category.
    expect(ids(providersForFilter(providers, { kind: "service", serviceId: "pool" }, services))).toEqual(["b"]);
    expect(ids(providersForFilter([provider("n", "Null Listing", null)], { kind: "service", serviceId: "pool" }, services))).toEqual([]);
  });

  it("offers a chip only for a category with a listed provider, with a unique provider count", () => {
    expect(categoriesWithProviders(categories, services, providers).map(({ category, count }) => [category.id, count])).toEqual([["outdoor", 2], ["interior", 2]]);
  });

  it("gives a card only the offer context of its filter", () => {
    expect(cardContextFor(ALL_FILTER, services)).toEqual({ kind: "all" });
    expect(cardContextFor({ kind: "service", serviceId: "pool" }, services)).toEqual({ kind: "service", serviceId: "pool" });
    const context = cardContextFor({ kind: "category", categoryId: "outdoor" }, services);
    expect(context.kind === "category" && [...context.serviceIds]).toEqual(["lawn", "pool"]);
  });

  it("searches business name, base location text and listed service names only", () => {
    expect(matchesSearch(providers[0], "  ", name)).toBe(true);
    expect(matchesSearch(providers[1], "birch", name)).toBe(true);
    expect(matchesSearch(providers[1], "fort myers", name)).toBe(true);
    expect(matchesSearch(providers[0], "handyman", name)).toBe(true);
    expect(matchesSearch(providers[3], "handyman", name)).toBe(false);
    // A ZIP is not a searchable field: nothing infers coverage from it.
    expect(providers.some((item) => matchesSearch(item, "33904", name))).toBe(false);
  });

  it("writes only its own three parameters and keeps the rest of the address", () => {
    const from = "https://site.invalid/providers?q=old&category=outdoor&provider=x&utm=1#find-a-professional";
    expect(directoryAddress(from, { search: "palm tree", filter: { kind: "service", serviceId: "pool" } }))
      .toBe("/providers?q=palm+tree&provider=x&utm=1&service=pool#find-a-professional");
    expect(directoryAddress(from, { search: " ", filter: ALL_FILTER })).toBe("/providers?provider=x&utm=1#find-a-professional");
    expect(directoryAddress("https://site.invalid/providers", { search: "", filter: { kind: "category", categoryId: "interior" } })).toBe("/providers?category=interior");
  });

  it("summarises a count in words and reveals results a page at a time", () => {
    expect(resultsSummary(1, null, "")).toBe("1 professional");
    expect(resultsSummary(3, "Interior & Repair", "")).toBe("3 professionals for Interior & Repair");
    expect(resultsSummary(0, "Handyman", " zzz ")).toBe("0 professionals for Handyman matching “zzz”");
    expect(RESULTS_PAGE).toBe(12);
    expect(pageSizeToReveal(3, 12)).toBe(12);
    expect(pageSizeToReveal(12, 12)).toBe(24);
    expect(pageSizeToReveal(30, 12)).toBe(36);
    expect(pageSizeToReveal(5, 24)).toBe(24);
  });
});

describe("the spotlight rotation (TRACE-208)", () => {
  const photo = (serviceId: string, order = 0) => ({ service_ids: [serviceId], sort_order: order });
  const listed = [
    { id: "3", name: "cedar Repairs", bio: "We fix things.", services: ["handy"] },
    { id: "1", name: "Alder Yard", bio: "Lawns since 2010.", services: ["lawn"] },
    { id: "2", name: "Birch Pools", bio: "   ", services: ["pool"] },
    { id: "4", name: "Dune Collective", bio: "Hello.", services: [] as string[] },
    { id: "5", name: "Elm Outdoor", bio: "Hello.", services: ["lawn"] },
  ];
  const photos = new Map([
    ["1", [photo("lawn")]], ["2", [photo("pool")]], ["3", [photo("handy", 2), photo("handy", 1)]],
    ["4", [photo("lawn")]], ["5", [photo("pool")]],
  ]);

  it("takes only listed businesses with an introduction and a photo linked to a service they list, alphabetically", () => {
    // Birch has a blank introduction; Dune lists nothing; Elm's photo is for a service it does not list.
    expect(spotlightCandidates(listed, photos).map((item) => item.name)).toEqual(["Alder Yard", "cedar Repairs"]);
    expect(spotlightCandidates(listed, null)).toEqual([]);
    expect(spotlightPhotoFor(listed[0], photos.get("3"))?.sort_order).toBe(1);
    expect(spotlightPhotoFor(listed[4], photos.get("5"))).toBeNull();
  });

  it("gives each candidate one day in turn and nobody when none qualifies", () => {
    const turn = (day: number) => spotlightFor(listed, photos, day)?.name;
    expect([turn(20_000), turn(20_001), turn(20_002), turn(20_003)]).toEqual(["Alder Yard", "cedar Repairs", "Alder Yard", "cedar Repairs"]);
    expect(turn(-1)).toBe("cedar Repairs");
    expect(spotlightFor(listed, new Map(), 20_000)).toBeNull();
    expect(spotlightFor(listed, null, 20_000)).toBeNull();
    expect(spotlightFor(listed, photos, Number.NaN)).toBeNull();
    // One candidate is simply shown every day; the label says "take turns", not "a different one".
    expect(spotlightFor([listed[1]], photos, 20_000)?.name).toBe("Alder Yard");
    expect(spotlightFor([listed[1]], photos, 20_001)?.name).toBe("Alder Yard");
  });

  it("changes at midnight in Lee County, not in UTC", () => {
    const evening = spotlightDay(new Date("2026-03-11T03:30:00Z")); // 11:30 pm on the 10th, Eastern (daylight time)
    const morning = spotlightDay(new Date("2026-03-11T04:30:00Z")); // 12:30 am on the 11th, Eastern (daylight time)
    expect(morning - evening).toBe(1);
    expect(spotlightDay(new Date("2026-03-11T16:00:00Z"))).toBe(morning);
  });

  it("says how the business was chosen and claims nothing else", () => {
    expect(SPOTLIGHT_NOTE).toBe("Listed businesses with an introduction and a photo of their work take turns here, one a day, in alphabetical order. Not a ranking, a recommendation or a paid placement.");
    const component = read("src/components/find-a-pro/ProviderSpotlight.tsx").replace(/^\s*(\/\/|\*|\/\*).*$/gm, "");
    expect(component).toContain("{SPOTLIGHT_NOTE}");
    expect(component).not.toMatch(/featured|sponsored|top[- ]rated|recommended|verified|book now|\bstars?\b/i);
  });
});

describe("service-linked photos for the cards", () => {
  type Call = { table: string; select: string; ids: string[] };
  const client = (rows: unknown[], calls: Call[], fail = false) => ({
    from: (table: string) => {
      const call: Call = { table, select: "", ids: [] };
      const query = {
        select: (columns: string) => { call.select = columns; return query; },
        in: (_column: string, values: string[]) => { call.ids = values; return query; },
        order: () => query,
        range: (from: number, to: number) => {
          calls.push(call);
          const page = rows.slice(from, to + 1);
          return Promise.resolve(fail ? { data: null, error: { message: "synthetic" } } : { data: page, error: null, count: rows.length });
        },
      };
      return query;
    },
  }) as never;
  const row = (id: string, contractor: string, links: unknown) => ({ id, contractor_id: contractor, image_url: `/p/${id}.webp`, caption: null, sort_order: 0, contractor_gallery_services: links });

  it("asks only for the listed providers' photos that carry a service link, in one batched read", async () => {
    const calls: Call[] = [];
    const photos = await fetchPublicProviderServicePhotos(["a", "b", "a", ""], client([row("1", "a", [{ service_id: "lawn" }]), row("2", "b", [{ service_id: "pool" }, { service_id: "lawn" }])], calls));
    expect(calls[0].table).toBe("contractor_gallery");
    expect(calls[0].select).toContain("contractor_gallery_services!inner(service_id)");
    expect(calls[0].ids).toEqual(["a", "b"]);
    expect(photos?.get("a")?.map((photo) => photo.service_ids)).toEqual([["lawn"]]);
    expect(photos?.get("b")?.[0].service_ids).toEqual(["pool", "lawn"]);
  });

  it("asks for nothing when no provider is listed", async () => {
    const calls: Call[] = [];
    expect((await fetchPublicProviderServicePhotos([], client([], calls)))?.size).toBe(0);
    expect(calls).toEqual([]);
  });

  it("is null, never a guess, when the read fails or a photo's links are unreadable", async () => {
    expect(await fetchPublicProviderServicePhotos(["a"], client([], [], true))).toBeNull();
    expect(await fetchPublicProviderServicePhotos(["a"], client([row("1", "a", "not-links")], []))).toBeNull();
  });
});

describe("/providers images", () => {
  const manifest = JSON.parse(read("docs/imagery/find-a-pro-imagery-manifest.json"));
  const files = (image: { src: string; srcSet: string }) => [image.src, ...image.srcSet.split(", ").map((entry) => entry.split(" ")[0])];

  it("exist at every listed size, and every file built for this page is used", () => {
    const used = new Set([FIND_A_PRO_HERO_IMAGE.panel, FIND_A_PRO_HERO_IMAGE.banner, KNOW_YOUR_PRO_IMAGE, FIND_A_PRO_CLOSING_IMAGE.wide, FIND_A_PRO_CLOSING_IMAGE.banner, ...Object.values(EXPLORE_SERVICE_PHOTOS)].flatMap(files));
    for (const file of used) expect(existsSync(`public${file}`), file).toBe(true);
    expect(readdirSync("public/images/find-a-pro").map((file) => `/images/find-a-pro/${file}`).sort()).toEqual([...used].filter((file) => file.startsWith("/images/find-a-pro/")).sort());
  });

  it("are recorded as generated, with a job, checksum, review state and the alt text in use", () => {
    expect(manifest.assets.map((asset: { key: string }) => asset.key)).toEqual(["hero-find-a-pro", "tile-pressure-washing", "know-your-pro", "closing-home"]);
    for (const asset of manifest.assets) {
      expect(asset.sourceLibrary).toBe("Higgsfield (AI-generated)");
      expect(asset.jobId).toMatch(/^[0-9a-f-]{36}$/);
      expect(asset.sourceSha256).toMatch(/^[0-9a-f]{64}$/);
      expect(manifest.approvalStatuses).toContain(asset.approvalStatus);
    }
    expect(manifest.assets[0].altText).toBe(FIND_A_PRO_HERO_IMAGE.alt);
    expect(manifest.assets[2].altText).toBe(KNOW_YOUR_PRO_IMAGE.alt);
  });

  it("pictures only services the reference catalog holds, by exact id", () => {
    const seed = read("supabase/seed.sql");
    for (const id of EXPLORE_SERVICE_IDS) expect(seed, id).toMatch(new RegExp(`\\('${id}', '[^']+', '[a-z-]+', ARRAY`));
    expect(Object.keys(EXPLORE_SERVICE_PHOTOS).sort()).toEqual([...EXPLORE_SERVICE_IDS].sort());
  });
});

describe("/providers claims and boundaries", () => {
  const names = ["FindAProDirectory", "GetToKnowYourPro", "FindAProClosing"];
  const component = (file: string) => read(`src/components/find-a-pro/${file}.tsx`);
  const page = read("src/app/providers/page.tsx");
  const copy = [page, ...names.map(component)].join("\n").replace(/^\s*(\/\/|\*|\/\*|\{\/\*).*$/gm, "");

  it("uses the approved headline, subhead and closing wording with the existing early-access action", () => {
    expect(component("FindAProDirectory")).toContain("Find the right pro for your home.");
    expect(component("FindAProDirectory")).toContain("Discover local professionals, explore their work and find services that fit your needs.");
    expect(component("FindAProClosing")).toContain("Booking is opening by invitation.");
    // TRACE-212: the action is still the early-access link; it now carries the service in the address.
    expect(component("FindAProClosing")).toContain("<EarlyAccessLink");
    expect(read("src/components/find-a-pro/EarlyAccessLink.tsx")).toContain("earlyAccessHref([serviceId])");
    expect(read("src/components/find-a-pro/EarlyAccessLink.tsx")).toContain("href={EARLY_ACCESS_PATH}");
    expect(component("FindAProClosing")).toContain("{EARLY_ACCESS_CTA}");
  });

  it("reads the listing only through the public listing and the batched public reads", () => {
    const directory = component("FindAProDirectory");
    expect(directory).toContain('supabase.rpc("r0_public_providers")');
    expect(directory).toContain("fetchPublicProviderOffers(ids, supabase)");
    expect(directory).toContain("fetchPublicProviderServicePhotos(ids, supabase)");
    expect(directory.match(/supabase\.(from|rpc)\(/g)).toHaveLength(3);
  });

  it("ships no ZIP field and no booking, rating or guarantee claim", () => {
    expect(copy).not.toMatch(/zip/i);
    expect(copy).not.toMatch(/book now|guarantee|top[- ]rated|best pro|sponsored|featured|verified pro|\bstars?\b/i);
    expect(component("GetToKnowYourPro")).toContain("Providers apply with license, insurance, and background-check documentation that Mercurius reviews before they join the network.");
  });

  it("sits on the page-scoped white surface and names one canonical address", () => {
    expect(page).toContain('className="public-white"');
    expect(page).toContain('alternates: { canonical: "https://www.mercuriusmarketplace.com/providers" }');
    const css = read("src/app/globals.css");
    expect(css).toMatch(/\.public-white \{\s+--color-background: var\(--surface-band-white\);/);
    expect(css).toMatch(/--surface-band-white: hsl\(0 0% 100%\);/);
  });

  it("captions its generated images and keeps them off provider cards", () => {
    expect(copy).not.toMatch(/Representative photo/);
    expect(component("FindAProDirectory")).toContain("Representative image</figcaption>");
    expect(component("GetToKnowYourPro")).toContain(">Representative image</figcaption>");
    expect(component("FindAProClosing")).toContain(">Representative image</figcaption>");
    expect(read("src/components/provider-profile/ProviderDirectoryCard.tsx")).not.toMatch(/findAPro|find-a-pro/);
  });
});
