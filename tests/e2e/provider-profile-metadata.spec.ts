// TRACE-156: the rendered metadata of /providers/[id], read from the response a link-preview
// crawler receives (such crawlers get the metadata in <head> before the page streams). Every
// provider is synthetic and comes from the fixture's public listing; nothing is written.
import { test, expect, type APIRequestContext } from "@playwright/test";

const CRAWLER = "facebookexternalhit/1.1";
const LISTED = "00000000-0000-4000-8000-000000000f01";
const SPARSE = "00000000-0000-4000-8000-000000000f02";
const UNREADABLE = "00000000-0000-4000-8000-000000000f03";
const UNLISTED = "00000000-0000-4000-8000-000000000f09";
const ORIGIN = "https://www.mercuriusmarketplace.com";
const SITE_DESCRIPTION = "Managed home services with local providers throughout Lee County, Florida";

async function head(request: APIRequestContext, path: string) {
  const response = await request.get(path, { headers: { "user-agent": CRAWLER } });
  expect(response.status()).toBe(200);
  const html = await response.text();
  const section = html.slice(0, html.indexOf("</head>"));
  const decode = (value: string) => value.replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/&quot;/g, '"');
  const meta = (key: string) => {
    const tag = [...section.matchAll(/<meta\b[^>]*>/g)].map((match) => match[0]).find((item) => new RegExp(`(?:name|property)="${key}"`).test(item));
    const content = tag?.match(/content="([^"]*)"/)?.[1];
    return content === undefined ? null : decode(content);
  };
  return {
    title: decode(section.match(/<title>([^<]*)<\/title>/)?.[1] ?? ""),
    canonical: section.match(/<link rel="canonical" href="([^"]*)"/)?.[1] ?? null,
    meta,
  };
}

test("a listed provider has its own title, description, canonical address and share preview", async ({ request }) => {
  const page = await head(request, `/providers/${LISTED}?service=house-cleaning&category=cleaning`);
  expect(page.title).toBe("Synthetic Shoreline Cleaning | Mercurius");
  expect(page.meta("description")).toBe("Synthetic tagline for a share preview.");
  // The service and directory query values choose a view; the address stays the provider's.
  expect(page.canonical).toBe(`${ORIGIN}/providers/${LISTED}`);
  expect(page.meta("og:url")).toBe(`${ORIGIN}/providers/${LISTED}`);
  expect(page.meta("og:title")).toBe("Synthetic Shoreline Cleaning | Mercurius");
  expect(page.meta("og:description")).toBe("Synthetic tagline for a share preview.");
  expect(page.meta("og:site_name")).toBe("Mercurius");
  expect(page.meta("og:image")).toBe("https://media.example.invalid/synthetic-shoreline-logo.png");
  expect(page.meta("og:image:alt")).toBe("Synthetic Shoreline Cleaning logo");
  expect(page.meta("twitter:card")).toBe("summary");
  expect(page.meta("twitter:image")).toBe("https://media.example.invalid/synthetic-shoreline-logo.png");
  expect(page.meta("robots")).toBeNull();
});

test("a provider with no tagline, description or logo falls back to the site description and brand image", async ({ request }) => {
  const page = await head(request, `/providers/${SPARSE}`);
  expect(page.title).toBe("Synthetic Sparse Repairs | Mercurius");
  expect(page.meta("description")).toBe(`Synthetic Sparse Repairs on Mercurius. ${SITE_DESCRIPTION}.`);
  expect(page.meta("og:image")).toBe(`${ORIGIN}/mercurius-logo.png`);
  expect(page.meta("og:image:alt")).toBe("Mercurius");
  expect(page.canonical).toBe(`${ORIGIN}/providers/${SPARSE}`);
  // The fallback image is a file this build serves.
  const image = await request.get("/mercurius-logo.png");
  expect(image.status()).toBe(200);
  expect(image.headers()["content-type"]).toBe("image/png");
});

test("an unlisted provider or a malformed id is not described and is kept out of search indexes", async ({ request }) => {
  for (const path of [`/providers/${UNLISTED}`, "/providers/not-a-provider-id"]) {
    const page = await head(request, path);
    expect(page.title).toBe("Provider not found | Mercurius");
    expect(page.meta("robots")).toBe("noindex, follow");
    expect(page.canonical).toBeNull();
    expect(page.meta("og:title")).toBeNull();
    expect(page.meta("og:image")).toBeNull();
  }
});

test("an unreadable listing keeps the site's default metadata and claims nothing", async ({ request }) => {
  const page = await head(request, `/providers/${UNREADABLE}`);
  expect(page.title).toBe("Mercurius Marketplace");
  expect(page.meta("description")).toBe(SITE_DESCRIPTION);
  expect(page.meta("robots")).toBeNull();
  expect(page.canonical).toBeNull();
  expect(page.meta("og:title")).toBeNull();
});

test("a browser tab shows the provider's title, or Provider not found for an unlisted one", async ({ page }) => {
  await page.goto(`/providers/${SPARSE}`);
  await expect(page).toHaveTitle("Synthetic Sparse Repairs | Mercurius");
  await page.goto(`/providers/${UNLISTED}`);
  await expect(page).toHaveTitle("Provider not found | Mercurius");
});
