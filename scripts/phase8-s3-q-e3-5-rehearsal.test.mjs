// TRACE-170 (Phase 8 S3, Q-E3-5): offline tests of the E-3 format rehearsal. The rehearsal query is fixed
// synthetic constants (scripts/phase8-s3-q-e3-5-format-rehearsal.sql); its expected CLI output is
// scripts/phase8-s3-q-e3-5-expected.csv. These tests tie the two together, pin the query's shape to E-3's,
// and run the unchanged E-3 checker on the fixture and on the format differences the rehearsal looks for.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FIELDS, HEADER, LABELS, Refusal, checkOutput, main } from "./phase8-s3-e3-check.mjs";
import { OTHER_REFS, SYNTHETIC_REF } from "./phase8-s3-e3-fixtures.mjs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const SQL = read("./phase8-s3-q-e3-5-format-rehearsal.sql");
const E3_SQL = read("./phase8-s3-e3-url-origins.sql");
const EXPECTED = read("./phase8-s3-q-e3-5-expected.csv");
const CODE = SQL.replace(/--[^\n]*/g, "").trim();

const TUPLE = /^\s*\('([^']*)'(?:::text)?, '([^']*)'(?:::text)?, '([^']*)'(?:::text)?, '([^']*)'(?:::text)?, '([^']*)'(?:::text)?\),?$/gm;
const C = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const tuples = () => [...SQL.matchAll(TUPLE)].map((m) => m.slice(1));
const refusal = (fn) => { try { fn(); } catch (e) { if (e instanceof Refusal) return e.message; throw e; } return null; };

describe("rehearsal query", () => {
  it("is one SELECT of constants: no table, join, schema, function call or writing command", () => {
    expect(CODE.startsWith("select field, directive, kind, value, count\nfrom (values")).toBe(true);
    expect(CODE.split(";").length).toBe(2);
    expect(CODE.endsWith(";")).toBe(true);
    expect(CODE.match(/\bfrom\b/gi)).toHaveLength(1);
    expect(CODE).not.toMatch(/\b(join|with|union|lateral|table|where|group)\b/i);
    // the only parentheses outside string literals are the VALUES list, its tuples and the alias list
    const outsideStrings = CODE.replace(/'[^']*'/g, "''");
    expect(outsideStrings.replace(/\bfrom \(values\b|\) as r\(field, directive, kind, value, count\)/g, " @ ")).not.toMatch(/[A-Za-z_.]\s*\(/);
    expect(outsideStrings).not.toMatch(/\b[a-z_]+\.[a-z_]+\b/i);
    expect(CODE).not.toMatch(/\b(insert|update|delete|merge|create|alter|drop|grant|revoke|truncate|copy|call|do|set|lock|vacuum|refresh|notify|perform|execute)\b/i);
  });

  it("casts the first tuple to text in all five columns, as E-3's columns are all text", () => {
    const first = /from \(values\n\s*(\([^\n]*\)),\n/.exec(CODE)[1];
    expect(first.match(/'::text/g)).toHaveLength(5);
  });

  it("has E-3's column order and ordering clause", () => {
    expect(E3_SQL).toContain("select field, directive, kind, value, count from (");
    const order = 'order by field collate "C", kind collate "C", value collate "C";';
    expect(E3_SQL.trimEnd().endsWith(order)).toBe(true);
    expect(CODE.endsWith(order)).toBe(true);
  });

  it("has E-3's row shape: 44 label rows, one per field and label, and origin rows with count '-'", () => {
    const rows = tuples();
    expect(rows).toHaveLength(53);
    expect(CODE.match(/^\s*\('/gm)).toHaveLength(53);
    for (const [field, directive] of FIELDS) {
      const mine = rows.filter((r) => r[0] === field);
      expect(mine.every((r) => r[1] === directive)).toBe(true);
      expect(mine.filter((r) => r[2] === "rejected").map((r) => r[3])).toEqual(LABELS);
      expect(mine.filter((r) => r[2] === "origin").length).toBeGreaterThan(0);
    }
    for (const r of rows.filter((x) => x[2] === "origin")) expect(r[4]).toBe("-");
  });

  it("produces exactly the committed fixture once sorted as collate \"C\" sorts", () => {
    const rows = tuples().sort((a, b) => C(a[0], b[0]) || C(a[2], b[2]) || C(a[3], b[3]));
    expect([HEADER, ...rows.map((r) => r.join(","))].join("\n") + "\n").toBe(EXPECTED);
  });
});

describe("expected fixture", () => {
  it("has the format the checker requires: one header, LF only, one trailing LF, no quoting", () => {
    expect(EXPECTED.split("\n")[0]).toBe(HEADER);
    expect(EXPECTED).not.toContain("\r");
    expect(EXPECTED).not.toContain('"');
    expect(EXPECTED.endsWith("\n")).toBe(true);
    expect(EXPECTED.endsWith("\n\n")).toBe(false);
    expect(EXPECTED.split("\n")).toHaveLength(55); // 54 lines and the empty string after the last LF
    expect(Buffer.byteLength(EXPECTED)).toBe(3130);
  });

  it("is pinned by its SHA-256, the value the runbook compares", () => {
    expect(createHash("sha256").update(EXPECTED).digest("hex")).toBe(
      "15b49e442ec7355d820f84376a743042af2c28f3a09d7d85198bd4dd5a58c5e4",
    );
  });

  it("uses only synthetic hosts", () => {
    const origins = checkOutput(EXPECTED).filter((r) => r[2] === "origin").map((r) => r[3]);
    for (const o of origins) {
      expect(o, o).toMatch(new RegExp(`(\\.example\\.(com|org)(:8080)?$|^https://198\\.51\\.100\\.7$|^https://player\\.vimeo\\.com$|(${SYNTHETIC_REF}|${OTHER_REFS[0]})\\.(storage\\.)?supabase\\.co(:54321)?$)`));
    }
  });
});

describe("unchanged E-3 checker on the fixture", () => {
  it("passes with the synthetic reference and prints the expected redacted rows and summary", () => {
    const out = main(["--project-ref", SYNTHETIC_REF], EXPECTED);
    const lines = out.trimEnd().split("\n");
    expect(lines[0]).toBe(HEADER);
    expect(lines.filter((l) => l.includes(",origin,"))).toEqual([
      "contractor_gallery.image_url,img-src,origin,https://<ref>.storage.supabase.co,-",
      "contractor_gallery.image_url,img-src,origin,https://photos.example.com,-",
      "contractors.logo_url,img-src,origin,http://img.example.org:8080,-",
      "contractors.logo_url,img-src,origin,https://198.51.100.7,-",
      "contractors.logo_url,img-src,origin,https://<ref>.supabase.co,-",
      "contractors.logo_url,img-src,origin,https://<other-supabase-ref-1>.supabase.co,-",
      "contractors.video_url,media-src,origin,https://media.example.com,-",
      "contractors.video_url,media-src,origin,https://player.vimeo.com,-",
      "job_photos.photo_url,img-src,origin,http://<ref>.supabase.co:54321,-",
    ]);
    expect(lines.slice(-5)).toEqual([
      "# check passed",
      "# contractor_gallery.image_url: origins=2 rejected=4 may_hide_origin=3",
      "# contractors.logo_url: origins=4 rejected=15 may_hide_origin=0",
      "# contractors.video_url: origins=2 rejected=6 may_hide_origin=0 data_or_blob_outside_policy=2",
      "# job_photos.photo_url: origins=1 rejected=1024 may_hide_origin=0",
    ]);
    expect(out).not.toContain(SYNTHETIC_REF);
    expect(out).not.toContain(OTHER_REFS[0]);
  });

  // Each format difference the rehearsal is meant to find, applied to the fixture, and the checker's answer.
  const lines = EXPECTED.trimEnd().split("\n");
  const sortedColumns = (l) => { const [f, d, k, v, n] = l.split(","); return [n, d, f, k, v].join(","); };
  it.each([
    ["columns in name order (JSON keys sorted)", lines.map(sortedColumns).join("\n") + "\n", "refused: header"],
    ["CRLF line endings", EXPECTED.replace(/\n/g, "\r\n"), "refused: carriage return"],
    ["every field quoted", [lines[0], ...lines.slice(1).map((l) => l.split(",").map((c) => `"${c}"`).join(","))].join("\n") + "\n", "refused: characters outside printable ASCII, or quoting"],
    ["header quoted", EXPECTED.replace(HEADER, HEADER.split(",").map((c) => `"${c}"`).join(",")), "refused: header"],
    ["no header", lines.slice(1).join("\n") + "\n", "refused: header"],
    ["header upper case", EXPECTED.replace(HEADER, HEADER.toUpperCase()), "refused: header"],
    ["rows in another order", [lines[0], ...lines.slice(1).reverse()].join("\n") + "\n", "refused: order or duplicate"],
    ["a row lost (truncated output)", lines.slice(0, -1).join("\n") + "\n", "refused: rejected rows for job_photos.photo_url"],
    ["a blank line between rows", [lines[0], "", ...lines.slice(1)].join("\n") + "\n", "refused: characters outside printable ASCII, or quoting"],
    ["count rendered as a number with a decimal", EXPECTED.replace(",relative,1024", ",relative,1024.0"), "refused: rejected row"],
    ["'-' rendered as NULL (empty)", EXPECTED.replace("https://photos.example.com,-", "https://photos.example.com,"), "refused: origin row"],
    ["a notice line in stdout", `NOTICE: something\n${EXPECTED}`, "refused: header"],
    ["empty output", "", "refused: empty output"],
  ])("%s: %s", (_name, text, message) => {
    expect(refusal(() => main(["--project-ref", SYNTHETIC_REF], text))).toBe(message);
  });

  it("is indifferent to a missing trailing LF or one extra, which byte comparison catches instead", () => {
    expect(refusal(() => main(["--project-ref", SYNTHETIC_REF], EXPECTED.slice(0, -1)))).toBeNull();
    expect(refusal(() => main(["--project-ref", SYNTHETIC_REF], `${EXPECTED}\n`))).toBe("refused: characters outside printable ASCII, or quoting");
  });
});
