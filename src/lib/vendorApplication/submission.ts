// TRACE-216: what the applicant can truthfully be told after pressing Submit.
//
// The application route saves the pending row first, then prepares signed uploads; the browser
// transfers the files and a second route attaches them. Only two answers prove nothing was
// saved: 400 (the route's RequestValidationError) and 429 (its intake refusals), both returned
// before the insert. Only a 201 carrying an application id proves the row was saved. Anything
// else (500, which the route can return after the insert, a lost or unreadable response, a
// timeout, any other status) leaves the save unknown, and is never reported as a failure.
//
// Once a save is confirmed, nothing that happens afterwards can turn the result back into a
// failed submission: every later error ends in a receipt that states how many attachments the
// finalize route confirmed. Nothing here retries, re-posts or looks anything up.

export type DocumentInput = { id: string; file: Blob & { name?: string; type: string } };
export type DocumentTransferStatus = "waiting" | "transferring" | "transferred" | "not_transferred";
export type SubmissionPhase = "saving" | "uploading" | "finalizing";

export type SubmissionProgress = {
  phase: SubmissionPhase;
  /** Per-document transfer attempts; a transferred file is not yet a confirmed attachment. */
  documents: Record<string, DocumentTransferStatus>;
};

export type SubmissionOutcome =
  /** The route answered before saving anything. */
  | { kind: "not_submitted"; reason: "validation" | "refused"; message: string | null }
  /** Nothing shows whether the application was saved. */
  | { kind: "unconfirmed" }
  /** The application is saved. `confirmed` is the finalize route's count, never an attempt count. */
  | { kind: "received"; selected: number; confirmed: number };

type UploadInstruction = { clientId: string; path: string; token: string };

export type SubmissionDependencies = {
  fetch: typeof fetch;
  /** Transfers one file to its signed private upload URL; resolves true only on success. */
  upload: (instruction: UploadInstruction, document: DocumentInput) => Promise<boolean>;
  onProgress?: (progress: SubmissionProgress) => void;
  timeoutMs?: number;
};

const APPLICATION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEFAULT_TIMEOUT_MS = 60_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The route's own short refusal sentence, or null when the body is not one. */
function refusalMessage(body: unknown) {
  if (!isRecord(body) || typeof body.error !== "string") return null;
  const message = body.error.trim();
  return message.length > 0 && message.length <= 300 ? message : null;
}

async function postJson(dependencies: SubmissionDependencies, url: string, body: unknown) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), dependencies.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  try {
    const response = await dependencies.fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    let json: unknown = null;
    try { json = await response.json(); } catch { /* An unreadable body is handled by the caller. */ }
    return { status: response.status, json };
  } finally {
    clearTimeout(timer);
  }
}

function parseInstructions(value: unknown): UploadInstruction[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is UploadInstruction =>
    isRecord(item) && typeof item.clientId === "string" && typeof item.path === "string" && item.path !== "" &&
    typeof item.token === "string" && item.token !== "");
}

/**
 * Sends one application. `payload` is the unchanged request body ({ application, documents,
 * intake }). Never throws: every path resolves to an outcome.
 */
export async function submitVendorApplication(
  payload: unknown,
  documents: readonly DocumentInput[],
  dependencies: SubmissionDependencies,
): Promise<SubmissionOutcome> {
  const transfers: Record<string, DocumentTransferStatus> = Object.fromEntries(documents.map((document) => [document.id, "waiting"]));
  const report = (phase: SubmissionPhase) => {
    try { dependencies.onProgress?.({ phase, documents: { ...transfers } }); } catch { /* Progress is display only. */ }
  };

  report("saving");
  let creation: { status: number; json: unknown };
  try {
    creation = await postJson(dependencies, "/api/vendor-applications", payload);
  } catch {
    return { kind: "unconfirmed" };
  }
  if (creation.status === 400) return { kind: "not_submitted", reason: "validation", message: refusalMessage(creation.json) };
  if (creation.status === 429) return { kind: "not_submitted", reason: "refused", message: refusalMessage(creation.json) };
  const body = creation.json;
  if (creation.status !== 201 || !isRecord(body) || typeof body.applicationId !== "string" || !APPLICATION_ID.test(body.applicationId)) {
    return { kind: "unconfirmed" };
  }

  // Saved. From here the result is a receipt whatever happens.
  const applicationId = body.applicationId;
  const selected = documents.length;
  let confirmed = 0;
  try {
    if (selected > 0) {
      const instructions = new Map(parseInstructions(body.uploads).map((instruction) => [instruction.clientId, instruction]));
      const transferredPaths: string[] = [];
      report("uploading");
      for (const document of documents) {
        const instruction = instructions.get(document.id);
        if (!instruction) {
          transfers[document.id] = "not_transferred";
          report("uploading");
          continue;
        }
        transfers[document.id] = "transferring";
        report("uploading");
        let transferred = false;
        try { transferred = (await dependencies.upload(instruction, document)) === true; } catch { transferred = false; }
        transfers[document.id] = transferred ? "transferred" : "not_transferred";
        if (transferred) transferredPaths.push(instruction.path);
        report("uploading");
      }

      if (transferredPaths.length > 0 && typeof body.finalizeToken === "string" && body.finalizeToken !== "") {
        report("finalizing");
        const finalization = await postJson(dependencies, "/api/vendor-applications/documents", {
          applicationId,
          finalizeToken: body.finalizeToken,
          paths: transferredPaths,
        });
        const result = finalization.json;
        if (
          finalization.status === 200 && isRecord(result) && result.applicationId === applicationId &&
          typeof result.attachedCount === "number" && Number.isInteger(result.attachedCount) &&
          result.attachedCount >= 0 && result.attachedCount <= transferredPaths.length
        ) {
          confirmed = result.attachedCount;
        }
      }
    }
  } catch {
    // The count stays at what was confirmed, which is zero unless finalization answered.
  }
  return { kind: "received", selected, confirmed };
}

/** The receipt's document statement. `unresolved` files may or may not have reached Mercurius. */
export function attachmentSummary(outcome: { selected: number; confirmed: number }) {
  const unresolved = Math.max(0, outcome.selected - outcome.confirmed);
  return {
    state: outcome.selected === 0 ? "none" as const : unresolved === 0 ? "all" as const : "partial" as const,
    unresolved,
  };
}
