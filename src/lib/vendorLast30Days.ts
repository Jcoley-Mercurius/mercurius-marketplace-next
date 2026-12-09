// TRACE-169: the vendor Overview "Last 30 days" section. Presentation and counting only; every
// number is made from rows the signed-in vendor can already read, and each card links to those
// rows for the same period.
//
// Event dates (one per card, never mixed):
// - Offers received: when the offer was made (job_match_attempts.offered_at, the vendor's own rows).
// - Jobs completed: when the vendor submitted completion (service_requests.vendor_completed_at),
//   excluding cancelled work.
// - Payouts received: the weekly statement's week (vendor_own_earnings statements). The read does
//   not return the bank settlement date, so a payout is placed by its statement week, and the
//   card says so.
// Acceptance rate and response time use the same offers and the same period.

export const VENDOR_PERIOD_DAYS = 30;
export const VENDOR_PERIOD_PARAM = "30d";

const ZONE = "America/New_York";
const DAY = 86_400_000;
const easternDate = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" });
const short = new Intl.DateTimeFormat("en-US", { timeZone: ZONE, month: "short", day: "numeric" });
const shortYear = new Intl.DateTimeFormat("en-US", { timeZone: ZONE, month: "short", day: "numeric", year: "numeric" });

export type VendorPeriod = {
  /** Inclusive start and end instants. */
  start: number; end: number;
  startIso: string;
  /** Eastern calendar dates (YYYY-MM-DD) of the start and end, for date-only records. */
  startDate: string; endDate: string;
  /** "Nov 9 – Dec 9, 2026" */
  label: string;
};

/** The 30 days ending now. Null before the page clock starts. */
export function last30Days(now: number): VendorPeriod | null {
  if (!(now > 0)) return null;
  const start = now - VENDOR_PERIOD_DAYS * DAY;
  const startDate = easternDate.format(start), endDate = easternDate.format(now);
  const sameYear = startDate.slice(0, 4) === endDate.slice(0, 4);
  return {
    start, end: now, startIso: new Date(start).toISOString(), startDate, endDate,
    label: `${(sameYear ? short : shortYear).format(start)} – ${shortYear.format(now)}`,
  };
}

export function parseVendorPeriod(value: string | null | undefined): typeof VENDOR_PERIOD_PARAM | null {
  return value === VENDOR_PERIOD_PARAM ? VENDOR_PERIOD_PARAM : null;
}

const inPeriod = (value: string | null | undefined, period: VendorPeriod) => {
  if (!value) return false;
  const at = Date.parse(value);
  return Number.isFinite(at) && at >= period.start && at <= period.end;
};

// ----- Offers --------------------------------------------------------------------------------------------

export type OfferAttempt = { id: string; service_request_id: string; offered_at: string; responded_at: string | null; outcome: string };

export const offerOutcomeLabel: Record<string, string> = {
  pending: "Awaiting your response",
  accepted: "Accepted",
  declined: "Declined",
  expired: "Response window closed",
  withdrawn: "Withdrawn by Mercurius",
};

export type OfferSummary = {
  received: number;
  accepted: number; declined: number; expired: number; withdrawn: number; pending: number;
  /** Offers that ended with the vendor's answer or their silence. Withdrawn and open offers are not decided. */
  decided: number;
  /** Whole percent of decided offers that were accepted; null with none decided. */
  acceptanceRate: number | null;
  /** Median minutes from offer to the vendor's own answer (accepted or declined); null with none. */
  medianResponseMinutes: number | null;
  responses: number;
};

export function offersReceived(attempts: readonly OfferAttempt[], period: VendorPeriod) {
  return attempts.filter((attempt) => inPeriod(attempt.offered_at, period));
}

export function summarizeOffers30(attempts: readonly OfferAttempt[], period: VendorPeriod): OfferSummary {
  const rows = offersReceived(attempts, period);
  const count = (outcome: string) => rows.filter((row) => row.outcome === outcome).length;
  const accepted = count("accepted"), declined = count("declined"), expired = count("expired");
  const decided = accepted + declined + expired;
  const minutes = rows
    .filter((row) => (row.outcome === "accepted" || row.outcome === "declined") && row.responded_at)
    .map((row) => (Date.parse(row.responded_at!) - Date.parse(row.offered_at)) / 60_000)
    .filter((value) => Number.isFinite(value) && value >= 0)
    .sort((a, b) => a - b);
  const middle = Math.floor(minutes.length / 2);
  const median = minutes.length === 0 ? null : minutes.length % 2 ? minutes[middle] : (minutes[middle - 1] + minutes[middle]) / 2;
  return {
    received: rows.length, accepted, declined, expired, withdrawn: count("withdrawn"), pending: count("pending"), decided,
    acceptanceRate: decided ? Math.round((accepted / decided) * 100) : null,
    medianResponseMinutes: median === null ? null : Math.round(median),
    responses: minutes.length,
  };
}

// ----- Jobs completed ------------------------------------------------------------------------------------

export type CompletionRow = { status: string; vendor_completed_at?: string | null };

/** Work whose completion the vendor submitted in the period. Cancelled work is not counted. */
export function completedInPeriod<T extends CompletionRow>(rows: readonly T[], period: VendorPeriod): T[] {
  return rows.filter((row) => row.status !== "cancelled" && inPeriod(row.vendor_completed_at, period));
}

// ----- Payouts -------------------------------------------------------------------------------------------

export type PayoutStatement = { week_start: string; week_end: string; paid_total: number };

/** Weekly statements whose week ended in the period (Eastern dates). */
export function statementsInPeriod<T extends PayoutStatement>(statements: readonly T[], period: VendorPeriod): T[] {
  return statements.filter((statement) => statement.week_end >= period.startDate && statement.week_end <= period.endDate);
}

/** Cents the bank paid in those statements, and how many of them paid anything. */
export function payoutsReceived(statements: readonly PayoutStatement[], period: VendorPeriod) {
  const paid = statementsInPeriod(statements, period).filter((statement) => Number(statement.paid_total) > 0);
  return { cents: paid.reduce((sum, statement) => sum + Number(statement.paid_total), 0), statements: paid.length };
}

// ----- Links ---------------------------------------------------------------------------------------------

export const last30Href = {
  offers: `/vendor/jobs?queue=offers&period=${VENDOR_PERIOD_PARAM}`,
  completed: `/vendor/jobs?queue=closed&period=${VENDOR_PERIOD_PARAM}`,
  payouts: `/vendor/earnings?period=${VENDOR_PERIOD_PARAM}`,
} as const;

export function formatMinutes(minutes: number) {
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60), rest = minutes % 60;
  if (hours < 24) return rest ? `${hours}h ${rest}m` : `${hours}h`;
  const days = Math.floor(hours / 24), restHours = hours % 24;
  return restHours ? `${days}d ${restHours}h` : `${days}d`;
}

// ----- Drill-downs ---------------------------------------------------------------------------------------

export type VendorReport = "offers" | "completed";

/** Jobs & Requests shows a period list for ?period=30d&queue=offers (offers received) or queue=closed (jobs completed). */
export function parseVendorReport(period: string | null | undefined, queue: string | null | undefined): VendorReport | null {
  if (!parseVendorPeriod(period)) return null;
  return queue === "offers" ? "offers" : queue === "closed" ? "completed" : null;
}

export type OfferRecord = OfferAttempt & {
  /** Null when the request is no longer readable by this vendor (it went to someone else or was withdrawn). */
  job: { id: string; service_type: string; city?: string | null } | null;
};

/** Each offer in the period, newest first, with its job where the vendor can still read it. */
export function offerRecords<J extends { id: string; service_type: string; city?: string | null }>(
  attempts: readonly OfferAttempt[], jobs: readonly J[], period: VendorPeriod,
): Array<OfferAttempt & { job: J | null }> {
  const byId = new Map(jobs.map((job) => [job.id, job]));
  return offersReceived(attempts, period)
    .map((attempt) => ({ ...attempt, job: byId.get(attempt.service_request_id) ?? null }))
    .sort((a, b) => b.offered_at.localeCompare(a.offered_at));
}
