import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  isRenewalUploadPath,
  isRetentionAction,
  retentionRecordAction,
  retentionStorageStep,
} from "@/lib/renewalRetention";
import { databaseRefusal, recordValue, runRetentionStorageStep } from "@/lib/renewalDocumentsServer";
import {
  createCorrelationId,
  elapsedSince,
  logOperationalEvent,
} from "@/lib/observability/operationalLog";

export const runtime = "nodejs";

// TRACE-091: one CFG-011 retention step for a renewal upload that was never submitted —
// quarantine, restore or permanent deletion. There is no document row, so the upload is
// named by its path. The same shape as the TRACE-074 route: the caller's session asks the
// database whether the step may start; the service client moves the file (only it can
// reach quarantine) and the caller's session deletes it (TRACE-093, so a later hold stops
// the deletion); the caller's session records the step, which the database accepts only
// after reading storage.
// TRACE-162 (Phase 7 O1): each request has its own server correlation ID (never read from the
// request); failures are logged through the allowlisted operational logger only.
// The upload is named only by its storage path, which is never logged, so these lines carry no ID.
export async function POST(request: Request) {
  const trace = { route: "renewal_upload_retention", correlationId: createCorrelationId() } as const;
  const startedAt = Date.now();
  try {
    const body = recordValue(await request.json().catch(() => null));
    const path = body?.path;
    const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
    const key = typeof body?.key === "string" ? body.key : "";
    if (!body || !isRenewalUploadPath(path) || !isRetentionAction(body.action)) {
      return NextResponse.json({ error: "Choose a renewal upload and a retention step." }, { status: 400 });
    }
    if (!reason || reason.length > 1000 || !key || key.length > 200) {
      return NextResponse.json({ error: "A reason of up to 1000 characters is required." }, { status: 400 });
    }
    const action = body.action;
    const params = { p_path: path, p_action: retentionRecordAction[action], p_reason: reason, p_key: key };

    const supabase = await createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) {
      return NextResponse.json({ error: "Sign in to manage document retention." }, { status: 401 });
    }

    const { data: preparedData, error: prepareError } = await supabase.rpc("vendor_renewal_upload_retention_prepare", params);
    if (prepareError) {
      const refusal = databaseRefusal(prepareError);
      if (refusal) return refusal;
      throw prepareError;
    }
    const prepared = recordValue(preparedData);
    if (!prepared) throw new Error("Retention step was not prepared.");

    if (prepared.replay !== true) {
      if (prepared.storage_path !== path) throw new Error("Prepared retention step names another upload.");
      const step = retentionStorageStep(action, prepared);
      const { error: storageError } = await runRetentionStorageStep(step, supabase);
      if (storageError) {
        // Expected when a retry finds the file already moved; recording checks storage.
        logOperationalEvent({
          ...trace,
          event: "renewal_upload_retention.storage_step_error",
          error: storageError,
        });
      }
    }

    const { data, error } = await supabase.rpc("vendor_renewal_upload_retention_record", params);
    if (error) {
      const refusal = databaseRefusal(error);
      if (refusal) return refusal;
      throw error;
    }
    const result = recordValue(data);
    if (result?.storage_path !== path) throw new Error("Retention step was not confirmed.");

    return NextResponse.json({
      path,
      action,
      recorded: result.recorded === true,
      underHold: result.under_hold === true,
    });
  } catch (error) {
    logOperationalEvent({
      ...trace,
      event: "renewal_upload_retention.failed",
      outcome: "failed",
      error,
      durationMs: elapsedSince(startedAt),
    });
    return NextResponse.json(
      { error: "The retention step could not be completed. Refresh the queue before trying again." },
      { status: 500 },
    );
  }
}
