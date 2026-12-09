// TRACE-168: who acts next on a vendor's job, and the direct link to one job.
//
// This is presentation only. Each rule restates a state the Jobs & Requests page already
// described (status label, appointment line, quote panel, offer card); it adds no workflow
// state and grants nothing. The server still decides every action.

import { isOpenVendorOffer, isQuoteWork } from "./offerStatus";
import { isRecurringPlan } from "./recurringVisits";
import { vendorQueueOf } from "./vendorJobQueues";

export type VendorJobActor = "you" | "homeowner" | "mercurius";

export type VendorNextStepRow = {
  status: string;
  matching_status?: string | null;
  scheduled_start_at?: string | null;
  pricing_mode?: string | null;
  quote_only?: boolean | null;
  quote_status?: string | null;
  frequency?: string | null;
  recurrence_parent_id?: string | null;
};

export type VendorNextStep = { actor: VendorJobActor; title: string; detail: string };

export const vendorActorLabel: Record<VendorJobActor, string> = {
  you: "You act next",
  homeowner: "Homeowner acts next",
  mercurius: "Mercurius acts next",
};

/** The next step on a job, or null once the work is closed. */
export function vendorNextStep(row: VendorNextStepRow): VendorNextStep | null {
  const queue = vendorQueueOf(row);
  if (queue === "closed") return null;
  if (queue === "offers") {
    return isOpenVendorOffer({ status: row.status, matching_status: row.matching_status ?? undefined })
      ? { actor: "you", title: "Accept or decline this offer", detail: "The offer is exclusive to you until its response deadline." }
      : { actor: "mercurius", title: "Mercurius is preparing this request", detail: "You can respond once it’s offered to you." };
  }

  if (row.matching_status === "awaiting_homeowner") {
    return { actor: "homeowner", title: "Homeowner accepts you and a time", detail: "You’re the replacement provider. Nothing is scheduled until the homeowner accepts." };
  }
  if (row.matching_status === "awaiting_terms") {
    return { actor: "homeowner", title: "Homeowner accepts your terms", detail: "Nothing is scheduled until the homeowner accepts them." };
  }
  if (row.status === "disputed") {
    return { actor: "mercurius", title: "Mercurius reviews the reported issue", detail: "You can add a statement or evidence while the issue is open." };
  }
  if (row.status === "vendor_completed") {
    return { actor: "homeowner", title: "Homeowner confirms completion", detail: "You submitted completion. The homeowner confirms it or reports an issue." };
  }
  if (row.status === "review_requested") {
    return { actor: "homeowner", title: "Homeowner was asked for a review", detail: "Nothing more is needed from you on this job." };
  }
  if (isRecurringPlan(row)) {
    return { actor: "mercurius", title: "Mercurius offers each visit", detail: "A recurring plan isn’t started itself. Each visit is offered to you and started separately." };
  }
  if (row.status === "in_progress" || row.status === "pending_review") {
    return { actor: "you", title: "Mark the job done", detail: "Submit completion with photos when the work is finished." };
  }
  if (isQuoteWork(row) && row.quote_status !== "accepted") {
    return row.quote_status === "submitted"
      ? { actor: "homeowner", title: "Homeowner answers the quote", detail: "The quote is with the homeowner. You can still propose a revision." }
      : { actor: "you", title: "Propose a quote", detail: "The price isn’t set yet. Propose a quote in the job, or check the proposal you already sent." };
  }
  if (row.status === "scheduled") {
    return row.scheduled_start_at
      ? { actor: "you", title: "Start the job at the appointment", detail: "Start it here when you begin, so the homeowner can see." }
      : { actor: "mercurius", title: "Mercurius records the appointment", detail: "No appointment time is recorded yet. You can request a time in the job." };
  }
  return { actor: "you", title: "Check this job", detail: "Open the job to see its current status." };
}

export type ActiveJobGroups<T> = { yours: T[]; waiting: T[] };

/** Active jobs split into the ones waiting on the vendor and the ones waiting on someone else. Order is kept. */
export function groupActiveJobs<T extends VendorNextStepRow>(jobs: readonly T[]): ActiveJobGroups<T> {
  const groups: ActiveJobGroups<T> = { yours: [], waiting: [] };
  for (const job of jobs) (vendorNextStep(job)?.actor === "you" ? groups.yours : groups.waiting).push(job);
  return groups;
}

// ----- Direct links to one job -----------------------------------------------------------------------

const JOB_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The job id a `?job=` link names, or null when it isn't a well-formed id. */
export function parseVendorJobId(value: string | null | undefined): string | null {
  return typeof value === "string" && JOB_ID.test(value) ? value.toLowerCase() : null;
}

export type VendorJobOrigin = "notifications" | "messages";

export function parseVendorJobOrigin(value: string | null | undefined): VendorJobOrigin | null {
  return value === "notifications" || value === "messages" ? value : null;
}

/**
 * The link to one job in Jobs & Requests. It is navigation only: the page shows the job only if
 * the signed-in vendor's own read returns it. Returns the queue page for a malformed id.
 */
export function vendorJobHref(jobId: string | null | undefined, from?: VendorJobOrigin | null): string {
  const id = parseVendorJobId(jobId);
  if (!id) return "/vendor/jobs";
  return `/vendor/jobs?job=${id}${from ? `&from=${from}` : ""}`;
}

/** Where "Back" goes for a job opened from another vendor page. */
export function vendorJobReturn(from: VendorJobOrigin | null, jobId: string | null): { href: string; label: string; origin: string } | null {
  if (from === "notifications") return { href: "/vendor/notifications", label: "Back to notifications", origin: "Opened from a notification" };
  if (from === "messages") {
    const id = parseVendorJobId(jobId);
    return { href: id ? `/vendor/messages?request=${id}` : "/vendor/messages", label: "Back to the conversation", origin: "Opened from Messages" };
  }
  return null;
}
