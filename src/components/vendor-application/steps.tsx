"use client";

import { useRef, useState, type ReactNode } from "react";
import { Loader2, Minus, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MAX_OTHER_SERVICE_LENGTH } from "@/lib/vendorApplicationServices";
import { LEE_COUNTY_SERVICE_AREAS } from "@/lib/vendorServiceAreas";
import {
  MAX_VENDOR_DOCUMENT_COUNT,
  VENDOR_DOCUMENT_ACCEPT,
  VENDOR_DOCUMENT_KINDS,
  type VendorDocumentKind,
} from "@/lib/vendorApplicationDocuments";
import {
  CREDENTIAL_OPTIONS,
  DOCUMENT_KIND_LABELS,
  LIMITS,
  PREFERRED_CONTACT_OPTIONS,
  TEAM_SIZES,
  formatFileSize,
  groupServices,
  serviceEntryCount,
  staleServiceIds,
  type Catalog,
  type FormState,
  type SelectedDocument,
  type StepErrors,
} from "@/lib/vendorApplication/form";
import { CheckCard, Field, Notice, SectionHeading, SelectInput, TextArea, TextInput } from "./fields";

// TRACE-216: the four data-entry steps of /vendors/apply. Fields, requirements and limits are
// those of the application route; nothing here adds, removes or relaxes one.

export type SetField = <K extends keyof FormState>(key: K, value: FormState[K]) => void;
export type CatalogStatus = "loading" | "failed" | "ready";
type StepProps = { form: FormState; setField: SetField; errors: StepErrors };
type CatalogProps = { catalog: Catalog | null; catalogStatus: CatalogStatus; retryCatalog: () => void };

function toggled(values: readonly string[], value: string, on: boolean) {
  return on ? (values.includes(value) ? [...values] : [...values, value]) : values.filter((item) => item !== value);
}

function CatalogFailure({ retry, children }: { retry: () => void; children: ReactNode }) {
  return (
    <Notice tone="danger" role="alert" title="The service list could not be loaded.">
      <p>{children}</p>
      <Button type="button" variant="outline" className="mt-3 h-11 border-status-danger bg-background px-4 text-status-danger" onClick={retry}>Try again</Button>
    </Notice>
  );
}

export function BusinessStep({ form, setField, errors, catalog, catalogStatus, retryCatalog }: StepProps & CatalogProps) {
  const categories = catalog?.categories.map((category) => category.name) ?? [];
  const unlisted = form.primaryCategory !== "" && catalogStatus === "ready" && !categories.includes(form.primaryCategory);
  return (
    <div className="space-y-6">
      {catalogStatus === "failed" && <CatalogFailure retry={retryCatalog}>Categories come from the current Mercurius service list. Your other entries are kept.</CatalogFailure>}
      <Field id="businessName" label="Business name" required error={errors.businessName}>
        {(attributes) => <TextInput {...attributes} autoComplete="organization" maxLength={LIMITS.businessName} value={form.businessName} onChange={(event) => setField("businessName", event.target.value)} placeholder="Your business name" />}
      </Field>
      <div className="grid gap-x-[18px] gap-y-6 sm:grid-cols-2">
        <Field id="primaryCategory" label="Primary service category" required error={errors.primaryCategory}>
          {(attributes) => (
            <SelectInput {...attributes} value={form.primaryCategory} onChange={(event) => setField("primaryCategory", event.target.value)}>
              <option value="">{catalogStatus === "loading" ? "Loading categories…" : catalogStatus === "failed" ? "Categories unavailable" : "Select a category"}</option>
              {(unlisted || (catalogStatus !== "ready" && form.primaryCategory)) && <option value={form.primaryCategory}>{form.primaryCategory}{unlisted ? " (no longer listed)" : ""}</option>}
              {categories.map((name) => <option key={name} value={name}>{name}</option>)}
            </SelectInput>
          )}
        </Field>
        <Field id="teamSize" label="Team size" required error={errors.teamSize}>
          {(attributes) => (
            <SelectInput {...attributes} value={form.teamSize} onChange={(event) => setField("teamSize", event.target.value)}>
              <option value="">How many people?</option>
              {TEAM_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
            </SelectInput>
          )}
        </Field>
      </div>
      <div className="grid gap-x-[18px] sm:grid-cols-2">
        <Field id="years" label="Years in business" required error={errors.years} help="Whole years. Enter 0 if you are just starting.">
          {(attributes) => <TextInput {...attributes} inputMode="numeric" autoComplete="off" maxLength={3} value={form.yearsExperience} onChange={(event) => setField("yearsExperience", event.target.value)} />}
        </Field>
      </div>
      <Field id="businessDescription" label="Brief business description" optional error={errors.businessDescription}>
        {(attributes) => <TextArea {...attributes} rows={3} maxLength={LIMITS.businessDescription} value={form.businessDescription} onChange={(event) => setField("businessDescription", event.target.value)} placeholder="Tell us about your business and the work you provide." />}
      </Field>
    </div>
  );
}

export function ContactStep({ form, setField, errors }: StepProps) {
  return (
    <div className="space-y-6">
      <div className="grid gap-x-[18px] gap-y-6 sm:grid-cols-2">
        <Field id="firstName" label="First name" required error={errors.firstName}>
          {(attributes) => <TextInput {...attributes} autoComplete="given-name" maxLength={LIMITS.firstName} value={form.firstName} onChange={(event) => setField("firstName", event.target.value)} />}
        </Field>
        <Field id="lastName" label="Last name" required error={errors.lastName}>
          {(attributes) => <TextInput {...attributes} autoComplete="family-name" maxLength={LIMITS.lastName} value={form.lastName} onChange={(event) => setField("lastName", event.target.value)} />}
        </Field>
      </div>
      <Field id="email" label="Email" required error={errors.email} help="If approved, we will use this email for your vendor portal invitation.">
        {(attributes) => <TextInput {...attributes} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={LIMITS.email} value={form.email} onChange={(event) => setField("email", event.target.value)} />}
      </Field>
      <div className="grid gap-x-[18px] gap-y-6 sm:grid-cols-2">
        <Field id="phone" label="Phone" required error={errors.phone}>
          {(attributes) => <TextInput {...attributes} type="tel" inputMode="tel" autoComplete="tel" maxLength={LIMITS.phone} value={form.phone} onChange={(event) => setField("phone", event.target.value)} />}
        </Field>
        <Field id="preferredContact" label="Preferred contact method">
          {(attributes) => (
            <SelectInput {...attributes} value={form.preferredContact} onChange={(event) => setField("preferredContact", event.target.value)}>
              {PREFERRED_CONTACT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </SelectInput>
          )}
        </Field>
      </div>
      <Field id="address" label="Business address" required error={errors.address}>
        {(attributes) => <TextInput {...attributes} autoComplete="street-address" maxLength={LIMITS.address} value={form.address} onChange={(event) => setField("address", event.target.value)} />}
      </Field>
      <Field id="website" label="Business website" optional error={errors.website}>
        {(attributes) => <TextInput {...attributes} inputMode="url" autoComplete="url" autoCapitalize="none" spellCheck={false} maxLength={LIMITS.website} value={form.website} onChange={(event) => setField("website", event.target.value)} placeholder="https://" />}
      </Field>
    </div>
  );
}

type ServiceAreaStepProps = StepProps & CatalogProps & {
  areas: string[];
  setAreas: (areas: string[]) => void;
  services: string[];
  setServices: (services: string[]) => void;
  otherSelected: boolean;
  setOtherSelected: (selected: boolean) => void;
  /** Names of every service seen in a catalog read, so a selection keeps its name if the list changes or fails. */
  serviceName: (id: string) => string;
};

export function ServiceAreaStep({ form, setField, errors, areas, setAreas, services, setServices, otherSelected, setOtherSelected, catalog, catalogStatus, retryCatalog, serviceName }: ServiceAreaStepProps) {
  const [search, setSearch] = useState("");
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  const entryCount = serviceEntryCount(services, otherSelected);
  const atLimit = entryCount >= LIMITS.serviceEntries;
  const stale = new Set(staleServiceIds(services, catalog));
  const filtering = search.trim() !== "" || selectedOnly;
  const groups = catalog ? groupServices(catalog, { primaryCategory: form.primaryCategory, search, selectedOnly, selected: services }) : [];
  const visibleGroups = filtering ? groups.filter((group) => group.services.length > 0) : groups;
  const matchCount = visibleGroups.reduce((total, group) => total + group.services.length, 0);
  const primaryId = groups.find((group) => group.category.name === form.primaryCategory)?.category.id ?? groups[0]?.category.id;
  const isOpen = (id: string) => filtering || (openGroups[id] ?? id === primaryId);

  return (
    <div className="space-y-8">
      <section id="service-areas" tabIndex={-1} role="group" aria-labelledby="service-areas-title" aria-describedby={cn("service-areas-title-help", errors["service-areas"] && "service-areas-title-error")} className="scroll-mt-6 rounded-lg outline-offset-8">
        <SectionHeading id="service-areas-title" title="Service areas" required help="Select at least one community in the current Lee County network. These are application coverage choices, not service-area approval." error={errors["service-areas"]}
          aside={<p className="text-[0.8125rem] font-semibold text-commitment" aria-live="polite">{areas.length} selected</p>} />
        <div className="mt-4 grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:grid-cols-3">
          {LEE_COUNTY_SERVICE_AREAS.map((area) => <CheckCard key={area} label={area} checked={areas.includes(area)} onChange={(on) => setAreas(LEE_COUNTY_SERVICE_AREAS.filter((item) => item === area ? on : areas.includes(item)))} />)}
        </div>
      </section>

      <section aria-labelledby="services-title" className="border-t border-border pt-7">
        <SectionHeading id="services-title" title="Services you offer" required help="Choose at least one listed service." />

        <div id="selected-services" tabIndex={-1} role="group" aria-label="Selected services" aria-describedby={errors["selected-services"] ? "selected-services-error" : undefined} className={cn("mt-4 scroll-mt-6 rounded-lg border px-4 py-4", errors["selected-services"] ? "border-2 border-destructive" : "border-border-strong")}>
          <p className="text-[1.0625rem] font-semibold text-commitment" aria-live="polite">{entryCount} of {LIMITS.serviceEntries} service entries selected</p>
          <p className="mt-1 text-[0.8125rem] text-muted-foreground">
            {services.length === 0 && !otherSelected ? "No services selected yet." : `${services.length} listed ${services.length === 1 ? "service" : "services"}${otherSelected ? " · 1 Other entry" : ""}`}
          </p>
          {(services.length > 0 || otherSelected) && (
            <ul aria-label="Selected service entries" className="mt-3 flex flex-wrap gap-2">
              {services.map((id) => (
                <li key={id} className="max-w-full">
                  <button type="button" aria-label={`Remove ${serviceName(id)}${stale.has(id) ? " (no longer listed)" : ""}`} onClick={() => setServices(services.filter((item) => item !== id))}
                    className={cn("inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm font-semibold [overflow-wrap:anywhere]", stale.has(id) ? "border-status-danger bg-status-danger-bg text-status-danger" : "border-commitment/40 bg-commitment/5 text-commitment hover:border-commitment")}>
                    <span>{serviceName(id)}{stale.has(id) && <span className="font-normal"> · No longer listed</span>}</span>
                    <X aria-hidden="true" className="size-3.5 shrink-0" />
                  </button>
                </li>
              ))}
              {otherSelected && (
                <li className="max-w-full">
                  <button type="button" aria-label="Remove the Other entry" onClick={() => setOtherSelected(false)} className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg border border-commitment/40 bg-commitment/5 px-3 py-2 text-left text-sm font-semibold text-commitment [overflow-wrap:anywhere] hover:border-commitment">
                    <span>Other{form.otherServices.trim() && <span className="font-normal">: {form.otherServices.trim()}</span>}</span>
                    <X aria-hidden="true" className="size-3.5 shrink-0" />
                  </button>
                </li>
              )}
            </ul>
          )}
          {atLimit && <p className="mt-3 text-[0.8125rem] font-semibold text-foreground">You have reached the limit of {LIMITS.serviceEntries} entries, including Other. Remove one to add another.</p>}
          {errors["selected-services"] && <p id="selected-services-error" className="mt-3 text-[0.8125rem] font-semibold text-destructive">{errors["selected-services"]}</p>}
        </div>

        {catalogStatus === "loading" && <p role="status" className="mt-5 flex items-center gap-2 text-[0.9375rem] text-muted-foreground"><Loader2 aria-hidden="true" className="size-4 animate-spin" />Loading the current service list…</p>}
        {catalogStatus === "failed" && <div className="mt-5"><CatalogFailure retry={retryCatalog}>Your selections and other entries are kept. Try again to see the list.</CatalogFailure></div>}
        {catalogStatus === "ready" && groups.length === 0 && (
          <Notice tone="warning" role="status" title="No services are listed right now." className="mt-5">
            <p>An application needs at least one listed service, so it cannot be continued yet. Your entries are kept.</p>
            <Button type="button" variant="outline" className="mt-3 h-11 bg-background px-4" onClick={retryCatalog}>Check again</Button>
          </Notice>
        )}

        {catalogStatus === "ready" && groups.length > 0 && (
          <>
            <div className="mt-5 grid gap-x-3 gap-y-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
              <Field id="service-search" label="Find a service" error={errors["service-search"]} className="sm:col-span-1">
                {(attributes) => <TextInput {...attributes} type="search" autoComplete="off" enterKeyHint="search" value={search} placeholder="Search all services…" onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} />}
              </Field>
              <Button type="button" variant="outline" aria-pressed={selectedOnly} onClick={() => setSelectedOnly((current) => !current)}
                className={cn("h-[50px] border-commitment px-4 text-[0.9375rem] font-semibold text-commitment hover:text-commitment", errors["service-search"] && "sm:mb-[26px]", selectedOnly && "border-2 bg-commitment/5")}>
                {selectedOnly ? "Showing selected only" : "Show selected only"}
              </Button>
            </div>
            <p role="status" className="mt-3 text-[0.8125rem] text-muted-foreground">
              {matchCount} {filtering ? "matching " : ""}listed {matchCount === 1 ? "service" : "services"}{selectedOnly ? " selected" : ""} · Your primary category appears first
            </p>

            {visibleGroups.length === 0 ? (
              <div className="mt-4 border-t border-border py-5 text-[0.9375rem] text-foreground">
                <p>{search.trim() ? <>No listed service matches “{search.trim()}”{selectedOnly ? " among your selections" : ""}.</> : "You have not selected a listed service yet."} Your selections are unchanged.</p>
                <Button type="button" variant="outline" className="mt-3 h-11 px-4" onClick={() => { setSearch(""); setSelectedOnly(false); }}>Show all services</Button>
              </div>
            ) : (
              <div className="mt-4 border-b border-border">
                {visibleGroups.map(({ category, services: options, total, selectedCount }) => {
                  const open = isOpen(category.id);
                  return (
                    <div key={category.id} role="group" aria-label={category.name} className="border-t border-border">
                      <h3>
                        {filtering ? (
                          <span className="flex min-h-[50px] items-center justify-between gap-3 py-2">
                            <span className="text-[0.9375rem] font-semibold text-foreground [overflow-wrap:anywhere]">{category.name}</span>
                            <span className="shrink-0 text-[0.8125rem] font-semibold text-muted-foreground">{selectedCount} selected · {total}</span>
                          </span>
                        ) : (
                          <button type="button" aria-expanded={open} aria-controls={`services-${category.id}`} onClick={() => setOpenGroups((current) => ({ ...current, [category.id]: !open }))}
                            className="flex min-h-[50px] w-full items-center justify-between gap-3 rounded-lg py-2 text-left">
                            <span className="text-[0.9375rem] font-semibold text-foreground [overflow-wrap:anywhere]">{category.name}</span>
                            <span className="flex shrink-0 items-center gap-1.5 text-[0.8125rem] font-semibold text-muted-foreground">
                              {selectedCount} selected · {total}
                              {open ? <Minus aria-hidden="true" className="size-3.5" /> : <Plus aria-hidden="true" className="size-3.5" />}
                            </span>
                          </button>
                        )}
                      </h3>
                      {open && (
                        <div id={`services-${category.id}`} className="grid gap-2 pb-4 sm:grid-cols-2">
                          {options.map((service) => {
                            const checked = services.includes(service.id);
                            return <CheckCard key={service.id} label={service.name} checked={checked} disabled={!checked && atLimit} onChange={(on) => { if (on && atLimit) return; setServices(toggled(services, service.id, on)); }} />;
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </section>

      <section aria-labelledby="other-services-title" className="border-t border-border pt-7">
        <SectionHeading id="other-services-title" title="Other services" aside={<p className="text-[0.8125rem] font-semibold text-muted-foreground">Optional</p>} />
        <CheckCard className="mt-4" label="My business offers an additional service" checked={otherSelected} disabled={!otherSelected && atLimit} onChange={(on) => { if (on && atLimit) return; setOtherSelected(on); }} />
        {otherSelected && (
          <Field id="otherServices" label="Describe the additional service" required error={errors.otherServices} className="mt-4"
            help={`One entry, up to ${MAX_OTHER_SERVICE_LENGTH} characters. ${form.otherServices.trim().length} of ${MAX_OTHER_SERVICE_LENGTH} used.`}>
            {(attributes) => <TextInput {...attributes} maxLength={MAX_OTHER_SERVICE_LENGTH} value={form.otherServices} onChange={(event) => setField("otherServices", event.target.value)} />}
          </Field>
        )}
        <p className="mt-3 text-[0.8125rem] leading-snug text-muted-foreground">Other supplements your listed services; it does not replace selecting one. We review the description. It does not add a service, a listing or an offer.</p>
        <Field id="additionalNotes" label="Additional notes" optional error={errors.additionalNotes} className="mt-6">
          {(attributes) => <TextArea {...attributes} rows={3} maxLength={LIMITS.additionalNotes} value={form.additionalNotes} onChange={(event) => setField("additionalNotes", event.target.value)} placeholder="Anything else we should know?" />}
        </Field>
      </section>
    </div>
  );
}

export type DocumentRejection = { name: string; reason: string };

type CredentialsStepProps = StepProps & {
  credentials: string[];
  setCredentials: (credentials: string[]) => void;
  documents: SelectedDocument[];
  rejections: DocumentRejection[];
  addDocuments: (files: File[], kind: VendorDocumentKind) => void;
  removeDocument: (id: string) => void;
};

function extension(name: string) {
  const match = /\.([a-z0-9]{2,5})$/i.exec(name);
  return match ? match[1].toUpperCase() : "FILE";
}

export function CredentialsStep({ form, setField, errors, credentials, setCredentials, documents, rejections, addDocuments, removeDocument }: CredentialsStepProps) {
  const [kind, setKind] = useState<VendorDocumentKind>("license");
  const fileInput = useRef<HTMLInputElement>(null);
  const full = documents.length >= MAX_VENDOR_DOCUMENT_COUNT;
  return (
    <div className="space-y-6">
      <Notice title="Required to apply">
        Your license or business tax receipt number is required. Insurance and supporting documents are optional at application. Applicable approval requirements remain in place.
      </Notice>
      <Field id="licenseNumber" label="License or business tax receipt number" required error={errors.licenseNumber}>
        {(attributes) => <TextInput {...attributes} autoComplete="off" maxLength={LIMITS.licenseNumber} value={form.licenseNumber} onChange={(event) => setField("licenseNumber", event.target.value)} />}
      </Field>
      <Field id="insuranceNumber" label="Insurance policy number" optional error={errors.insuranceNumber}>
        {(attributes) => <TextInput {...attributes} autoComplete="off" maxLength={LIMITS.insurancePolicyNumber} value={form.insurancePolicyNumber} onChange={(event) => setField("insurancePolicyNumber", event.target.value)} />}
      </Field>

      <section role="group" aria-labelledby="credential-information-title" aria-describedby="credential-information-title-help" className="border-t border-border pt-7">
        <SectionHeading id="credential-information-title" title="Credential information" aside={<p className="text-[0.8125rem] font-semibold text-muted-foreground">Optional</p>} help="Select the credentials that apply today. These are self-reported until reviewed." />
        <div className="mt-4 grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:grid-cols-3">
          {CREDENTIAL_OPTIONS.map((option) => <CheckCard key={option.id} label={option.label} checked={credentials.includes(option.id)} onChange={(on) => setCredentials(CREDENTIAL_OPTIONS.map((item) => item.id as string).filter((id) => id === option.id ? on : credentials.includes(id)))} />)}
        </div>
        {credentials.includes("other") && (
          <Field id="otherCertification" label="Other certification" optional error={errors.otherCertification} className="mt-5">
            {(attributes) => <TextInput {...attributes} maxLength={LIMITS.otherCertification} value={form.otherCertification} onChange={(event) => setField("otherCertification", event.target.value)} />}
          </Field>
        )}
      </section>

      <section aria-labelledby="supporting-documents-title" className="border-t border-border pt-7">
        <SectionHeading id="supporting-documents-title" title="Supporting documents" aside={<p className="text-[0.8125rem] font-semibold text-muted-foreground" aria-live="polite">{documents.length} of {MAX_VENDOR_DOCUMENT_COUNT} selected</p>} />
        <div className="mt-4 rounded-lg border border-border-strong px-4 py-4">
          <p className="text-[0.9375rem] font-semibold text-foreground">Add a document (optional)</p>
          <p id="document-limits" className="mt-1.5 text-[0.8125rem] leading-snug text-muted-foreground">
            License, insurance or other. PDF, JPG, PNG, WebP, HEIC or HEIF; 10 MB per file, {MAX_VENDOR_DOCUMENT_COUNT} files total.
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <div>
              <label htmlFor="documentKind" className="sr-only">Document type</label>
              <SelectInput id="documentKind" value={kind} onChange={(event) => setKind(event.target.value as VendorDocumentKind)}>
                {VENDOR_DOCUMENT_KINDS.map((value) => <option key={value} value={value}>{DOCUMENT_KIND_LABELS[value]}</option>)}
              </SelectInput>
            </div>
            <Button type="button" variant="outline" disabled={full} aria-describedby="document-limits" onClick={() => fileInput.current?.click()} className="h-[50px] border-commitment px-8 text-[0.9375rem] font-semibold text-commitment hover:text-commitment">Choose file</Button>
            <input ref={fileInput} type="file" multiple hidden accept={VENDOR_DOCUMENT_ACCEPT} data-document-input
              onChange={(event) => { addDocuments(Array.from(event.target.files ?? []), kind); event.target.value = ""; }} />
          </div>
          {full && <p className="mt-3 text-[0.8125rem] font-semibold text-foreground">You have selected the maximum of {MAX_VENDOR_DOCUMENT_COUNT} documents. Remove one to add another.</p>}
        </div>

        {rejections.length > 0 && (
          <Notice tone="danger" role="alert" className="mt-4" title={rejections.length === 1 ? "Document not added" : `${rejections.length} documents not added`}>
            <ul className="space-y-1">
              {rejections.map((rejection, index) => <li key={`${rejection.name}-${index}`} className="[overflow-wrap:anywhere]">{rejection.name} was not added. {rejection.reason}</li>)}
            </ul>
            {documents.length > 0 && <p className="mt-1">Your other selected documents are unchanged.</p>}
          </Notice>
        )}

        {documents.length > 0 && (
          <ul aria-label="Selected documents" className="mt-4 space-y-2">
            {documents.map((document) => (
              <li key={document.id} className="flex items-center gap-3 rounded-lg border border-border px-3 py-2.5">
                <span aria-hidden="true" className="flex h-11 w-10 shrink-0 items-center justify-center rounded-md border border-commitment/30 bg-commitment/5 text-[0.625rem] font-bold text-commitment">{extension(document.file.name)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-foreground [overflow-wrap:anywhere]">{document.file.name}</span>
                  <span className="mt-0.5 block text-[0.8125rem] text-muted-foreground">{DOCUMENT_KIND_LABELS[document.kind]} · {formatFileSize(document.file.size)} · Selected</span>
                </span>
                <button type="button" aria-label={`Remove ${document.file.name}`} onClick={() => removeDocument(document.id)} className="inline-flex min-h-11 shrink-0 items-center rounded-lg px-2 text-[0.8125rem] font-semibold text-destructive hover:underline">Remove</button>
              </li>
            ))}
          </ul>
        )}

        <Notice title="Private document handling" className="mt-4">
          Files stay on this device until you submit, then transfer to private storage. Only authorized Mercurius administrators can open them during review. If you refresh or leave this page, choose them again.
        </Notice>
      </section>
    </div>
  );
}
