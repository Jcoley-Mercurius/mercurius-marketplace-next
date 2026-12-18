// TRACE-170 (Phase 8 S3, evidence E-3): offline tests of the E-3 checker and of the reference model of the
// E-3 query. All inputs are synthetic (scripts/phase8-s3-e3-fixtures.mjs). The SQL itself is exercised against
// a throwaway database by scripts/phase8-s3-e3-synthetic-check.mjs, which compares it with this model.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  APP_VIMEO, APP_YOUTUBE, FIELDS, HEADER, LABELS, MAX_ORIGINS_PER_FIELD, Refusal, checkOutput, classify, expectedCsv,
  main, redact,
} from "./phase8-s3-e3-check.mjs";
import { FIXTURES, FORBIDDEN_IN_OUTPUT, SYNTHETIC_REF } from "./phase8-s3-e3-fixtures.mjs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const SQL = read("./phase8-s3-e3-url-origins.sql");
const PLAYER = read("../src/components/provider-profile/ProfileBusinessFacts.tsx");

const outcome = (r) => (r === null ? null : r.embedded ? "embedded" : r.origin ?? r.reason);

describe("reference model", () => {
  it.each(FIXTURES.map((f) => [f.field, JSON.stringify(f.raw), f]))("%s %s", (_field, _raw, f) => {
    expect(outcome(classify(f.field, f.raw))).toBe(f.expect);
  });

  it("agrees with the browser URL parser on every accepted origin", () => {
    const accepted = FIXTURES.filter((f) => typeof f.expect === "string" && f.expect.startsWith("http"));
    expect(accepted.length).toBeGreaterThan(15);
    for (const f of accepted) expect(new URL(f.raw).origin, JSON.stringify(f.raw)).toBe(f.expect);
  });

  it("covers every label in every way the fixtures intend, and both video outcomes", () => {
    const seen = new Set(FIXTURES.map((f) => f.expect));
    for (const label of LABELS) expect(seen.has(label), label).toBe(true);
    expect(seen.has("embedded")).toBe(true);
    for (const [field] of FIELDS) expect(FIXTURES.some((f) => f.field === field && f.expect?.startsWith?.("http"))).toBe(true);
  });
});

describe("drift pins", () => {
  it("the app's video player still uses exactly the classification the query copies", () => {
    expect(PLAYER).toContain(`const youtube = url.match(${APP_YOUTUBE});`);
    expect(PLAYER).toContain(`const vimeo = url.match(${APP_VIMEO});`);
    expect(PLAYER).toContain("<video src={url}");
    expect(SQL).toContain(String.raw`c.video_url !~ '(youtube\.com/(watch\?v=|embed/)|youtu\.be/)[0-9A-Za-z_-]'`);
    expect(SQL).toContain(String.raw`c.video_url !~ 'vimeo\.com/[0-9]'`);
  });

  it("the query's fields and labels are the checker's, in the same order", () => {
    const labels = /labels\(reason\) as \(values([\s\S]*?)\n\)/.exec(SQL)[1];
    expect([...labels.matchAll(/\('([a-z_]+)'\)/g)].map((m) => m[1])).toEqual(LABELS);
    const fields = /fields\(field, directive\) as \(values([\s\S]*?)\n\)/.exec(SQL)[1];
    expect([...fields.matchAll(/\('([a-z_.]+)', '([a-z-]+)'\)/g)].map((m) => [m[1], m[2]])).toEqual(FIELDS);
  });

  it("the query is one SELECT and names no writing command", () => {
    const code = SQL.replace(/--[^\n]*/g, "").trim();
    expect(code.startsWith("with")).toBe(true);
    expect(code.split(";").length).toBe(2);
    expect(code.endsWith(";")).toBe(true);
    expect(code).not.toMatch(/\b(insert|update|delete|merge|create|alter|drop|grant|revoke|truncate|copy|call|do|set|lock|vacuum|refresh|notify|perform|execute)\b/i);
  });
});

describe("checkOutput", () => {
  const good = expectedCsv(FIXTURES);
  const lines = good.trimEnd().split("\n");
  const refusal = (text) => { try { checkOutput(text); } catch (e) { if (e instanceof Refusal) return e.message; throw e; } return null; };
  const swap = (i, line) => [...lines.slice(0, i), line, ...lines.slice(i + 1)].join("\n") + "\n";
  const originLine = lines.findIndex((l) => l.includes(",origin,"));

  it("accepts the model's output: 44 label rows, the expected origins, nothing forbidden", () => {
    const rows = checkOutput(good);
    expect(rows.filter((r) => r[2] === "rejected")).toHaveLength(44);
    expect(rows.filter((r) => r[2] === "origin").map((r) => `${r[0]} ${r[3]}`)).toEqual([
      `contractor_gallery.image_url https://${SYNTHETIC_REF}.supabase.co`,
      "contractor_gallery.image_url https://photos.example.com",
      "contractor_gallery.image_url https://port.example.com:65535",
      "contractor_gallery.image_url https://xn--bcher-kva.example",
      "contractors.logo_url http://img.example.org:8080",
      "contractors.logo_url https://198.51.100.7",
      `contractors.logo_url https://${SYNTHETIC_REF}.supabase.co`,
      "contractors.logo_url https://cdn.example.com",
      "contractors.logo_url https://img.example.com",
      "contractors.logo_url https://padded.example.net",
      "contractors.logo_url https://zyxwvutsrqponmlkjihg.supabase.co",
      `contractors.video_url https://${SYNTHETIC_REF}.supabase.co`,
      "contractors.video_url https://media.example.com",
      "contractors.video_url https://player.vimeo.com",
      "contractors.video_url https://vimeo.com",
      "contractors.video_url https://www.youtube.com",
      "contractors.video_url https://youtu.be",
      "contractors.video_url https://youtube.com",
      `job_photos.photo_url https://${SYNTHETIC_REF}.supabase.co`,
    ]);
    for (const s of FORBIDDEN_IN_OUTPUT) expect(good, s).not.toContain(s);
  });

  it.each([
    ["empty", ""],
    ["header", good.replace(HEADER, "field,directive,kind,value,n")],
    ["carriage return", good.replace("\n", "\r\n")],
    ["extra column", swap(1, `${lines[1]},x`)],
    ["unknown field", swap(1, lines[1].replace(/^[^,]+/, "contractors.website"))],
    ["wrong directive", swap(1, lines[1].replace(",img-src,", ",media-src,"))],
    ["unknown kind", swap(1, lines[1].replace(/,(origin|rejected),/, ",raw,"))],
    ["origin with a path", swap(originLine, lines[originLine].replace(/,-$/, "/a.png,-"))],
    ["origin with a query", swap(originLine, lines[originLine].replace(/,-$/, "?token=x,-"))],
    ["origin with credentials", swap(originLine, lines[originLine].replace("://", "://user@"))],
    ["origin with a default port", swap(originLine, lines[originLine].replace(/,-$/, ":443,-"))],
    ["origin with a count", swap(originLine, lines[originLine].replace(/,-$/, ",1"))],
    ["origin upper case", swap(originLine, lines[originLine].toUpperCase())],
    ["unknown label", good.replace(",rejected,blank,", ",rejected,https://leak.example.com,")],
    ["non-numeric count", good.replace(/,rejected,blank,\d+/, ",rejected,blank,x")],
    ["quoting", swap(1, `"${lines[1]}"`)],
    ["non-ASCII", swap(originLine, lines[originLine].replace("://", "://ä"))],
    ["duplicate row", [...lines.slice(0, 2), lines[1], ...lines.slice(2)].join("\n") + "\n"],
    ["out of order", [lines[0], lines[2], lines[1], ...lines.slice(3)].join("\n") + "\n"],
    ["missing label row", lines.filter((l, i) => i !== lines.findIndex((x) => x.includes(",rejected,port_invalid,"))).join("\n") + "\n"],
  ])("refuses %s, naming no value", (_name, text) => {
    const message = refusal(text);
    expect(message).toMatch(/^refused: /);
    expect(message).not.toMatch(/example|supabase|token|user|leak|http/);
  });

  it(`refuses more than ${MAX_ORIGINS_PER_FIELD} origins for one field`, () => {
    const rows = Array.from({ length: MAX_ORIGINS_PER_FIELD + 1 }, (_, i) => ({ field: "contractors.logo_url", raw: `https://h${String(i).padStart(3, "0")}.example.com/` }));
    expect(refusal(expectedCsv(rows))).toMatch(/^refused: more than 200 origins for contractors\.logo_url/);
    expect(refusal(expectedCsv(rows.slice(1)))).toBeNull();
  });

  it("accepts empty tables (44 zero rows)", () => {
    const rows = checkOutput(expectedCsv([]));
    expect(rows).toHaveLength(44);
    expect(rows.every((r) => r[4] === "0")).toBe(true);
  });
});

describe("redact and main", () => {
  it("names the linked project <ref> and any other Supabase project by number", () => {
    const rows = redact(checkOutput(expectedCsv(FIXTURES)), SYNTHETIC_REF).filter((r) => r[2] === "origin").map((r) => r[3]);
    expect(rows).toContain("https://<ref>.supabase.co");
    expect(rows).toContain("https://<other-supabase-ref-1>.supabase.co");
    expect(rows.join(" ")).not.toMatch(/abcdefghijklmnopqrst|zyxwvutsrqponmlkjihg/);
  });

  it("prints the checked rows and a summary, or refuses its usage", () => {
    const out = main(["--project-ref", SYNTHETIC_REF], expectedCsv(FIXTURES));
    expect(out).toContain("# check passed");
    expect(out).toContain("# contractors.logo_url: origins=7 rejected=19 may_hide_origin=10");
    expect(() => main([], "")).toThrow(Refusal);
    expect(() => main(["--project-ref", "short"], expectedCsv([]))).toThrow(Refusal);
  });
});
