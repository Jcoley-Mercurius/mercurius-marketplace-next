// TRACE-162 (Phase 7 O1): the 11 API routes and two helpers that logged raw values now log
// only through the allowlisted operational logger. Synthetic sentinels and fake Supabase
// clients only; no network, database or provider.
//
// Asserted for every route:
// - no sentinel (email, phone, ZIP, token, key, storage path, reason, free text, service key,
//   database or provider message) appears in any log line, and every line has exactly the
//   v2 keys;
// - one server correlation ID per request, shared by its route and helper lines, never read
//   from the request, and different between requests;
// - a failing log sink leaves the status, body and headers exactly as they are with a working one.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const world = vi.hoisted(() => {
  type Result = { data: unknown; error: unknown };
  const ok = (data: unknown = null): Result => ({ data, error: null });
  return {
    ok,
    rpc: ((() => ok()) as (name: string, args: Record<string, unknown>) => Result),
    table: (): Result => ok(),
    move: (): Result => ok(),
    remove: (): Result => ok(),
    list: (): Result => ok([]),
    signedUpload: (): Result => ok({ token: "t" }),
    generateLink: (): Result => ok({ properties: { hashed_token: "h" } }),
    user: { id: "a0000000-0000-4000-8000-0000000000a0" } as { id: string } | null,
    grant: null as { applicationId: string; paths: string[] } | null,
    serviceThrows: null as unknown,
  };
});

function fakeClient() {
  return {
    rpc: async (name: string, args: Record<string, unknown>) => world.rpc(name, args),
    auth: {
      getUser: async () => ({ data: { user: world.user }, error: null }),
      admin: { generateLink: async () => world.generateLink() },
    },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => world.table() }) }) }),
    storage: {
      from: () => ({
        move: async () => world.move(),
        remove: async () => world.remove(),
        list: async () => world.list(),
        createSignedUploadUrl: async () => world.signedUpload(),
      }),
    },
  };
}

vi.mock("@supabase/supabase-js", () => ({ createClient: () => fakeClient() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => fakeClient() }));
vi.mock("@/lib/env/server", () => ({
  getServiceSupabaseEnvironment: () => ({
    supabaseUrl: "http://127.0.0.1:1",
    serviceRoleKey: "synthetic-service-role-key-SENTINEL-0000",
  }),
}));
vi.mock("@/lib/earlyAccessServer", () => ({
  earlyAccessServiceClient: () => {
    if (world.serviceThrows) throw world.serviceThrows;
    return fakeClient();
  },
}));
vi.mock("@/server/analytics", () => ({ captureServerAnalytics: () => {} }));
vi.mock("@/lib/vendorApplicationUploadToken", () => ({ verifyVendorDocumentUploadGrant: () => world.grant }));
// The real logger, with its ID minting observed: one ID per request, used by every line.
vi.mock("@/lib/observability/operationalLog", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/observability/operationalLog")>();
  return { ...actual, createCorrelationId: vi.fn(actual.createCorrelationId) };
});

import { POST as earlyAccessPost } from "@/app/api/early-access/route";
import { POST as earlyAccessManagePost } from "@/app/api/early-access/manage/route";
import { POST as unsubscribePost } from "@/app/api/early-access/unsubscribe/route";
import { GET as coverageGet } from "@/app/api/request-coverage/route";
import { POST as invitationOpenPost } from "@/app/api/invitations/open/route";
import { POST as renewalUploadPost } from "@/app/api/renewal-documents/route";
import { POST as renewalRetentionPost } from "@/app/api/renewal-documents/retention/route";
import { POST as renewalUploadRetentionPost } from "@/app/api/renewal-documents/uploads/retention/route";
import { POST as applicationRetentionPost } from "@/app/api/vendor-applications/retention/route";
import { POST as applicationDocumentsPost } from "@/app/api/vendor-applications/documents/route";
import { POST as draftEmailPost } from "@/app/api/admin/package-draft-emails/route";
import { NextRequest } from "next/server";
import { createCorrelationId } from "@/lib/observability/operationalLog";

const SENTINEL = {
  email: "sentinel.person@example.test",
  phone: "239-555-0177",
  firstName: "Sentinelfirstname",
  zip: "33977",
  serviceKey: "synthetic-service-role-key-SENTINEL-0000",
  unsubscribeToken: "SENTINELunsubscribetoken".padEnd(64, "u"),
  manageToken: "SENTINELmanagetoken".padEnd(64, "m"),
  invitationKey: "SENTINELKEY".padEnd(43, "k"),
  finalizeToken: "v1.SENTINELPAYLOAD.SENTINELSIGNATURE",
  fileName: "sentinel_scan",
  reason: "Sentinel retention reason text",
  retentionKey: "sentinel-idempotency-key",
  dbMessage: "SENTINEL database message",
  dbDetail: "SENTINEL database detail",
  dbHint: "SENTINEL database hint",
  storageMessage: "SENTINEL storage message",
  authMessage: "SENTINEL auth message",
  correlationHeader: "SENTINEL-client-correlation",
  vendorName: "Sentinel Vendor LLC",
  recipient: "sentinel.vendor@example.test",
};

const V2_KEYS = [
  "schema", "ts", "level", "env", "release", "event", "route", "correlation_id", "application_id",
  "attempt", "mode", "outcome", "error_code", "duration_ms", "source_kind", "source_id",
].sort();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const IDS = {
  contractor: "c0000000-0000-4000-8000-0000000000c0",
  document: "d0000000-0000-4000-8000-0000000000d0",
  application: "e0000000-0000-4000-8000-0000000000e0",
  file: "f0000000-0000-4000-8000-0000000000f0",
  attempt: "b0000000-0000-4000-8000-0000000000b0",
  draft: "aa000000-0000-4000-8000-0000000000aa",
};
const renewalPath = `renewals/${IDS.contractor}/license/${IDS.file}-${SENTINEL.fileName}.pdf`;
const applicationPath = `${IDS.application}/license/${IDS.file}-${SENTINEL.fileName}.pdf`;

/** A database error carrying sentinel text in every free-text field, and a stack. */
function databaseError(code = "XX000") {
  const error = new Error(`${SENTINEL.dbMessage} for ${SENTINEL.email} ${SENTINEL.phone} at ${renewalPath}`);
  return Object.assign(error, { code, details: SENTINEL.dbDetail, hint: SENTINEL.dbHint });
}
function storageError() {
  return {
    name: "StorageApiError",
    __isStorageError: true,
    message: `${SENTINEL.storageMessage}: ${applicationPath}`,
    statusCode: "404",
  };
}
/** A value whose every property read throws. */
const hostileError = new Proxy({}, { get() { throw new Error(SENTINEL.dbMessage); }, has() { throw new Error(SENTINEL.dbMessage); } });

type Line = Record<string, unknown>;

function captureLogs(options: { throwing?: boolean } = {}) {
  const raw: string[] = [];
  const sink = (...args: unknown[]) => {
    raw.push(args.map(String).join(" "));
    if (options.throwing) throw new Error("log sink unavailable");
  };
  for (const level of ["info", "warn", "error", "log", "debug"] as const) vi.spyOn(console, level).mockImplementation(sink);
  return { raw, lines: () => raw.map((line) => JSON.parse(line) as Line) };
}

/** Every line is a v2 record with exactly the allowlisted keys and no sentinel anywhere. */
function expectClean(raw: string[]) {
  expect(raw.length).toBeGreaterThan(0);
  for (const text of raw) {
    const line = JSON.parse(text) as Line;
    expect(Object.keys(line).sort()).toEqual(V2_KEYS);
    expect(line.schema).toBe("mercurius.oplog.v2");
    expect(line.correlation_id).toMatch(UUID);
    for (const key of ["application_id", "source_id"]) {
      if (line[key] !== null) expect(line[key]).toMatch(UUID);
    }
    // IDs are UUIDs (hex), so a numeric sentinel could only appear inside one by chance; check
    // the rest of the line.
    const rest = Object.fromEntries(
      Object.entries(line).filter(([key]) => !["correlation_id", "application_id", "source_id", "ts"].includes(key)),
    );
    const visible = JSON.stringify(rest);
    for (const value of Object.values(SENTINEL)) expect(visible).not.toContain(value);
    expect(text).not.toMatch(/SENTINEL|sentinel|stack|Error:|https?:\/\/|@example/);
  }
}

function json(url: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-correlation-id": SENTINEL.correlationHeader, ...headers },
    body: JSON.stringify(body),
  });
}

async function snapshot(response: Response) {
  return {
    status: response.status,
    body: await response.text(),
    headers: [...response.headers.entries()].sort(),
  };
}

const guard = { trap: "", elapsedMs: 10_000 };
const preparedMove = (path: string, extra: Record<string, unknown> = {}) => ({
  replay: false,
  storage_path: path,
  action: "quarantined",
  from_bucket: "vendor-documents",
  to_bucket: "vendor-documents-quarantine",
  ...extra,
});

type Scenario = {
  name: string;
  setup: () => void;
  call: () => Promise<Response>;
  status: number;
  events: string[];
  route: string;
  /** Fields every line of this request carries. */
  expect?: Partial<Line>;
};

const scenarios: Scenario[] = [
  {
    name: "early access: database failure inside the helper",
    setup: () => {
      world.rpc = () => ({ data: null, error: databaseError() });
    },
    call: () => earlyAccessPost(json("http://localhost/api/early-access", {
      kind: "early_access", email: SENTINEL.email, zip_code: "33901", first_name: SENTINEL.firstName,
      service_ids: ["lawn-mowing"], still_exploring: false, marketing_opt_in: false, intake: guard,
    })),
    status: 500,
    events: ["early_access_submission.failed"],
    route: "early_access_submit",
    expect: { error_code: "db_error", outcome: "failed", level: "error" },
  },
  {
    name: "early access: intake refusal logged by the helper under the route's trace",
    setup: () => {
      world.rpc = (name) => name === "r0_zip_in_lee" ? world.ok(true) : name === "intake_record_submission" ? world.ok("email_limit") : world.ok();
    },
    call: () => earlyAccessPost(json("http://localhost/api/early-access", {
      kind: "early_access", email: SENTINEL.email, zip_code: "33901", service_ids: ["lawn-mowing"],
      still_exploring: false, marketing_opt_in: false, intake: guard,
    })),
    status: 429,
    events: ["early_access_submission.refused"],
    route: "early_access_submit",
    expect: { error_code: "intake_email_limit", outcome: "refused", level: "warn" },
  },
  {
    name: "early access: honeypot refusal",
    setup: () => {},
    call: () => earlyAccessPost(json("http://localhost/api/early-access", {
      kind: "early_access", email: SENTINEL.email, zip_code: "33901", intake: { trap: SENTINEL.phone, elapsedMs: 10_000 },
    })),
    status: 429,
    events: ["early_access_submission.refused"],
    route: "early_access_submit",
    expect: { error_code: "intake_trap" },
  },
  {
    name: "early-access management: configuration failure",
    setup: () => {
      world.serviceThrows = new Error(`Environment configuration error: ${SENTINEL.serviceKey}`);
    },
    call: () => earlyAccessManagePost(json("http://localhost/api/early-access/manage", {
      token: SENTINEL.manageToken, action: "update", email: SENTINEL.email,
    })),
    status: 500,
    events: ["early_access_manage.failed"],
    route: "early_access_manage",
    expect: { error_code: "config_missing" },
  },
  {
    name: "marketing unsubscribe: failure with the token in the query string",
    setup: () => {
      world.serviceThrows = databaseError("08006");
    },
    call: () => unsubscribePost(new NextRequest(
      `http://localhost/api/early-access/unsubscribe?token=${SENTINEL.unsubscribeToken}`,
      { method: "POST" },
    )),
    status: 500,
    events: ["marketing_unsubscribe.failed"],
    route: "marketing_unsubscribe",
    expect: { error_code: "db_unavailable" },
  },
  {
    name: "request coverage: lookup failure (the ZIP is not logged)",
    setup: () => {
      world.table = () => ({ data: null, error: databaseError() });
    },
    call: () => coverageGet(new Request(`http://localhost/api/request-coverage?zip=${SENTINEL.zip}`)),
    status: 503,
    events: ["request_coverage.failed"],
    route: "request_coverage",
    expect: { error_code: "db_error" },
  },
  {
    name: "invitation open: refusal over the hourly limit",
    setup: () => {
      world.rpc = () => ({ data: null, error: { code: "P0001", message: SENTINEL.dbMessage, details: "open_limit" } });
    },
    call: () => invitationOpenPost(json("http://localhost/api/invitations/open", { invitation: IDS.attempt, key: SENTINEL.invitationKey })),
    status: 410,
    events: ["invitation_open.refused"],
    route: "invitation_open",
    expect: { error_code: "invitation_open_limit", source_kind: "provider_invitation", source_id: IDS.attempt, level: "warn" },
  },
  {
    name: "invitation open: refusal of a wrong key",
    setup: () => {
      world.rpc = () => ({ data: null, error: { code: "P0001", message: SENTINEL.dbMessage, details: SENTINEL.dbDetail } });
    },
    call: () => invitationOpenPost(json("http://localhost/api/invitations/open", { invitation: IDS.attempt, key: SENTINEL.invitationKey })),
    status: 410,
    events: ["invitation_open.refused"],
    route: "invitation_open",
    expect: { error_code: "invitation_link_invalid" },
  },
  {
    name: "invitation open: Auth failure after the database named the recipient",
    setup: () => {
      world.rpc = () => world.ok({ email: SENTINEL.email });
      world.generateLink = () => ({
        data: null,
        error: { name: "AuthApiError", __isAuthError: true, code: "user_not_found", message: `${SENTINEL.authMessage} ${SENTINEL.email}` },
      });
    },
    call: () => invitationOpenPost(json("http://localhost/api/invitations/open", { invitation: IDS.attempt, key: SENTINEL.invitationKey })),
    status: 503,
    events: ["invitation_open.failed"],
    route: "invitation_open",
    expect: { error_code: "auth_error", source_id: IDS.attempt, level: "error" },
  },
  {
    name: "renewal upload authorization: storage failure",
    setup: () => {
      world.rpc = () => world.ok({ contractor_id: IDS.contractor });
      world.signedUpload = () => ({ data: null, error: storageError() });
    },
    call: () => renewalUploadPost(json("http://localhost/api/renewal-documents", {
      kind: "license", file: { name: `${SENTINEL.fileName}.pdf`, type: "application/pdf", size: 1000 },
    })),
    status: 500,
    events: ["renewal_document_upload.failed"],
    route: "renewal_document_upload",
    expect: { error_code: "storage_error" },
  },
  {
    name: "renewal retention: storage warning, then a recording failure, in one request",
    setup: () => {
      world.rpc = (name) => name === "vendor_prepare_renewal_retention"
        ? world.ok(preparedMove(renewalPath))
        : { data: null, error: databaseError() };
      world.move = () => ({ data: null, error: storageError() });
    },
    call: () => renewalRetentionPost(json("http://localhost/api/renewal-documents/retention", {
      documentId: IDS.document, action: "quarantine", reason: SENTINEL.reason, key: SENTINEL.retentionKey,
    })),
    status: 500,
    events: ["renewal_retention.storage_step_error", "renewal_retention.failed"],
    route: "renewal_document_retention",
    expect: { source_kind: "renewal_document", source_id: IDS.document },
  },
  {
    name: "renewal upload retention: storage warning, then a recording failure (no path logged)",
    setup: () => {
      world.rpc = (name) => name === "vendor_renewal_upload_retention_prepare"
        ? world.ok(preparedMove(renewalPath))
        : { data: null, error: databaseError() };
      world.move = () => ({ data: null, error: storageError() });
    },
    call: () => renewalUploadRetentionPost(json("http://localhost/api/renewal-documents/uploads/retention", {
      path: renewalPath, action: "quarantine", reason: SENTINEL.reason, key: SENTINEL.retentionKey,
    })),
    status: 500,
    events: ["renewal_upload_retention.storage_step_error", "renewal_upload_retention.failed"],
    route: "renewal_upload_retention",
    expect: { source_kind: null, source_id: null, application_id: null },
  },
  {
    name: "application retention: storage warning, then a recording failure",
    setup: () => {
      world.rpc = (name) => name === "vendor_application_retention_prepare"
        ? world.ok(preparedMove(applicationPath, { application_id: IDS.application }))
        : { data: null, error: databaseError() };
      world.move = () => ({ data: null, error: storageError() });
    },
    call: () => applicationRetentionPost(json("http://localhost/api/vendor-applications/retention", {
      applicationId: IDS.application, path: applicationPath, action: "quarantine", reason: SENTINEL.reason, key: SENTINEL.retentionKey,
    })),
    status: 500,
    events: ["application_retention.storage_step_error", "application_retention.failed"],
    route: "application_document_retention",
    expect: { application_id: IDS.application },
  },
  {
    name: "application document finalization: storage failure after the grant",
    setup: () => {
      world.grant = { applicationId: IDS.application, paths: [applicationPath] };
      world.list = () => ({ data: null, error: storageError() });
    },
    call: () => applicationDocumentsPost(json("http://localhost/api/vendor-applications/documents", {
      applicationId: IDS.application, finalizeToken: SENTINEL.finalizeToken, paths: [applicationPath],
    })),
    status: 500,
    events: ["application_document_finalize.failed"],
    route: "application_document_finalize",
    expect: { application_id: IDS.application, error_code: "storage_error" },
  },
  {
    name: "application document finalization: unreadable body",
    setup: () => {},
    call: () => applicationDocumentsPost(new Request("http://localhost/api/vendor-applications/documents", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: `{"token":"${SENTINEL.finalizeToken}"`,
    })),
    status: 500,
    events: ["application_document_finalize.failed"],
    route: "application_document_finalize",
    expect: { application_id: null, error_code: "request_unreadable" },
  },
  {
    name: "price-approval email: operator check failure",
    setup: () => {
      world.rpc = () => ({ data: null, error: databaseError() });
    },
    call: () => draftEmailPost(json("http://localhost/api/admin/package-draft-emails", { draftId: IDS.draft, resend: true })),
    status: 500,
    events: ["package_draft_email.failed"],
    route: "package_draft_email",
    expect: { source_kind: "package_draft", source_id: IDS.draft, mode: "resend" },
  },
  {
    name: "price-approval email: helper lines (not sent, then unrecorded) carry the route's trace",
    setup: () => {
      world.rpc = (name) => {
        if (name === "pricing_claim_draft_email") {
          return world.ok({ claimed: true, claim_id: "claim-1", attempt: 1, notice_id: null, recipient: SENTINEL.recipient, vendor_name: SENTINEL.vendorName });
        }
        if (name === "pricing_record_draft_email") return { data: null, error: databaseError("40001") };
        return world.ok();
      };
    },
    call: () => draftEmailPost(json("http://localhost/api/admin/package-draft-emails", { draftId: IDS.draft })),
    status: 200,
    events: ["package_draft_email.not_sent", "package_draft_email.record_failed"],
    route: "package_draft_email",
    expect: { source_kind: "package_draft", source_id: IDS.draft, mode: "initial", attempt: 1 },
  },
];

function reset() {
  world.rpc = () => world.ok();
  world.table = () => world.ok();
  world.move = () => world.ok();
  world.remove = () => world.ok();
  world.list = () => world.ok([]);
  world.signedUpload = () => world.ok({ token: "t" });
  world.generateLink = () => world.ok({ properties: { hashed_token: "h" } });
  world.user = { id: "a0000000-0000-4000-8000-0000000000a0" };
  world.grant = null;
  world.serviceThrows = null;
}

beforeEach(reset);
afterEach(() => vi.restoreAllMocks());

describe("O1 structured-log coverage (TRACE-162)", () => {
  it.each(scenarios.map((scenario) => [scenario.name, scenario] as const))(
    "%s: allowlisted lines only, no sensitive value",
    async (_name, scenario) => {
      scenario.setup();
      const logs = captureLogs();
      const response = await scenario.call();
      expect(response.status).toBe(scenario.status);
      expectClean(logs.raw);
      const lines = logs.lines();
      expect(lines.map((line) => line.event)).toEqual(scenario.events);
      for (const line of lines) {
        expect(line.route).toBe(scenario.route);
        expect(line).toMatchObject(scenario.expect ?? {});
      }
    },
  );

  it("covers each of the 11 routes", () => {
    expect(new Set(scenarios.map((scenario) => scenario.route)).size).toBe(11);
  });

  it("shares one correlation ID within a request, and never reuses it across requests", async () => {
    const seen: string[] = [];
    for (const scenario of [...scenarios, ...scenarios]) {
      reset();
      scenario.setup();
      const minted = vi.mocked(createCorrelationId);
      minted.mockClear();
      const logs = captureLogs();
      await scenario.call();
      // Exactly one ID is minted per request (route-owned; a helper given the route's trace
      // mints none), and every line of the request carries it.
      expect(minted).toHaveBeenCalledTimes(1);
      const ids = new Set(logs.lines().map((line) => line.correlation_id as string));
      expect([...ids]).toEqual([minted.mock.results[0].value]);
      seen.push(...ids);
      vi.restoreAllMocks();
    }
    expect(new Set(seen).size).toBe(seen.length);
    // The multi-line requests above (retention storage warning + failure; draft-email helper
    // lines) prove sharing across a route and its helper, not just a single line.
    expect(scenarios.filter((scenario) => scenario.events.length > 1).length).toBeGreaterThanOrEqual(4);
  });

  it.each(scenarios.map((scenario) => [scenario.name, scenario] as const))(
    "%s: a failing log sink leaves status, body and headers unchanged",
    async (_name, scenario) => {
      scenario.setup();
      captureLogs();
      const expected = await snapshot(await scenario.call());
      vi.restoreAllMocks();

      reset();
      scenario.setup();
      const failing = captureLogs({ throwing: true });
      const actual = await snapshot(await scenario.call());
      expect(failing.raw.length).toBeGreaterThan(0); // the logger did try, and the sink threw
      expect(actual).toEqual(expected);
    },
  );

  it("a thrown value whose every property read throws is still reduced to a code, and the response is unchanged", async () => {
    world.serviceThrows = hostileError;
    const logs = captureLogs();
    const response = await snapshot(await earlyAccessManagePost(json("http://localhost/api/early-access/manage", { token: SENTINEL.manageToken, action: "read" })));
    expect(response.status).toBe(500);
    expect(JSON.parse(response.body)).toEqual({ error: "Your early-access details could not be changed. Please try again." });
    expectClean(logs.raw);
    expect(logs.lines()).toEqual([expect.objectContaining({ event: "early_access_manage.failed", error_code: "unexpected" })]);
  });
});
