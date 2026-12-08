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
import { vendorQueueHref } from "./vendorJobQueues";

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

/** What the account offers homeowners, worded for fixed-price, mixed and quote-only businesses. */
export function offerGuidance({ fixedCount, quoteCount }: OfferCoverage) {
  if (fixedCount === 0 && quoteCount === 0) {
    return {
      kind: "none" as const, done: false, title: "Add an offer for homeowners",
      detail: "Publish a fixed price or a quote option for at least one service. Either one gives homeowners a way to request you.",
      cta: "Add an offer",
    };
  }
  if (fixedCount === 0) {
    return {
      kind: "quote_only" as const, done: true, title: "Your services are offered by quote",
      detail: `${quoteCount} quote ${quoteCount === 1 ? "option is" : "options are"} live. Homeowners send a request, you confirm the scope, and the price is set only when they accept your quote. A fixed price is optional.`,
      cta: "Review quote options",
    };
  }
  return {
    kind: quoteCount > 0 ? "mixed" as const : "fixed" as const, done: true, title: "Your offers are live",
    detail: quoteCount > 0
      ? `${fixedCount} fixed-price and ${quoteCount} quote ${quoteCount === 1 ? "option" : "options"} are live.`
      : `${fixedCount} fixed-price ${fixedCount === 1 ? "package is" : "packages are"} live.`,
    cta: "Manage pricing",
  };
}

export type AttentionItem = {
  id: string;
  owner: StepOwner;
  title: string;
  detail: string;
  action: { label: string; href: string } | null;
};

export type AttentionInput = {
  offers: number;
  waitingOnHomeowner: number;
  listing: ListingPresentation | null;
  compliance: ComplianceStatus | null;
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

  if (input.offers > 0) {
    push({
      id: "offers", owner: "you",
      title: `${input.offers} ${input.offers === 1 ? "offer" : "offers"} to review`,
      detail: "Each offer is yours alone until its response deadline. Accept or decline before it closes.",
      action: { label: "Review offers", href: vendorQueueHref("offers") },
    });
  }
  if (input.compliance) {
    for (const item of complianceAttentionOrder(input.compliance.items)) push(documentAttention(item, input.compliance));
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
