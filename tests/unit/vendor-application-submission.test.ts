// TRACE-216: the submission truth table. Only 400/429 mean "not submitted"; only a 201 with an
// application id means "saved"; after a save every failure still ends in a receipt.
import { describe, expect, it, vi } from "vitest";
import { attachmentSummary, submitVendorApplication, type DocumentInput, type SubmissionProgress } from "@/lib/vendorApplication/submission";

const APPLICATION_ID = "11111111-2222-4333-8444-555555555555";
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const documents: DocumentInput[] = ["a", "b"].map((id) => ({ id, file: new Blob(["x"], { type: "application/pdf" }) }));
const created = (uploads = documents.map(({ id }) => ({ clientId: id, path: `path-${id}`, token: `token-${id}` }))) =>
  json(201, { applicationId: APPLICATION_ID, uploads, finalizeToken: "finalize", uploadWarning: null });

function run(responses: Array<Response | Error | (() => Promise<Response>)>, options: { docs?: DocumentInput[]; upload?: (instruction: { clientId: string }) => Promise<boolean>; timeoutMs?: number } = {}) {
  const queue = [...responses];
  const fetchMock = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
    const next = queue.shift();
    if (!next) throw new Error("unexpected request");
    if (next instanceof Error) throw next;
    if (typeof next === "function") {
      return await Promise.race([next(), new Promise<Response>((_, reject) => init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError"))))]);
    }
    return next;
  });
  const upload = vi.fn(options.upload ?? (async () => true));
  const progress: SubmissionProgress[] = [];
  const outcome = submitVendorApplication({ application: {}, documents: [], intake: {} }, options.docs ?? [], {
    fetch: fetchMock as unknown as typeof fetch, upload, onProgress: (value) => progress.push(value), timeoutMs: options.timeoutMs,
  });
  return { outcome, fetchMock, upload, progress };
}

describe("before a save is confirmed", () => {
  it("reports 400 as not submitted, with the route's sentence", async () => {
    const { outcome, fetchMock } = run([json(400, { error: "A selected service is no longer available." })]);
    expect(await outcome).toEqual({ kind: "not_submitted", reason: "validation", message: "A selected service is no longer available." });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("reports 429 as not submitted", async () => {
    expect(await run([json(429, { error: "Please wait." })]).outcome).toEqual({ kind: "not_submitted", reason: "refused", message: "Please wait." });
  });
  it("does not echo an oversized or non-text error body", async () => {
    expect(await run([json(400, { error: "x".repeat(301) })]).outcome).toMatchObject({ message: null });
    expect(await run([json(400, { error: { stack: "trace" } })]).outcome).toMatchObject({ message: null });
  });
  it.each([
    ["a 500", json(500, { error: "Application could not be saved." })],
    ["a 502 with HTML", new Response("<html>", { status: 502 })],
    ["a transport error", new TypeError("Failed to fetch")],
    ["a 201 without an id", json(201, { uploads: [] })],
    ["a 201 with a malformed id", json(201, { applicationId: "42" })],
    ["a 201 with an unreadable body", new Response("{", { status: 201 })],
    ["a 200", json(200, { applicationId: APPLICATION_ID })],
    ["a 403", json(403, { error: "no" })],
  ])("treats %s as an unconfirmed save and sends nothing more", async (_name, response) => {
    const { outcome, fetchMock, upload } = run([response], { docs: documents });
    expect(await outcome).toEqual({ kind: "unconfirmed" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(upload).not.toHaveBeenCalled();
  });
  it("treats a timeout as an unconfirmed save", async () => {
    const { outcome, fetchMock } = run([() => new Promise<Response>(() => {})], { timeoutMs: 10 });
    expect(await outcome).toEqual({ kind: "unconfirmed" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("after a save is confirmed", () => {
  it("is received with no document requests when none were selected", async () => {
    const { outcome, fetchMock, upload } = run([created([])]);
    expect(await outcome).toEqual({ kind: "received", selected: 0, confirmed: 0 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(upload).not.toHaveBeenCalled();
  });
  it("counts only what finalization confirms", async () => {
    const { outcome, fetchMock, progress } = run([created(), json(200, { applicationId: APPLICATION_ID, documentPaths: [], attachedCount: 2 })], { docs: documents });
    expect(await outcome).toEqual({ kind: "received", selected: 2, confirmed: 2 });
    expect(JSON.parse(fetchMock.mock.calls[1][1]!.body as string)).toEqual({ applicationId: APPLICATION_ID, finalizeToken: "finalize", paths: ["path-a", "path-b"] });
    expect(progress.map((value) => value.phase)).toEqual(expect.arrayContaining(["saving", "uploading", "finalizing"]));
    expect(progress.at(-1)!.documents).toEqual({ a: "transferred", b: "transferred" });
  });
  it("finalizes only the files that transferred", async () => {
    const { outcome, fetchMock } = run([created(), json(200, { applicationId: APPLICATION_ID, attachedCount: 1 })],
      { docs: documents, upload: async ({ clientId }) => clientId === "a" });
    expect(await outcome).toEqual({ kind: "received", selected: 2, confirmed: 1 });
    expect(JSON.parse(fetchMock.mock.calls[1][1]!.body as string).paths).toEqual(["path-a"]);
  });
  it("skips finalization when nothing transferred", async () => {
    const { outcome, fetchMock } = run([created()], { docs: documents, upload: async () => { throw new Error("storage down"); } });
    expect(await outcome).toEqual({ kind: "received", selected: 2, confirmed: 0 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("marks a file with no upload instruction as not transferred", async () => {
    const { outcome, upload, progress } = run([created([{ clientId: "a", path: "path-a", token: "token-a" }]), json(200, { applicationId: APPLICATION_ID, attachedCount: 1 })], { docs: documents });
    expect(await outcome).toEqual({ kind: "received", selected: 2, confirmed: 1 });
    expect(upload).toHaveBeenCalledTimes(1);
    expect(progress.at(-1)!.documents.b).toBe("not_transferred");
  });
  it.each([
    ["a finalize 500", json(500, { error: "x" })],
    ["a finalize refusal", json(403, { error: "x" })],
    ["a finalize transport error", new TypeError("Failed to fetch")],
    ["an unreadable finalize body", new Response("{", { status: 200 })],
    ["a finalize answer for another application", json(200, { applicationId: "99999999-2222-4333-8444-555555555555", attachedCount: 2 })],
    ["a count larger than what was sent", json(200, { applicationId: APPLICATION_ID, attachedCount: 3 })],
    ["a non-integer count", json(200, { applicationId: APPLICATION_ID, attachedCount: "2" })],
  ])("stays received with zero confirmed after %s", async (_name, response) => {
    const { outcome, fetchMock } = run([created(), response], { docs: documents });
    expect(await outcome).toEqual({ kind: "received", selected: 2, confirmed: 0 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it("stays received when the upload instructions or token are missing", async () => {
    expect(await run([json(201, { applicationId: APPLICATION_ID })], { docs: documents }).outcome).toEqual({ kind: "received", selected: 2, confirmed: 0 });
    expect(await run([json(201, { applicationId: APPLICATION_ID, uploads: [{ clientId: "a", path: "p", token: "t" }], finalizeToken: "" })], { docs: documents }).outcome)
      .toEqual({ kind: "received", selected: 2, confirmed: 0 });
  });
  it("survives a progress listener that throws", async () => {
    const outcome = await submitVendorApplication({}, [], { fetch: (async () => created([])) as unknown as typeof fetch, upload: async () => true, onProgress: () => { throw new Error("render"); } });
    expect(outcome.kind).toBe("received");
  });
});

describe("receipt wording inputs", () => {
  it("separates none, all and partial", () => {
    expect(attachmentSummary({ selected: 0, confirmed: 0 })).toEqual({ state: "none", unresolved: 0 });
    expect(attachmentSummary({ selected: 2, confirmed: 2 })).toEqual({ state: "all", unresolved: 0 });
    expect(attachmentSummary({ selected: 3, confirmed: 1 })).toEqual({ state: "partial", unresolved: 2 });
  });
});
