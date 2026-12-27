// TRACE-216: the public vendor application's client state, step validation and request payload.
// The server route (src/app/api/vendor-applications/route.ts) stays the authority; these checks
// repeat its required fields and limits so an applicant is told before the request is sent.
import {
  MAX_OTHER_SERVICE_LENGTH,
  otherServiceEntry,
} from "@/lib/vendorApplicationServices";
import { LEE_COUNTY_SERVICE_AREAS } from "@/lib/vendorServiceAreas";
import {
  MAX_VENDOR_DOCUMENT_COUNT,
  validateVendorDocument,
  type VendorDocumentKind,
} from "@/lib/vendorApplicationDocuments";

export const STEPS = [
  { id: 1, label: "Business" },
  { id: 2, label: "Contact" },
  { id: 3, label: "Service area" },
  { id: 4, label: "Credentials" },
  { id: 5, label: "Review" },
] as const;
export type StepId = (typeof STEPS)[number]["id"];

export const TEAM_SIZES = ["Just me", "2–5", "6–10", "11–25", "25+"] as const;

export const PREFERRED_CONTACT_OPTIONS = [
  { value: "either", label: "Either" },
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone" },
] as const;

export const CREDENTIAL_OPTIONS = [
  { id: "licensed", label: "Licensed" },
  { id: "insured", label: "Fully insured" },
  { id: "bbb", label: "BBB accredited" },
  { id: "angi", label: "Angi listed" },
  { id: "google_reviews", label: "Google reviews" },
  { id: "other", label: "Other certification" },
] as const;

export const DOCUMENT_KIND_LABELS: Record<VendorDocumentKind, string> = {
  license: "License",
  insurance: "Insurance",
  other: "Other",
};

/** Server limits (parseApplication and parseDocuments in the application route). */
export const LIMITS = {
  businessName: 160,
  primaryCategory: 160,
  businessDescription: 4_000,
  firstName: 100,
  lastName: 100,
  email: 254,
  phone: 50,
  address: 300,
  website: 500,
  additionalNotes: 4_000,
  licenseNumber: 200,
  insurancePolicyNumber: 200,
  otherCertification: 500,
  serviceEntries: 50,
  documentName: 180,
} as const;

export type FormState = {
  businessName: string;
  primaryCategory: string;
  teamSize: string;
  yearsExperience: string;
  businessDescription: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  website: string;
  preferredContact: string;
  otherServices: string;
  additionalNotes: string;
  otherCertification: string;
  licenseNumber: string;
  insurancePolicyNumber: string;
};

export const INITIAL_FORM: FormState = {
  businessName: "", primaryCategory: "", teamSize: "", yearsExperience: "",
  businessDescription: "", firstName: "", lastName: "", email: "", phone: "",
  address: "", website: "", preferredContact: "either", otherServices: "", additionalNotes: "",
  otherCertification: "", licenseNumber: "", insurancePolicyNumber: "",
};

export type CatalogCategory = { id: string; name: string };
export type CatalogService = { id: string; name: string; category_id: string };
export type Catalog = { categories: CatalogCategory[]; services: CatalogService[] };

export type SelectedDocument = { id: string; file: File; kind: VendorDocumentKind };

export type ApplicationState = {
  form: FormState;
  areas: string[];
  services: string[];
  otherSelected: boolean;
  credentials: string[];
  /** null while the catalog has not been read (loading or failed). */
  catalog: Catalog | null;
};

/** Field or group id → message, in the order the fields appear. */
export type StepErrors = Record<string, string>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Whole years from 0 to 100, or null. Blank is missing, not zero; a decimal, a sign, an
 * exponent or any other text is refused instead of being truncated.
 */
export function parseYearsExperience(value: string): number | null {
  const text = value.trim();
  if (!/^\d{1,3}$/.test(text)) return null;
  const years = Number(text);
  return years <= 100 ? years : null;
}

/** Catalog ids in the selection that the current catalog no longer lists. */
export function staleServiceIds(services: readonly string[], catalog: Catalog | null): string[] {
  if (!catalog) return [];
  const active = new Set(catalog.services.map((service) => service.id));
  return services.filter((id) => !active.has(id));
}

/** Listed services plus the one Other entry, the number the server caps at 50. */
export function serviceEntryCount(services: readonly string[], otherSelected: boolean) {
  return services.length + (otherSelected ? 1 : 0);
}

function required(errors: StepErrors, id: string, value: string, missing: string, max: number, tooLong: string) {
  const text = value.trim();
  if (!text) errors[id] = missing;
  else if (text.length > max) errors[id] = tooLong;
}

function optional(errors: StepErrors, id: string, value: string, max: number, tooLong: string) {
  if (value.trim().length > max) errors[id] = tooLong;
}

export function validateStep(step: StepId, state: ApplicationState): StepErrors {
  const { form } = state;
  const errors: StepErrors = {};
  if (step === 1) {
    required(errors, "businessName", form.businessName, "Enter your business name.", LIMITS.businessName, `Keep the business name to ${LIMITS.businessName} characters or fewer.`);
    if (!form.primaryCategory) {
      errors.primaryCategory = "Choose your primary service category.";
    } else if (state.catalog && !state.catalog.categories.some((category) => category.name === form.primaryCategory)) {
      errors.primaryCategory = "That category is no longer listed. Choose a category from the current list.";
    }
    if (!(TEAM_SIZES as readonly string[]).includes(form.teamSize)) errors.teamSize = "Choose your team size.";
    if (!form.yearsExperience.trim()) errors.years = "Enter your years in business. Enter 0 if you are just starting.";
    else if (parseYearsExperience(form.yearsExperience) === null) errors.years = "Enter whole years from 0 to 100, without decimals.";
    optional(errors, "businessDescription", form.businessDescription, LIMITS.businessDescription, `Keep the description to ${LIMITS.businessDescription.toLocaleString("en-US")} characters or fewer.`);
  }
  if (step === 2) {
    required(errors, "firstName", form.firstName, "Enter your first name.", LIMITS.firstName, `Keep the first name to ${LIMITS.firstName} characters or fewer.`);
    required(errors, "lastName", form.lastName, "Enter your last name.", LIMITS.lastName, `Keep the last name to ${LIMITS.lastName} characters or fewer.`);
    const email = form.email.trim();
    if (!email) errors.email = "Enter your email address.";
    else if (!EMAIL.test(email) || email.length > LIMITS.email) errors.email = "Enter a valid email address.";
    required(errors, "phone", form.phone, "Enter your phone number.", LIMITS.phone, `Keep the phone number to ${LIMITS.phone} characters or fewer.`);
    required(errors, "address", form.address, "Enter your business address.", LIMITS.address, `Keep the address to ${LIMITS.address} characters or fewer.`);
    optional(errors, "website", form.website, LIMITS.website, `Keep the website to ${LIMITS.website} characters or fewer.`);
  }
  if (step === 3) {
    const allowed = new Set<string>(LEE_COUNTY_SERVICE_AREAS);
    if (!state.areas.some((area) => allowed.has(area))) errors["service-areas"] = "Select at least one service area.";
    const stale = staleServiceIds(state.services, state.catalog);
    if (stale.length > 0) {
      errors["selected-services"] = stale.length === 1
        ? "One selected service is no longer listed. Remove it to continue."
        : `${stale.length} selected services are no longer listed. Remove them to continue.`;
    } else if (state.services.length === 0) {
      errors["service-search"] = state.otherSelected
        ? "Choose at least one listed service. Other adds to your listed services; it does not replace them."
        : "Choose at least one listed service.";
    } else if (serviceEntryCount(state.services, state.otherSelected) > LIMITS.serviceEntries) {
      errors["selected-services"] = `Select no more than ${LIMITS.serviceEntries} service entries, including Other.`;
    }
    if (state.otherSelected) {
      const description = form.otherServices.trim();
      if (!description) errors.otherServices = "Describe the additional service, or untick the box.";
      else if (description.length > MAX_OTHER_SERVICE_LENGTH) errors.otherServices = `Keep the description to ${MAX_OTHER_SERVICE_LENGTH} characters or fewer.`;
    }
    optional(errors, "additionalNotes", form.additionalNotes, LIMITS.additionalNotes, `Keep the notes to ${LIMITS.additionalNotes.toLocaleString("en-US")} characters or fewer.`);
  }
  if (step === 4) {
    required(errors, "licenseNumber", form.licenseNumber, "Enter your license or business tax receipt number.", LIMITS.licenseNumber, `Keep the number to ${LIMITS.licenseNumber} characters or fewer.`);
    optional(errors, "insuranceNumber", form.insurancePolicyNumber, LIMITS.insurancePolicyNumber, `Keep the policy number to ${LIMITS.insurancePolicyNumber} characters or fewer.`);
    optional(errors, "otherCertification", form.otherCertification, LIMITS.otherCertification, `Keep the certification to ${LIMITS.otherCertification} characters or fewer.`);
  }
  return errors;
}

/** The first of steps 1 to 4 that does not pass, or null. */
export function firstInvalidStep(state: ApplicationState): StepId | null {
  for (const step of [1, 2, 3, 4] as const) {
    if (Object.keys(validateStep(step, state)).length > 0) return step;
  }
  return null;
}

/** The `application` object the route has always received; names, order and normalization unchanged. */
export function buildApplicationPayload(state: ApplicationState) {
  const { form } = state;
  const other = form.otherServices.trim();
  return {
    business_name: form.businessName.trim(),
    first_name: form.firstName.trim(),
    last_name: form.lastName.trim(),
    email: form.email.trim().toLowerCase(),
    phone: form.phone.trim(),
    address: form.address.trim(),
    // Validated before this is called; null is refused by the server instead of becoming 0.
    years_experience: parseYearsExperience(form.yearsExperience),
    services: [...new Set(state.services), ...(state.otherSelected && other ? [otherServiceEntry(other)] : [])],
    service_areas: state.areas.join(", "),
    availability: null,
    primary_category: form.primaryCategory,
    team_size: form.teamSize,
    business_description: form.businessDescription.trim() || null,
    website: form.website.trim() || null,
    preferred_contact: form.preferredContact,
    credentials: state.credentials,
    other_certification: form.otherCertification.trim() || null,
    additional_notes: form.additionalNotes.trim() || null,
    license_number: form.licenseNumber.trim(),
    insurance_policy_number: form.insurancePolicyNumber.trim() || null,
  };
}

export function documentDescriptors(documents: readonly SelectedDocument[]) {
  return documents.map((document) => ({
    clientId: document.id,
    kind: document.kind,
    name: document.file.name,
    size: document.file.size,
    type: document.file.type,
  }));
}

type FileLike = Pick<File, "name" | "size" | "type">;

/**
 * Splits newly chosen files into those that can be added and those refused, each with a
 * reason. Files already selected are never touched. The type, empty and size rules are the
 * shared validateVendorDocument; the count and name-length rules are the route's.
 */
export function partitionNewDocuments<T extends FileLike>(incoming: readonly T[], selectedCount: number) {
  const accepted: T[] = [];
  const rejected: Array<{ name: string; reason: string }> = [];
  for (const file of incoming) {
    const invalid = validateVendorDocument(file);
    if (invalid) {
      rejected.push({ name: file.name, reason: invalid });
    } else if (file.name.trim().length > LIMITS.documentName) {
      rejected.push({ name: file.name, reason: `Rename the file to ${LIMITS.documentName} characters or fewer.` });
    } else if (selectedCount + accepted.length >= MAX_VENDOR_DOCUMENT_COUNT) {
      rejected.push({ name: file.name, reason: `An application can include up to ${MAX_VENDOR_DOCUMENT_COUNT} documents. Remove one to add another.` });
    } else {
      accepted.push(file);
    }
  }
  return { accepted, rejected };
}

export function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export type ServiceGroup = {
  category: CatalogCategory;
  /** Services shown under the current search and selected-only filters. */
  services: CatalogService[];
  total: number;
  selectedCount: number;
};

/**
 * Catalog groups in catalog order with the applicant's primary category first. Search is a
 * case-insensitive match on service or category name. Filtering only changes what is listed;
 * the selection is never read back from it.
 */
export function groupServices(
  catalog: Catalog,
  options: { primaryCategory: string; search: string; selectedOnly: boolean; selected: readonly string[] },
): ServiceGroup[] {
  const query = options.search.trim().toLowerCase();
  const selected = new Set(options.selected);
  return catalog.categories
    .map((category) => {
      const all = catalog.services.filter((service) => service.category_id === category.id);
      const categoryMatches = query !== "" && category.name.toLowerCase().includes(query);
      const services = all.filter((service) =>
        (!options.selectedOnly || selected.has(service.id)) &&
        (query === "" || categoryMatches || service.name.toLowerCase().includes(query)));
      return { category, services, total: all.length, selectedCount: all.filter((service) => selected.has(service.id)).length };
    })
    .filter((group) => group.total > 0)
    .sort((a, b) => Number(b.category.name === options.primaryCategory) - Number(a.category.name === options.primaryCategory));
}

/** True once the applicant has entered or chosen anything that leaving would lose. */
export function isDirty(state: ApplicationState, documentCount: number) {
  return documentCount > 0 || state.areas.length > 0 || state.services.length > 0 || state.otherSelected ||
    state.credentials.length > 0 ||
    (Object.keys(INITIAL_FORM) as Array<keyof FormState>).some((key) => state.form[key] !== INITIAL_FORM[key]);
}
