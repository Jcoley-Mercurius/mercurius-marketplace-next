// TRACE-170 (Phase 8 S3, evidence E-3): offline tests of the E-3 checker and of the reference model of the
// E-3 query. All inputs are synthetic (scripts/phase8-s3-e3-fixtures.mjs). The SQL itself is exercised against
// a throwaway database by scripts/phase8-s3-e3-synthetic-check.mjs, which compares it with this model.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  APP_VIMEO, APP_YOUTUBE, ERROR_CLASSES, FIELDS, HEADER, LABELS, MAX_ORIGINS_PER_FIELD, Refusal, checkOutput, classify,
  errorClass, expectedCsv, main, redact,
} from "./phase8-s3-e3-check.mjs";
import { FIXTURES, FORBIDDEN_IN_OUTPUT, OTHER_REFS, SYNTHETIC_REF } from "./phase8-s3-e3-fixtures.mjs";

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
      `contractor_gallery.image_url https://${SYNTHETIC_REF}.storage.supabase.co`,
      `contractor_gallery.image_url https://${SYNTHETIC_REF}.supabase.co`,
      "contractor_gallery.image_url https://photos.example.com",
      "contractor_gallery.image_url https://port.example.com:65535",
      "contractor_gallery.image_url https://xn--bcher-kva.example",
      "contractors.logo_url http://img.example.org:8080",
      "contractors.logo_url https://198.51.100.7",
      `contractors.logo_url https://${SYNTHETIC_REF}.supabase.co`,
      "contractors.logo_url https://cdn.example.com",
      "contractors.logo_url https://img.example.com",
      `contractors.logo_url https://${OTHER_REFS[0]}.storage.supabase.co`,
      "contractors.logo_url https://padded.example.net",
      `contractors.logo_url https://${OTHER_REFS[1]}.functions.supabase.co`,
      `contractors.logo_url https://${OTHER_REFS[1]}.supabase.co`,
      `contractors.video_url https://${SYNTHETIC_REF}.supabase.co`,
      "contractors.video_url https://media.example.com",
      "contractors.video_url https://player.vimeo.com",
      "contractors.video_url https://vimeo.com",
      "contractors.video_url https://www.youtube.com",
      "contractors.video_url https://youtu.be",
      "contractors.video_url https://youtube.com",
      `contractors.video_url https://${OTHER_REFS[1]}.supabase.in`,
      `job_photos.photo_url http://${SYNTHETIC_REF}.supabase.co:54321`,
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
    // the check's name only: no line number or line count (review correction, S3 record §16)
    expect(message).not.toMatch(/[0-9]|lines?=/);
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
  const origins = (values) => values.map((v, i) => ["contractors.logo_url", "img-src", "origin", v, "-", i]);
  const redacted = (values, ref = SYNTHETIC_REF) => redact(origins(values), ref).map((r) => r[3]);
  const R = SYNTHETIC_REF;
  const [O1, O2] = OTHER_REFS;

  it("names the linked project <ref> and any other Supabase project by number, in every host form", () => {
    const rows = redact(checkOutput(expectedCsv(FIXTURES)), SYNTHETIC_REF).filter((r) => r[2] === "origin").map((r) => `${r[0]} ${r[3]}`);
    expect(rows).toEqual(expect.arrayContaining([
      "contractor_gallery.image_url https://<ref>.storage.supabase.co",
      "contractor_gallery.image_url https://<ref>.supabase.co",
      "contractors.logo_url https://<other-supabase-ref-1>.storage.supabase.co",
      "contractors.logo_url https://<other-supabase-ref-2>.functions.supabase.co",
      "contractors.logo_url https://<other-supabase-ref-2>.supabase.co",
      "contractors.video_url https://<other-supabase-ref-2>.supabase.in",
      "job_photos.photo_url http://<ref>.supabase.co:54321",
    ]));
    expect(rows.join(" ")).not.toMatch(new RegExp([R, ...OTHER_REFS].join("|")));
  });

  it("keeps the service labels and the port, and redacts Storage and Functions hosts (review finding F-1)", () => {
    expect(redacted([
      `https://${R}.storage.supabase.co`, `https://${R}.functions.supabase.co`, `https://${R}.supabase.in:8443`,
      `http://${R}.supabase.co:54321`, `https://${R}.storage.supabase.co:9000`,
    ])).toEqual([
      "https://<ref>.storage.supabase.co", "https://<ref>.functions.supabase.co", "https://<ref>.supabase.in:8443",
      "http://<ref>.supabase.co:54321", "https://<ref>.storage.supabase.co:9000",
    ]);
  });

  it("gives one other project one alias across host forms and fields, numbered in reference order", () => {
    const rows = [
      ["contractors.logo_url", "img-src", "origin", `https://${O2}.functions.supabase.co`, "-"],
      ["contractors.video_url", "media-src", "origin", `https://${O2}.supabase.in`, "-"],
      ["contractors.video_url", "media-src", "origin", `https://${O1}.supabase.co:8443`, "-"],
      ["job_photos.photo_url", "img-src", "origin", `https://${O2}.storage.supabase.co`, "-"],
      ["job_photos.photo_url", "img-src", "origin", `https://${O1}.storage.supabase.co`, "-"],
    ];
    expect(redact(rows, R).map((r) => r[3])).toEqual([
      "https://<other-supabase-ref-2>.functions.supabase.co", "https://<other-supabase-ref-2>.supabase.in",
      "https://<other-supabase-ref-1>.supabase.co:8443", "https://<other-supabase-ref-2>.storage.supabase.co",
      "https://<other-supabase-ref-1>.storage.supabase.co",
    ]);
  });

  // The first label is always treated as a reference (here "cdn", which sorts first), so nothing is missed.
  it("also redacts a reference-shaped label after the first, and leaves other hosts alone", () => {
    expect(redacted([`https://cdn.${R}.supabase.co`, `https://cdn.${O1}.storage.supabase.co`])).toEqual([
      "https://<other-supabase-ref-1>.<ref>.supabase.co", "https://<other-supabase-ref-1>.<other-supabase-ref-2>.storage.supabase.co",
    ]);
    const untouched = ["https://supabase.co", "https://supabase.co.example.com", "https://x.notsupabase.co", "https://x.supabase.com", "https://cdn.example.com:8443"];
    expect(redacted(untouched)).toEqual(untouched);
    expect(redact([["contractors.logo_url", "img-src", "rejected", "blank", "3"]], R)).toEqual([["contractors.logo_url", "img-src", "rejected", "blank", "3"]]);
  });

  it("refuses if the linked reference survives outside a Supabase host", () => {
    expect(() => redact(origins([`https://${R}.example.com`]), R)).toThrow(/^refused: linked project reference outside a Supabase host$/);
    expect(() => redact(origins([`https://x${R}.supabase.co.example.com`]), R)).toThrow(Refusal);
  });

  it("prints the checked rows and a summary, or refuses its usage", () => {
    const out = main(["--project-ref", SYNTHETIC_REF], expectedCsv(FIXTURES));
    expect(out).toContain("# check passed");
    expect(out).toContain("# contractors.logo_url: origins=9 rejected=19 may_hide_origin=10");
    expect(() => main([], "")).toThrow(Refusal);
    expect(() => main(["--project-ref", "short"], expectedCsv([]))).toThrow(Refusal);
    expect(() => main(["x", "--project-ref", SYNTHETIC_REF], expectedCsv([]))).toThrow(Refusal);
  });

  it("flags direct-video data: and blob: counts, which the deployed policy blocks (review finding F-2)", () => {
    const out = main(["--project-ref", SYNTHETIC_REF], expectedCsv(FIXTURES));
    expect(out).toContain("# contractors.video_url: origins=8 rejected=4 may_hide_origin=0 data_or_blob_outside_policy=2");
    expect(out).toContain("# contractors.logo_url: origins=9 rejected=19 may_hide_origin=10\n");
    const images = expectedCsv([{ field: "contractors.logo_url", raw: "data:image/png;base64,AA" }, { field: "job_photos.photo_url", raw: "blob:https://a.example/1" }]);
    expect(main(["--project-ref", SYNTHETIC_REF], images)).toContain("data_or_blob_outside_policy=0");
  });
});

describe("failed query: exit status and error class only", () => {
  const LEAK = "https://leak.example.com/vendor-media/x.png?token=secret-value";

  it.each([
    ["", "no_stderr"],
    ["Unauthorized", "auth"],
    ["unexpected status 403: Forbidden", "forbidden"],
    ["Cannot find project ref. Have you run supabase link?", "not_linked"],
    ["unexpected status 429: Too Many Requests", "rate_limited"],
    ["ERROR: canceling statement due to statement timeout (SQLSTATE 57014)", "timeout"],
    ["dial tcp: lookup api.example: no such host", "network"],
    ["ERROR: permission denied for table contractors (SQLSTATE 42501)", "permission"],
    [`ERROR: invalid input syntax near "${LEAK}" (SQLSTATE 22P02)`, "sql"],
    ["unexpected status 502: Bad Gateway", "server"],
    [`something else entirely ${LEAK}`, "unrecognized"],
  ])("classifies %j as %s", (stderr, cls) => {
    expect(errorClass(stderr)).toBe(cls);
    const out = main(["--query-failed", "1"], stderr);
    expect(out).toBe(`query failed: exit=1 class=${cls}\n`);
    expect(out).not.toMatch(/leak|token|secret|example|contractors|SQLSTATE/);
  });

  it("prints only names from the fixed list", () => {
    expect(ERROR_CLASSES.map(([name]) => name).every((n) => /^[a-z_]+$/.test(n))).toBe(true);
  });

  it("requires an exit status of 1 to 255, and nothing else", () => {
    for (const argv of [["--query-failed"], ["--query-failed", "0"], ["--query-failed", "256"], ["--query-failed", "01"],
      ["--query-failed", "x"], ["--query-failed", "1", "--project-ref"]]) {
      expect(() => main(argv, "ERROR"), JSON.stringify(argv)).toThrow(Refusal);
    }
    expect(main(["--query-failed", "255"], "")).toBe("query failed: exit=255 class=no_stderr\n");
  });
});
