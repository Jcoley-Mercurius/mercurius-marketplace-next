// Phase 7 C2b / TRACE-162 (DEC-2026-076 row 6): controlled wording for in-app notices shown to
// homeowners, matching DEC-2026-065 for vendors.
//
// The stored title and body are never rendered on the homeowner page. The stored `type` and the exact
// title a producer writes are used only to recognize which recorded event a row is; the copy shown is
// fixed here and interpolates nothing from the row (no reasons, notes, names, amounts, service types,
// times or ticket numbers). A title that differs in any way from a known producer title is not
// recognized and gets its type's generic copy; an unknown type gets the generic notice.
//
// Every description describes an update that was recorded, then points to the surface with the
// current details. None says that a quote, offer or proposal is still open, that terms still need an
// answer, that nothing is scheduled, that an appointment exists, or that money was paid or is owed: a
// homeowner can read notices of any age.
// Reasons and notes stay on the access-checked detail pages (dashboard panels, Support).
//
// Producers are listed by event ID (governance/PHASE-7-NOTIFICATION-CONTRACT.md §5) and live function.

export type HomeownerNoticePresentation = {
  /** Stable identifier of the recognized event, or of the fallback used. */
  key: string;
  title: string;
  description: string;
  /** False when only the type, or nothing, was recognized. */
  recognized: boolean;
};

type Copy = Omit<HomeownerNoticePresentation, "recognized">;

const DASHBOARD = "Open your dashboard";
const dashboard = "open your dashboard";

const appointment = (key: string): Copy => ({
  key,
  title: "Appointment update recorded",
  description:
    `Mercurius recorded an appointment update for one of your services. Appointments can change, so ${dashboard} for the current time and the reason given.`,
});

// type → exact producer title → copy.
const BY_TITLE: Record<string, Record<string, Copy>> = {
  job_status: {
    // N-QTE-07 (legacy transition_job_status 'quoted'; dormant).
    "Your quote is ready": {
      key: "quote_ready",
      title: "Price quote recorded",
      description: `A price quote was recorded for one of your services. ${DASHBOARD} to review it and see whether it still needs your answer.`,
    },
    // N-QTE-03 (admin_send_itemized_quote).
    "Itemized quote ready to review": {
      key: "itemized_quote",
      title: "Itemized quote sent",
      description: `Mercurius sent an itemized quote for one of your services. ${DASHBOARD} to review it and see whether it still needs your answer.`,
    },
    // N-QTE-06 (expire_request_quotes).
    "Price quote expired": {
      key: "quote_expired",
      title: "Price quote expired",
      description: `A price quote's approval window ended. This does not cancel the service. ${DASHBOARD} for its current status.`,
    },
    // N-QTE-09 (vendor_accept_job, offer at other terms).
    "Review this provider's terms": {
      key: "provider_terms",
      title: "Provider terms recorded",
      description:
        `A provider's acceptance at different terms was recorded for one of your service requests. ${DASHBOARD} for current details and any response needed.`,
    },
    // N-REQ-03 (vendor_accept_job).
    "Provider accepted your service": {
      key: "provider_accepted",
      title: "Provider acceptance recorded",
      description: `A provider's acceptance was recorded for one of your service requests. ${DASHBOARD} for current details and any response needed.`,
    },
    // N-REQ-04 (offer_next_for_request_internal via private.record_matching_run; M2, DEC-2026-078):
    // the request entered "consent needed". Neither N-REQ-04 entry says the choice is still open or
    // that a search is running (CFG-009).
    "Provider choice needed": {
      key: "provider_choice_needed",
      title: "Provider choice requested",
      description:
        `Your preferred provider couldn't take one of your requests. ${DASHBOARD} to see whether your choice is still needed.`,
    },
    // N-REQ-04 (as above): the request entered "exhausted".
    "Not available yet in your area": {
      key: "not_available_in_area",
      title: "Request not available yet",
      description:
        `No eligible provider accepted one of your requests, so it is not available yet in your area. ${DASHBOARD} for its current status.`,
    },
    // TRACE-178 / DEC-2026-090 (private.plan_ready_notify): every service still in a plan has
    // confirmed terms. Written once per plan; a homeowner can read it at any age, so it says the
    // confirmations were recorded, not that the plan can still be completed.
    "Your plan is ready": {
      key: "plan_ready",
      title: "Your plan is ready to review",
      description:
        `Every provider in one of your plans has confirmed. ${DASHBOARD} to review the plan and see what it needs from you.`,
    },
    // N-CXL-03 (vendor_accept_job, replacement offer).
    "Replacement provider found": {
      key: "replacement_found",
      title: "Replacement provider recorded",
      description:
        `A replacement provider's acceptance was recorded for one of your services. ${DASHBOARD} for current details and any response needed.`,
    },
    // N-CXL-04 (admin_propose_replacement).
    "Accept your replacement provider": {
      key: "replacement_proposed",
      title: "Replacement proposal recorded",
      description:
        `Mercurius recorded a proposed replacement provider and time for one of your services. ${DASHBOARD} for current details and any response needed.`,
    },
    // N-APT-01 (admin_record_appointment).
    "Appointment recorded": appointment("appointment_recorded"),
    "Appointment changed": appointment("appointment_changed"),
    "Appointment unchanged": appointment("appointment_unchanged"),
    // N-APT-02, N-FUL-07, N-CXL-01/02 (record_job_operation).
    "Service update": {
      key: "service_update",
      title: "Service update recorded",
      description: `An update was recorded for one of your services. ${DASHBOARD} for its current details and the reason given.`,
    },
    // N-FUL-01 (transition_job_status).
    "Your pro has started work": {
      key: "work_started",
      title: "Work started",
      description: `Your provider recorded that work started on one of your services. ${DASHBOARD} for its current status.`,
    },
    // N-FUL-08 (transition_job_status).
    "Your job is scheduled": {
      key: "job_scheduled",
      title: "Service scheduled",
      description: `One of your services was recorded as scheduled. ${DASHBOARD} for the current appointment.`,
    },
    // N-FUL-02 (transition_job_status).
    "Your job is finished — please confirm": {
      key: "marked_complete",
      title: "Provider marked a service complete",
      description:
        `Your provider marked a service complete. Silence does not confirm completion. ${DASHBOARD} to see whether it still needs your confirmation.`,
    },
    // N-FUL-04 (transition_job_status).
    "Job complete": {
      key: "job_complete",
      title: "Service closed out",
      description: `One of your services was recorded as complete. ${DASHBOARD} for its details.`,
    },
    // N-CXL-01 (transition_job_status).
    "Job cancelled": {
      key: "job_cancelled",
      title: "Service cancellation recorded",
      description: `One of your services was recorded as cancelled. ${DASHBOARD} for its current details.`,
    },
    // N-CXL-06 (admin_record_waiver_adjustment).
    "Exception accepted": {
      key: "exception_accepted",
      title: "Exception recorded",
      description: `Mercurius accepted an exception for one of your services. ${DASHBOARD} for the current details and the reason given.`,
    },
    // N-REC-01 (create_recurring_visit_core).
    "Recurring visit added": {
      key: "recurring_visit_added",
      title: "Recurring visit added",
      description:
        `Mercurius added a visit to one of your recurring plans. The provider accepts each visit separately. ${DASHBOARD} for the visit's current status.`,
    },
    // N-REC-02 (homeowner_request_plan_stop).
    "Stop request received": {
      key: "stop_received",
      title: "Stop request received",
      description:
        `Your request to stop future visits was received. Visits already in place stay until each one is handled. ${DASHBOARD} for the plan's current status.`,
    },
    // N-REC-03 (admin_close_plan_stop_request).
    "Stop request closed": {
      key: "stop_closed",
      title: "Stop request closed",
      description:
        `Mercurius closed your request to stop future visits without stopping them. ${DASHBOARD} for the plan's current status and the resolution.`,
    },
    // N-FUL-12 (moderate_job_review).
    "Review moderation updated": {
      key: "review_moderation",
      title: "Review update recorded",
      description: `Mercurius recorded a moderation update for one of your reviews. ${DASHBOARD} for its current status.`,
    },
  },
  job_confirmation: {
    // N-FUL-05 (run_lifecycle_batch).
    "Please confirm your completed service": {
      key: "confirm_reminder",
      title: "Completion confirmation requested",
      description:
        `Mercurius asked you to confirm a completed service or report an issue. Silence does not confirm completion. ${DASHBOARD} to see whether it still needs your answer.`,
    },
    // N-FUL-06 (run_lifecycle_batch).
    "Your completed service is under review": {
      key: "completion_review",
      title: "Completion review started",
      description:
        `A completion notice went unanswered, so Mercurius started reviewing it. ${DASHBOARD} for its current status.`,
    },
  },
  dispute: {
    // N-FUL-09 (homeowner_raise_dispute).
    "Dispute received": {
      key: "dispute_received",
      title: "Dispute received",
      description:
        `Your dispute was recorded with a support ticket. Mercurius reviews the evidence and contacts the parties. ${DASHBOARD} for its current status.`,
    },
    // N-FUL-10 (admin_resolve_dispute), an update that is not a resolution.
    "Dispute updated": {
      key: "dispute_updated",
      title: "Dispute update recorded",
      description: `Mercurius recorded an update to your dispute. ${DASHBOARD} for its current status and any notes.`,
    },
    // N-FUL-10 (admin_resolve_dispute), a resolution (DEC-2026-076 row 9).
    "Dispute resolved": {
      key: "dispute_resolved",
      title: "Dispute resolved",
      description: `Mercurius recorded a decision on your dispute. ${DASHBOARD} for the decision and its notes.`,
    },
  },
  support: {
    // Phase 7 C2a (DEC-2026-073 A-2, open_support_ticket).
    "Support request received": {
      key: "support_received",
      title: "Support request received",
      description: "Your support request was saved. Open Support to see its status and any replies.",
    },
  },
};

// N-SUP-03: "Mercurius replied on <ticket number>". Only the fixed prefix is matched; the ticket
// number and subject are not shown.
const SUPPORT_REPLY_PREFIX = "Mercurius replied on ";
const supportReply: Copy = {
  key: "support_reply",
  title: "Support reply",
  description: "Mercurius replied to one of your support requests. Open Support to read it.",
};

const serviceFallback = (key: string): Copy => ({
  key,
  title: "Service update recorded",
  description: `An update was recorded for one of your services. ${DASHBOARD} for current details.`,
});

const BY_TYPE: Record<string, Copy> = {
  job_status: serviceFallback("job_update"),
  job_confirmation: serviceFallback("job_confirmation"),
  match_update: serviceFallback("match_update"),
  internal_review: serviceFallback("internal_review"),
  dispute: {
    key: "dispute_update",
    title: "Dispute update recorded",
    description: `An update was recorded for one of your disputes. ${DASHBOARD} for current details.`,
  },
  support: {
    key: "support_update",
    title: "Support update",
    description: "An update was recorded for one of your support requests. Open Support for current details.",
  },
};

export const GENERIC_HOMEOWNER_NOTICE: Copy = {
  key: "generic",
  title: "Account update recorded",
  description: `An update was recorded for your account. ${DASHBOARD} for current details.`,
};

export function presentHomeownerNotification(notification: {
  type: string | null;
  title: string | null;
}): HomeownerNoticePresentation {
  const type = typeof notification.type === "string" ? notification.type : "";
  const title = typeof notification.title === "string" ? notification.title : "";

  const exact = Object.hasOwn(BY_TITLE, type) && Object.hasOwn(BY_TITLE[type], title)
    ? BY_TITLE[type][title]
    : undefined;
  if (exact) return { ...exact, recognized: true };
  if (type === "support" && title.startsWith(SUPPORT_REPLY_PREFIX)) return { ...supportReply, recognized: true };
  if (Object.hasOwn(BY_TYPE, type)) return { ...BY_TYPE[type], recognized: false };
  return { ...GENERIC_HOMEOWNER_NOTICE, recognized: false };
}
