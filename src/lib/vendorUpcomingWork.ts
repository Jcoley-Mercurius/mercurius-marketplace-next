// Vendor portal prototype (TRACE-167): the Overview's "Upcoming work" panel. It reads only what a
// provider can already read: their own service rows (the appointment is `scheduled_start_at`,
// TRACE-121; a recurring visit is its own row under its plan, TRACE-123) and the existing
// `job_schedule` readback for an open request for a different time. Nothing is inferred: a
// preferred date or a requested time is never shown as an appointment.

import { formatAppointment } from "./offerStatus";
import { isRecurringPlan } from "./recurringVisits";
import { vendorQueueOf } from "./vendorJobQueues";

export type UpcomingRow = {
  id: string;
  status: string;
  matching_status: string | null;
  service_type: string | null;
  scheduled_start_at: string | null;
  frequency: string | null;
  recurrence_parent_id: string | null;
};

/** The part of the `job_schedule` readback the panel uses. */
export type UpcomingSchedule = {
  appointment: string | null;
  open_request: { requested_start: string; initiator?: string | null; actor?: string | null; requires_homeowner_acceptance?: boolean } | null;
};

/** `undefined`: not read. `null`: the read failed, so a proposed time may exist and is not ruled out. */
export type UpcomingSchedules = Record<string, UpcomingSchedule | null | undefined>;

export type UpcomingState = "confirmed" | "proposed" | "unscheduled";

export type UpcomingItem = {
  id: string;
  state: UpcomingState;
  service: string;
  recurringVisit: boolean;
  /** Eastern Time text of the confirmed appointment or the proposed time. */
  when: string | null;
  /** The instant used for ordering; null sorts last within its state. */
  at: number | null;
  detail: string;
};

export type UpcomingWork = {
  items: UpcomingItem[];
  counts: Record<UpcomingState, number>;
  /** Accepted jobs whose proposed-time read failed. */
  unchecked: number;
};

// Accepted work that has not started. In-progress and submitted work is in Jobs & Requests, not "upcoming".
const NOT_STARTED = new Set(["matched", "quoted", "scheduled"]);

/** Jobs the panel needs a `job_schedule` read for: accepted, not started, and not a recurring plan. */
export function upcomingCandidates<T extends UpcomingRow>(rows: readonly T[]): T[] {
  return rows.filter((row) => vendorQueueOf(row) === "active" && NOT_STARTED.has(row.status) && !isRecurringPlan(row));
}

const stateOrder: Record<UpcomingState, number> = { confirmed: 0, proposed: 1, unscheduled: 2 };

export function summarizeUpcomingWork(rows: readonly UpcomingRow[], schedules: UpcomingSchedules, now: number): UpcomingWork {
  const items: UpcomingItem[] = [];
  let unchecked = 0;

  for (const row of upcomingCandidates(rows)) {
    const schedule = schedules[row.id];
    const service = row.service_type?.trim() || "Service";
    const recurringVisit = Boolean(row.recurrence_parent_id);
    const base = { id: row.id, service, recurringVisit };
    const appointmentAt = time(row.scheduled_start_at);
    const request = schedule?.open_request ?? null;
    const requested = request ? formatAppointment(request.requested_start) : null;
    const requestedBy = request && (request.initiator ?? request.actor) === "provider" ? "You proposed" : "The homeowner asked for";

    // TRACE-132: an accepted replacement is committed to no time until the homeowner accepts.
    if (row.matching_status === "awaiting_homeowner") {
      items.push({ ...base, state: "proposed", when: null, at: null, detail: "Waiting for the homeowner to accept you and a time. No appointment is set." });
      continue;
    }
    if (appointmentAt !== null) {
      const passed = now > 0 && appointmentAt < now;
      items.push({
        ...base, state: "confirmed", when: formatAppointment(row.scheduled_start_at), at: appointmentAt,
        detail: requested
          ? `${requestedBy} ${requested}. The appointment stays as shown until Mercurius changes it.`
          : passed ? "This time has passed and the job has not been started." : "Appointment recorded by Mercurius.",
      });
      continue;
    }
    if (requested) {
      items.push({
        ...base, state: "proposed", when: requested, at: time(request!.requested_start),
        detail: `${requestedBy} this time. It is not an appointment until Mercurius records it.`,
      });
      continue;
    }
    if (schedule === null) unchecked += 1;
    items.push({
      ...base, state: "unscheduled", when: null, at: null,
      detail: schedule === null
        ? "No appointment is recorded. Proposed times couldn’t be checked."
        : "No appointment time is recorded yet. Mercurius records it once it is arranged.",
    });
  }

  // A recurring plan is not a visit. With no visit on the list it is work without a date.
  const visitParents = new Set(items.filter((item) => item.recurringVisit).map((item) => rows.find((row) => row.id === item.id)?.recurrence_parent_id));
  for (const plan of rows) {
    if (!isRecurringPlan(plan) || vendorQueueOf(plan) !== "active" || !NOT_STARTED.has(plan.status) || visitParents.has(plan.id)) continue;
    items.push({
      id: plan.id, state: "unscheduled", service: plan.service_type?.trim() || "Service", recurringVisit: false, when: null, at: null,
      detail: "Recurring plan with no upcoming visit. Mercurius adds each visit, and each one is offered to you separately.",
    });
  }

  items.sort((a, b) => stateOrder[a.state] - stateOrder[b.state] || (a.at ?? Infinity) - (b.at ?? Infinity) || a.service.localeCompare(b.service));
  const counts: Record<UpcomingState, number> = { confirmed: 0, proposed: 0, unscheduled: 0 };
  for (const item of items) counts[item.state] += 1;
  return { items, counts, unchecked };
}

export const upcomingStateLabel: Record<UpcomingState, string> = {
  confirmed: "Confirmed",
  proposed: "Proposed time",
  unscheduled: "Not scheduled",
};

function time(value: string | null | undefined) {
  if (!value) return null;
  const at = new Date(value).getTime();
  return Number.isFinite(at) ? at : null;
}
