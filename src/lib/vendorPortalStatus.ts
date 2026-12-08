// Vendor portal prototype: presentation for the Overview and Profile status areas. The server
// decides every state (r0_my_provider_listing, vendor_own_compliance_status, the request rows);
// this module orders what it reports and says who takes the next step. It invents no state.

import type { MyProviderListing } from "./recruitingReadiness";
import {
  complianceAttentionOrder,
  complianceItemLabel,
  complianceNextAction,
  formatEasternDate,
  type ComplianceItem,
  type ComplianceStatus,
} from "./vendorCompliance";
import type { RenewalSummary } from "./renewalNotice";
import { vendorQueueHref, type OfferQueueSummary } from "./vendorJobQueues";

export type StepOwner = "you" | "mercurius" | "homeowner";

export const stepOwnerLabel: Record<StepOwner, string> = {
  you: "Your step",
  mercurius: "Mercurius acts next",
  homeowner: "Homeowner acts next",
};

export type ListingTone = "success" | "info" | "warning" | "neutral";

export type ListingPresentation = {
  state: "listed" | "in_review" | "action_needed" | "held" | "unavailable";
  /** The confirmed fact, for the badge beside the business name. */
  label: string;
  tone: ListingTone;
  heading: string;
  description: string;
  owner: StepOwner | null;
  action: { label: string; href: string } | null;
  /** True only when the server confirmed the listing is public. Sharing depends on it. */
  shareable: boolean;
};

/** Listing status and next step. `null` when no business is linked to the account. */
export function listingPresentation(listing: MyProviderListing | null, unavailable: boolean): ListingPresentation | null {
  if (unavailable || !listing) {
    return {
      state: "unavailable", label: "Status unavailable", tone: "neutral",
      heading: "Listing status couldn’t be checked",
      description: "You can keep working on your profile. Refresh to check again; sharing stays off until public visibility is confirmed.",
      owner: null, action: null, shareable: false,
    };
  }
  if (!listing.linked) return null;
  if (listing.listed) {
    return {
      state: "listed", label: "Listed publicly", tone: "success",
      heading: "Homeowners can see your listing",
      description: "Your business appears in the Mercurius directory with its published services.",
      owner: null, action: { label: "View public profile", href: `/providers/${listing.contractor_id}` }, shareable: true,
    };
  }
  if (listing.held) {
    return {
      state: "held", label: "Not listed yet", tone: "warning",
      heading: "Mercurius is reviewing this listing",
      description: "Your listing is on hold while Mercurius reviews it. Contact us if you have questions.",
      owner: "mercurius", action: { label: "Contact Mercurius", href: "/contact" }, shareable: false,
    };
  }
  if (!listing.has_name || !listing.has_description) {
    return {
      state: "action_needed", label: "Not listed yet", tone: "warning",
      heading: "Add your business name and description",
      description: "Homeowners see your profile only once it has real content. Mercurius reviews it after that.",
      owner: "you", action: { label: "Complete profile", href: "/vendor/profile" }, shareable: false,
    };
  }
  if (!listing.has_catalog_service) {
    return {
      state: "action_needed", label: "Not listed yet", tone: "warning",
      heading: "Add a service from the Mercurius catalog",
      description: "A listing needs at least one catalog service before Mercurius can review it.",
      owner: "you", action: { label: "Add services", href: "/vendor/profile" }, shareable: false,
    };
  }
  return {
    state: "in_review", label: "Not listed yet", tone: "info",
    heading: "Mercurius is reviewing your listing",
    description: listing.setup_access
      ? "Your account is connected so you can set up your profile. Mercurius will contact you about compliance review; setup does not approve or list your business."
      : listing.approved
        ? "Your profile essentials are in place. Mercurius sets when the account is active and visible."
        : "Your profile essentials are in place. Mercurius completes approval and compliance review before the listing goes public.",
    owner: "mercurius", action: { label: "View document status", href: "/vendor/compliance" }, shareable: false,
  };
}

export type OfferCoverage = { fixedCount: number; quoteCount: number };

/**
 * Whether saved offers are in front of homeowners. An eligible package is only "live" once the
 * server confirms the listing is public; before that it is saved, and "ready for review" while
 * Mercurius is reviewing the listing.
 */
export type OfferVisibility = "public" | "in_review" | "not_public";

export function offerVisibility(listing: ListingPresentation | null): OfferVisibility {
  if (listing?.state === "listed") return "public";
  return listing?.state === "in_review" ? "in_review" : "not_public";
}

/** Guidance about the vendor's offers. A quote-only vendor is never told to add a fixed price. */
export function offerGuidance({ fixedCount, quoteCount }: OfferCoverage, visibility: OfferVisibility = "public") {
  if (fixedCount === 0 && quoteCount === 0) {
    return {
      kind: "none" as const, done: false, title: "Add an offer for homeowners",
      detail: "Publish a fixed price or a quote option for at least one service. Either one gives homeowners a way to request you.",
      cta: "Add an offer",
    };
  }
  const state = visibility === "public" ? "live" : visibility === "in_review" ? "saved and ready for Mercurius to review with your listing" : "saved";
  const later = visibility === "public" ? "" : " Homeowners see them once your listing is public.";
  if (fixedCount === 0) {
    return {
      kind: "quote_only" as const, done: true,
      title: visibility === "public" ? "Your services are offered by quote" : visibility === "in_review" ? "Your quote options are ready for review" : "Your quote options are saved",
      detail: `${quoteCount} quote ${quoteCount === 1 ? "option is" : "options are"} ${state}.${later} ${visibility === "public" ? "Homeowners send" : "Homeowners will send"} a request, you confirm the scope, and the price is set only when they accept your quote. A fixed price is optional.`,
      cta: "Review quote options",
    };
  }
  return {
    kind: quoteCount > 0 ? "mixed" as const : "fixed" as const, done: true,
    title: visibility === "public" ? "Your offers are live" : visibility === "in_review" ? "Your offers are ready for review" : "Your offers are saved",
    detail: (quoteCount > 0
      ? `${fixedCount} fixed-price and ${quoteCount} quote ${quoteCount === 1 ? "option" : "options"} are ${state}.`
      : `${fixedCount} fixed-price ${fixedCount === 1 ? "package is" : "packages are"} ${state}.`) + later,
    cta: "Manage pricing",
  };
}

export type AttentionItem = {
  id: string;
  owner: StepOwner;
  title: string;
  detail: string;
  action: { label: string; href: string } | null;
  /** A second, quieter route for the same item (the renewal notice also offers "Contact Mercurius"). */
  secondaryAction?: { label: string; href: string };
  /** Itemized facts under the title, e.g. each document and when it expires or lapsed. */
  lines?: { key: string; label: string; text: string }[];
  /** "danger" marks lapsed evidence, which stops new job requests. */
  tone?: "danger";
};

export type AttentionInput = {
  offers: OfferQueueSummary;
  waitingOnHomeowner: number;
  listing: ListingPresentation | null;
  compliance: ComplianceStatus | null;
  /** True when vendor_own_compliance_status could not be read. */
  complianceUnavailable: boolean;
  /** The renewal warning from vendor_own_evidence_renewal, or null (none, or that read failed). */
  renewal: RenewalSummary | null;
  offer: ReturnType<typeof offerGuidance>;
  servicesNeedingOffer: string[];
};

const uploadHref = "/vendor/compliance#renewal-upload-title";

function documentAttention(item: ComplianceItem, status: ComplianceStatus): AttentionItem | null {
  const action = complianceNextAction(item, status);
  const label = complianceItemLabel(item.kind);
  if (action.kind === "none") return null;
  if (action.kind === "wait") {
    return {
      id: `doc-${item.kind}`, owner: "mercurius", title: `${label} is under review`,
      detail: `Mercurius is reviewing the document you sent${item.last_submitted_at ? ` on ${formatEasternDate(item.last_submitted_at)}` : ""}. The item changes only when Mercurius records it.`,
      action: { label: "View documents", href: "/vendor/compliance" },
    };
  }
  if (action.kind === "upload") {
    const renewing = item.state === "expiring";
    return {
      id: `doc-${item.kind}`, owner: "you",
      title: renewing ? `Renew your ${label.toLowerCase()}` : `Upload your ${label.toLowerCase()}`,
      detail: action.text,
      action: { label: renewing ? "Upload renewal" : `Upload ${label.toLowerCase()}`, href: uploadHref },
    };
  }
  return {
    id: `doc-${item.kind}`, owner: "you", title: `${label} needs attention`, detail: action.text,
    action: { label: "Contact Mercurius", href: "/contact" },
  };
}

/**
 * Everything that needs someone's attention, the vendor's own steps first. The first item
 * owned by "you" is the page's one primary action; items owned by Mercurius or the homeowner
 * say so and carry at most a secondary link.
 */
export function buildAttention(input: AttentionInput): AttentionItem[] {
  const mine: AttentionItem[] = [];
  const others: AttentionItem[] = [];
  const push = (item: AttentionItem | null) => { if (item) (item.owner === "you" ? mine : others).push(item); };
  // The renewal warning carries the page-level notice's own title, lines, body and actions, so
  // the notice can stand down on the Overview without losing anything. Lapsed evidence stops new
  // job requests, so it comes before everything else; a renewal coming due follows open offers.
  const renewal: AttentionItem | null = input.renewal && {
    id: "renewal", owner: "you", title: input.renewal.title, detail: input.renewal.body, lines: input.renewal.lines,
    action: input.renewal.upload ?? input.renewal.contact,
    secondaryAction: input.renewal.upload ? input.renewal.contact : undefined,
    tone: input.renewal.lapsed ? "danger" : undefined,
  };
  const renewalKinds = new Set(input.renewal?.lines.map((line) => line.kind) ?? []);
  if (renewal?.tone === "danger") push(renewal);

  if (input.offers.respondable > 0) {
    const n = input.offers.respondable;
    push({
      id: "offers", owner: "you",
      title: `${n} ${n === 1 ? "offer" : "offers"} to review`,
      detail: "Each offer is yours alone until its response deadline. Accept or decline before it closes.",
      action: { label: "Review offers", href: vendorQueueHref("offers") },
    });
  }
  // Records in the Offers queue the vendor cannot answer: no "Review offers", no deadline wording.
  if (input.offers.preparing > 0) {
    const n = input.offers.preparing;
    push({
      id: "offers-preparing", owner: "mercurius",
      title: `${n} ${n === 1 ? "request is" : "requests are"} being prepared`,
      detail: "Mercurius is still preparing it. You can respond once it’s offered to you.",
      action: { label: "View in Offers", href: vendorQueueHref("offers") },
    });
  }
  if (input.offers.windowClosed > 0) {
    const n = input.offers.windowClosed;
    push({
      id: "offers-closed", owner: "mercurius",
      title: `${n} ${n === 1 ? "offer’s response window has" : "offers’ response windows have"} closed`,
      detail: "Mercurius will move it on. Nothing is needed from you.",
      action: { label: "View in Offers", href: vendorQueueHref("offers") },
    });
  }
  if (renewal && renewal.tone !== "danger") push(renewal);
  if (input.compliance) {
    for (const item of complianceAttentionOrder(input.compliance.items)) {
      const entry = documentAttention(item, input.compliance);
      // The renewal warning already covers this document with the same action.
      if (entry && entry.owner === "you" && renewalKinds.has(item.kind)) continue;
      push(entry);
    }
  } else if (input.complianceUnavailable) {
    // A failed read is said plainly; it is never shown as "nothing needed".
    push({
      id: "doc-status-unavailable", owner: "you", title: "Document status couldn’t be checked",
      detail: "Your document checklist didn’t load, so this page can’t confirm what is current. Open Compliance Documents to check, or refresh this page.",
      action: { label: "Open documents", href: "/vendor/compliance" },
    });
  }
  if (input.listing && input.listing.owner === "you") {
    push({ id: "listing", owner: "you", title: input.listing.heading, detail: input.listing.description, action: input.listing.action });
  }
  if (!input.offer.done) {
    push({ id: "offer", owner: "you", title: input.offer.title, detail: input.offer.detail, action: { label: input.offer.cta, href: "/vendor/packages" } });
  } else if (input.servicesNeedingOffer.length > 0) {
    const names = input.servicesNeedingOffer;
    push({
      id: "service-offers", owner: "you",
      title: names.length === 1 ? `${names[0]} has no offer yet` : `${names.length} services have no offer yet`,
      detail: "A service appears as available only with a live fixed price or quote option.",
      action: { label: "Add an offer", href: "/vendor/packages" },
    });
  }
  if (input.listing && input.listing.owner === "mercurius") {
    push({ id: "listing", owner: "mercurius", title: input.listing.heading, detail: input.listing.description, action: input.listing.action });
  }
  if (input.waitingOnHomeowner > 0) {
    push({
      id: "homeowner", owner: "homeowner",
      title: `${input.waitingOnHomeowner} ${input.waitingOnHomeowner === 1 ? "job is" : "jobs are"} waiting on the homeowner`,
      detail: "The homeowner confirms completion or accepts the terms. Nothing is needed from you until then.",
      action: { label: "View active jobs", href: vendorQueueHref("active") },
    });
  }
  return [...mine, ...others];
}

export type DocumentRowState = { label: string; tone: ListingTone | "danger"; detail: string };

/** One compliance item as a short status for the Overview documents card. */
export function documentRowState(item: ComplianceItem | undefined): DocumentRowState {
  if (!item) return { label: "Not on record", tone: "neutral", detail: "Mercurius has no record of this item for your account." };
  if (item.awaiting_review > 0 && item.state !== "current") {
    return { label: "Under review", tone: "info", detail: "Mercurius is reviewing the document you sent." };
  }
  switch (item.state) {
    case "current": return { label: "Current", tone: "success", detail: item.expires_at ? `Recorded by Mercurius. Expires ${formatEasternDate(item.expires_at)}.` : "Recorded by Mercurius." };
    case "expiring": return { label: "Renewal due", tone: "warning", detail: `Expires ${formatEasternDate(item.expires_at)}.` };
    case "exception": return { label: "Document pending", tone: "warning", detail: `Temporary exception ends after ${formatEasternDate(item.follow_up_due)}.` };
    case "expired": return { label: "Expired", tone: "danger", detail: item.expires_at ? `Expired ${formatEasternDate(item.expires_at)}.` : "No verified document is on file." };
    case "missing": return { label: "Action needed", tone: "danger", detail: "Not recorded for your current application." };
  }
}
