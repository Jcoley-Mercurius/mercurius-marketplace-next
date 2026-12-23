// TRACE-161: /services redesign. Public catalog parsing, featured destinations, the package price
// shown, the photo set against its provenance manifest, and the server read's failure handling.
import { existsSync, readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { serviceCategories, type Service } from "@/lib/serviceData";
import {
  FEATURED_SERVICE_IDS,
  browseCategoryLabel,
  fallbackPublicCatalog,
  featuredServices,
  groupByCategory,
  livePriceFor,
  parsePublicCatalog,
  serviceAction,
  serviceDestination,
  type PublicCatalog,
} from "@/lib/servicesPage/catalog";
import { CATEGORY_PHOTO_IDS, FEATURED_PHOTO_KEYS, SERVICES_CLOSING_IMAGE, SERVICES_HERO_IMAGE, categoryPhoto, featuredPhoto, type ResponsiveImage } from "@/lib/servicesPage/imagery";
import { OPEN_CATALOG_EVENT, catalogTargetFromHash, categoryAnchor, categoryHref, openCatalogHref, serviceRowAnchor, serviceRowHref } from "@/lib/servicesPage/rowAnchor";

const category = (id: string, name = id) => ({ id, name, icon: "Leaf", sort_order: 0 });
const service = (id: string, extra: Record<string, unknown> = {}) => ({ id, name: `Name ${id}`, category_id: "lawn-landscape", descriptor: ` About ${id} `, icon: "Leaf", ...extra });

describe("parsePublicCatalog", () => {
  it("keeps well-formed rows in database order and trims text", () => {
    const parsed = parsePublicCatalog([category("lawn-landscape", " Lawn ")], [service("b-service"), service("a-service")]);
    expect(parsed).toEqual({
      categories: [{ id: "lawn-landscape", name: "Lawn", icon: "Leaf" }],
      services: [
        { id: "b-service", name: "Name b-service", categoryId: "lawn-landscape", descriptor: "About b-service", icon: "Leaf" },
        { id: "a-service", name: "Name a-service", categoryId: "lawn-landscape", descriptor: "About a-service", icon: "Leaf" },
      ],
    });
  });

  it("drops malformed rows and keeps a service without a description", () => {
    const parsed = parsePublicCatalog(
      [category("lawn-landscape"), { id: "Bad Id", name: "x" }, { id: "no-name" }, null],
      [service("ok", { descriptor: null }), service("BAD"), service("no-name", { name: "  " }), service("no-category", { category_id: null }), "row"],
    );
    expect(parsed?.categories.map((item) => item.id)).toEqual(["lawn-landscape"]);
    expect(parsed?.services).toEqual([{ id: "ok", name: "Name ok", categoryId: "lawn-landscape", descriptor: "", icon: "Leaf" }]);
  });

  it("bounds long text", () => {
    const parsed = parsePublicCatalog([category("c")], [service("long", { name: "n".repeat(500), descriptor: "d".repeat(500) })]);
    expect(parsed?.services[0].name).toHaveLength(200);
    expect(parsed?.services[0].descriptor).toHaveLength(300);
  });

  it("returns null for an unusable or empty read, so the browser read takes over", () => {
    expect(parsePublicCatalog(null, [service("a")])).toBeNull();
    expect(parsePublicCatalog([category("c")], { rows: [] })).toBeNull();
    expect(parsePublicCatalog([], [service("a")])).toBeNull();
    expect(parsePublicCatalog([category("c")], [])).toBeNull();
  });
});

describe("featured services", () => {
  const catalog: PublicCatalog = {
    categories: [{ id: "c", name: "C", icon: "" }],
    services: [
      { id: "handyman", name: "Handyman Pro", categoryId: "c", descriptor: "", icon: "" },
      { id: "pool-service", name: "Pool Service", categoryId: "c", descriptor: "", icon: "" },
      { id: "lawn-mowing", name: "Lawn Care", categoryId: "c", descriptor: "", icon: "" },
    ],
  };

  it("are the four verified catalog ids in display order, each with its own photo", () => {
    expect(FEATURED_SERVICE_IDS).toEqual(["lawn-mowing", "house-cleaning", "pool-service", "handyman"]);
    expect(FEATURED_PHOTO_KEYS).toEqual(FEATURED_SERVICE_IDS);
  });

  it("use the catalog's names, lead to their own catalog row, and skip a missing service", () => {
    expect(featuredServices(catalog).map(({ id, name, href }) => ({ id, name, href }))).toEqual([
      { id: "lawn-mowing", name: "Lawn Care", href: "#service-lawn-mowing" },
      { id: "pool-service", name: "Pool Service", href: "#service-pool-service" },
      { id: "handyman", name: "Handyman Pro", href: "#service-handyman" },
    ]);
  });

  it("fall back to the static catalog names when the read failed", () => {
    expect(featuredServices(null).map((item) => item.name)).toEqual(["Lawn Care", "House Cleaning", "Pool Service", "Handyman"]);
  });

  it("never lead to the request form", () => {
    expect(serviceDestination("pool-service")).toBe("/early-access?service=pool-service");
    expect(fallbackPublicCatalog().services.every((item) => !serviceDestination(item.id).startsWith("/request"))).toBe(true);
  });
});

describe("row action by admission (TRACE-171)", () => {
  const cell = (serviceId: string, state: "active" | "unavailable" | "revoked" = "active") => ({ zipCode: "33904", serviceId, serviceName: serviceId, state, changedAt: null });
  const early = { kind: "early_access", href: "/early-access?service=pool-service", label: "Join early access" };

  it("keeps early access for visitors, failed reads and accounts that are not invited", () => {
    expect(serviceAction("pool-service", null)).toEqual(early);
    expect(serviceAction("pool-service", { homeowner: true, cells: [] })).toEqual(early);
    expect(serviceAction("pool-service", { homeowner: true, cells: [cell("pool-service", "revoked"), cell("pool-service", "unavailable")] })).toEqual(early);
    expect(serviceAction("pool-service", { homeowner: false, cells: [cell("pool-service")] })).toEqual(early);
  });

  it("sends an invited homeowner to the request only for a service the invitation covers", () => {
    const access = { homeowner: true, cells: [cell("pool-service")] };
    expect(serviceAction("pool-service", access)).toEqual({ kind: "request", href: "/request?service=pool-service", label: "Request service" });
    expect(serviceAction("lawn-mowing", access)).toEqual({ kind: "early_access", href: "/early-access?service=lawn-mowing", label: "Join early access" });
  });
});

describe("category directory (TRACE-198)", () => {
  const row = (id: string, categoryId: string) => ({ id, categoryId });

  it("keeps category and service order, and keeps an empty category", () => {
    expect(groupByCategory([{ id: "b", name: "B" }, { id: "a", name: "A" }, { id: "none", name: "None" }], [row("2", "a"), row("1", "b"), row("0", "a")])).toEqual([
      { id: "b", name: "B", services: [row("1", "b")] },
      { id: "a", name: "A", services: [row("2", "a"), row("0", "a")] },
      { id: "none", name: "None", services: [] },
    ]);
  });

  it("never drops a service whose category is not listed", () => {
    expect(groupByCategory([{ id: "a", name: "A" }], [row("1", "a"), row("2", "gone")])[1]).toEqual({ id: "other-services", name: "Other services", services: [row("2", "gone")] });
    const { categories, services } = fallbackPublicCatalog();
    expect(groupByCategory(categories, services).flatMap((group) => group.services)).toHaveLength(services.length);
  });

  it("names each panel's action in sentence case", () => {
    expect(["Cleaning", "Lawn & Landscape", "HVAC & Mechanical", "Other services", "TV/AV setup"].map(browseCategoryLabel)).toEqual([
      "Browse cleaning services", "Browse lawn & landscape services", "Browse HVAC & mechanical services", "Browse other services", "Browse TV/AV setup services",
    ]);
  });
});

describe("catalog anchors", () => {
  it("are derived from the catalog id", () => {
    expect(serviceRowAnchor("pool-service")).toBe("service-pool-service");
    expect(serviceRowHref("pool-service")).toBe("#service-pool-service");
    expect(categoryAnchor("cleaning")).toBe("category-cleaning");
    expect(categoryHref("cleaning")).toBe("#category-cleaning");
  });

  it("read back only a well-formed catalog fragment", () => {
    expect(catalogTargetFromHash("#service-pool-service")).toEqual({ kind: "service", id: "pool-service" });
    expect(catalogTargetFromHash("service-handyman")).toEqual({ kind: "service", id: "handyman" });
    expect(catalogTargetFromHash("#category-outdoor-exterior")).toEqual({ kind: "category", id: "outdoor-exterior" });
    for (const hash of ["", "#", "#all-services"]) expect(catalogTargetFromHash(hash)).toEqual({ kind: "directory" });
    for (const hash of ["#main-content", "#service-", "#category-", "#service-Pool", "#service-a b", `#service-${"a".repeat(65)}`, "#services-pool"]) {
      expect(catalogTargetFromHash(hash)).toBeNull();
    }
  });

  describe("openCatalogHref", () => {
    const pushState = vi.fn();
    const dispatchEvent = vi.fn();
    beforeEach(() => {
      vi.stubGlobal("window", { location: { hash: "" }, history: { pushState }, dispatchEvent });
      vi.stubGlobal("CustomEvent", class { constructor(public type: string, public init: { detail: string }) {} });
    });
    afterEach(() => {
      vi.unstubAllGlobals();
      pushState.mockReset();
      dispatchEvent.mockReset();
    });

    it("records the fragment once and always asks the catalog to open it", () => {
      openCatalogHref("#service-pool-service");
      expect(pushState).toHaveBeenCalledWith(null, "", "#service-pool-service");
      expect(dispatchEvent.mock.calls[0][0]).toMatchObject({ type: OPEN_CATALOG_EVENT, init: { detail: "#service-pool-service" } });

      (window as unknown as { location: { hash: string } }).location.hash = "#service-pool-service";
      openCatalogHref("#service-pool-service");
      expect(pushState).toHaveBeenCalledTimes(1);
      expect(dispatchEvent).toHaveBeenCalledTimes(2);
    });
  });
});

describe("livePriceFor", () => {
  const base = { id: "s", name: "S", categoryId: "c", category: "outdoor", tags: [], icon: "", descriptor: "", avgMonthlyPrice: 0, oneTimePrice: 0, availableFrequencies: [] } as unknown as Service;
  it("shows the default cadence's price when it has one", () => {
    expect(livePriceFor({ ...base, weeklyPrice: 40, oneTimePrice: 90, defaultFrequency: "one-time" })).toEqual({ frequency: "one-time", price: 90, suffix: " one-time" });
  });
  it("otherwise shows the first priced cadence", () => {
    expect(livePriceFor({ ...base, quarterlyPrice: 75, oneTimePrice: 90, defaultFrequency: "weekly" })).toEqual({ frequency: "quarterly", price: 75, suffix: "/quarterly visit" });
  });
  it("shows nothing without a price", () => {
    expect(livePriceFor({ ...base, defaultFrequency: "weekly" })).toBeNull();
  });
});

describe("photos", () => {
  const manifest = JSON.parse(readFileSync("docs/imagery/services-page-imagery-manifest.json", "utf8")) as {
    assets: { key: string; role: string; altText: string; sourcePage: string; creator: string; license: string; licenseUrl: string; sourceSha256: string; approvalStatus: string; approvedBy?: string; approvedOn?: string }[];
  };
  const files = (image: ResponsiveImage) => image.srcSet.split(", ").map((entry) => entry.split(" ")[0]);

  it("every referenced file exists, the largest matches the stated size, and src is in the set", () => {
    const images = [SERVICES_HERO_IMAGE.panel, SERVICES_HERO_IMAGE.banner, ...FEATURED_PHOTO_KEYS.map(featuredPhoto),
      ...CATEGORY_PHOTO_IDS.map((id) => categoryPhoto(id)!), SERVICES_CLOSING_IMAGE.wide, SERVICES_CLOSING_IMAGE.banner];
    for (const image of images) {
      for (const file of files(image)) expect(existsSync(`public${file}`), file).toBe(true);
      expect(files(image)).toContain(image.src);
      expect(image.srcSet).toContain(`${image.width}w`);
    }
    expect(SERVICES_HERO_IMAGE.panel.width / SERVICES_HERO_IMAGE.panel.height).toBeCloseTo(1.5, 2);
    expect(SERVICES_HERO_IMAGE.banner.width / SERVICES_HERO_IMAGE.banner.height).toBeCloseTo(2, 2);
    for (const key of FEATURED_PHOTO_KEYS) expect(featuredPhoto(key).width / featuredPhoto(key).height).toBeCloseTo(1.5, 2);
    for (const id of CATEGORY_PHOTO_IDS) expect(categoryPhoto(id)!.width / categoryPhoto(id)!.height).toBeCloseTo(1.5, 2);
    expect(SERVICES_CLOSING_IMAGE.wide.width / SERVICES_CLOSING_IMAGE.wide.height).toBeCloseTo(2, 2);
    expect(SERVICES_CLOSING_IMAGE.banner.width / SERVICES_CLOSING_IMAGE.banner.height).toBeCloseTo(1.5, 2);
  });

  it("every built-in category has its own photo, and an unknown one has none", () => {
    expect([...CATEGORY_PHOTO_IDS].sort()).toEqual(serviceCategories.map(({ id }) => id).sort());
    expect(categoryPhoto("added-later")).toBeNull();
    expect(new Set(manifest.assets.map((asset) => asset.sourceSha256)).size).toBe(manifest.assets.length);
  });

  it("all have a recorded source, creator and licence, and a true approval status", () => {
    expect(manifest.assets.map((asset) => asset.key)).toEqual(["hero-home", ...FEATURED_PHOTO_KEYS, ...CATEGORY_PHOTO_IDS.map((id) => `category-${id}`), "closing-home"]);
    for (const asset of manifest.assets) {
      const library = ["hero", "featured"].includes(asset.role)
        ? { page: /^https:\/\/www\.pexels\.com\/photo\/[a-z0-9-]+-\d+\/$/, license: "Pexels License", url: "https://www.pexels.com/license/" }
        : { page: /^https:\/\/unsplash\.com\/photos\/[a-z0-9-]+-[\w-]{11}$/, license: "Unsplash License", url: "https://unsplash.com/license" };
      expect(asset.sourcePage).toMatch(library.page);
      expect(asset.creator).not.toBe("");
      expect(asset.license).toBe(library.license);
      expect(asset.licenseUrl).toBe(library.url);
      expect(asset.sourceSha256).toMatch(/^[0-9a-f]{64}$/);
      // The owner approved the category and closing photos (OWNER-APPROVALS.md); the first five still await review.
      const approved = !["hero", "featured"].includes(asset.role);
      expect(asset.approvalStatus, asset.key).toBe(approved ? "approved_by_owner" : "pending_owner_review");
      expect(Boolean(asset.approvedBy && asset.approvedOn), asset.key).toBe(approved);
    }
  });

  it("featured, category and closing photos have empty alt text; the hero's describes the home without naming a place", () => {
    for (const asset of manifest.assets.filter((item) => item.role !== "hero")) expect(asset.altText).toBe("");
    const hero = manifest.assets.find((item) => item.key === "hero-home")!;
    expect(hero.altText).toBe(SERVICES_HERO_IMAGE.alt);
    expect(SERVICES_HERO_IMAGE.alt).not.toMatch(/Lee County|Florida|Palm Beach|Fort Myers|Cape Coral|Mercurius/i);
  });
});

describe("readPublicCatalog", () => {
  const result = { categories: { data: [category("c")], error: null as unknown }, services: { data: [service("a")], error: null as unknown } };
  let throws = false;

  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:55831");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "synthetic-anon-key-for-tests");
    throws = false;
    vi.doMock("@supabase/supabase-js", () => ({
      createClient: () => ({
        from: (table: string) => {
          if (throws) throw new Error("synthetic");
          const reply = table === "service_categories" ? result.categories : result.services;
          const chain = { select: () => chain, eq: () => chain, order: () => chain, abortSignal: () => Promise.resolve(reply) };
          return chain;
        },
      }),
    }));
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.doUnmock("@supabase/supabase-js");
    result.categories.error = null;
    result.services.error = null;
  });

  it("returns the parsed catalog", async () => {
    const { readPublicCatalog } = await import("@/lib/servicesPage/publicCatalogServer");
    expect((await readPublicCatalog())?.services.map((item) => item.id)).toEqual(["a"]);
  });

  it("returns null when either read errors or the client throws", async () => {
    const { readPublicCatalog } = await import("@/lib/servicesPage/publicCatalogServer");
    result.services.error = { message: "denied" };
    expect(await readPublicCatalog()).toBeNull();
    result.services.error = null;
    result.categories.error = { message: "timeout" };
    expect(await readPublicCatalog()).toBeNull();
    result.categories.error = null;
    throws = true;
    expect(await readPublicCatalog()).toBeNull();
  });

  it("returns null when the environment is missing", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    const { readPublicCatalog } = await import("@/lib/servicesPage/publicCatalogServer");
    expect(await readPublicCatalog()).toBeNull();
  });
});
