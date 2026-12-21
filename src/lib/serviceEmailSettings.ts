// TRACE-196 / DEC-2026-105: the owner-approved grouping of the service emails, as shown to the
// person choosing. The same grouping is enforced in private.email_preference_allows (migration
// 20270107001000); `kinds` here is checked against it by the SQL and unit tests.
export type ServiceEmailAudience = "homeowner" | "provider";

type OptionalGroup = {
  key: "booking_updates" | "job_updates";
  label: string;
  detail: string;
  savedOn: string;
  savedOff: string;
  kinds: readonly string[];
};
type FixedGroup = { label: string; detail: string; kinds: readonly string[] };

export const SERVICE_EMAIL_GROUPS: Record<ServiceEmailAudience, { title: string; intro: string; optional: OptionalGroup; fixed: readonly FixedGroup[] }> = {
  homeowner: {
    title: "Service emails",
    intro: "Emails about your requests and services. Your dashboard and notifications always show the same updates.",
    optional: {
      key: "booking_updates",
      label: "Booking updates",
      detail: "A provider confirmed, an appointment was set or changed, a provider withdrew, a service was cancelled, or a service is not available yet in your area.",
      savedOn: "Saved. You’ll get booking update emails.",
      savedOff: "Saved. You won’t get booking update emails. Your notifications still show them.",
      kinds: ["provider_confirmed", "appointment_set", "provider_withdrew", "service_cancelled", "no_provider"],
    },
    fixed: [
      {
        label: "Emails that need your answer",
        detail: "A completed service to confirm, a quote or plan to review, a choice to make, or a replacement provider to accept or decline. These stay on so a service or payment is not left waiting.",
        kinds: ["completion_confirm", "quote_ready", "plan_ready", "provider_choice", "replacement_proposed"],
      },
      {
        label: "Support and disputes",
        detail: "A reply to a support request you sent, or an update on a dispute you raised.",
        kinds: ["support_reply", "dispute_update"],
      },
    ],
  },
  provider: {
    title: "Job emails",
    intro: "Emails about your Mercurius jobs. Your jobs and notifications pages always show the same updates.",
    optional: {
      key: "job_updates",
      label: "Job updates",
      detail: "A homeowner confirmed a completed job, or a job you accepted was cancelled.",
      savedOn: "Saved. You’ll get job update emails.",
      savedOff: "Saved. You won’t get job update emails. Your notifications still show them.",
      kinds: ["provider_work_confirmed", "provider_job_cancelled"],
    },
    fixed: [
      {
        label: "New job offers",
        detail: "These stay on so an offer is not missed before it expires.",
        kinds: ["provider_offer"],
      },
      {
        label: "Support",
        detail: "A reply to a support request you sent.",
        kinds: ["provider_support_reply"],
      },
    ],
  },
};
