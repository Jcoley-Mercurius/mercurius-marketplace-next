"use client";

import type { ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { STANDARD_COMMISSION_LABEL, standardSplit } from "@/lib/commission";
import { formatCents as formatUsd } from "@/lib/pricingContent";
import {
  CREDENTIAL_OPTIONS,
  DOCUMENT_KIND_LABELS,
  PREFERRED_CONTACT_OPTIONS,
  type FormState,
  type SelectedDocument,
  type StepId,
} from "@/lib/vendorApplication/form";
import type { DocumentTransferStatus, SubmissionProgress } from "@/lib/vendorApplication/submission";
import { Notice } from "./fields";

// DEC-2026-067 worked example: $100 → $10 commission, $90 to the vendor before separate deductions.
const EXAMPLE_SERVICE_CENTS = 10000;
const EXAMPLE_SPLIT = standardSplit(EXAMPLE_SERVICE_CENTS);

const transferLabel: Record<DocumentTransferStatus, string> = {
  waiting: "Waiting",
  transferring: "Transferring…",
  transferred: "Transferred, awaiting confirmation",
  not_transferred: "Not transferred",
};

type Row = [label: string, value: ReactNode | null];

function Section({ title, editLabel, onEdit, disabled, rows }: { title: string; editLabel: string; onEdit: () => void; disabled: boolean; rows: Row[] }) {
  return (
    <section className="border-t border-border pt-4 pb-5">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-semibold tracking-tight text-foreground">{title}</h2>
        <button type="button" aria-label={editLabel} disabled={disabled} onClick={onEdit} className="inline-flex min-h-11 items-center rounded-lg px-2 text-[0.9375rem] font-semibold text-commitment underline-offset-4 hover:underline disabled:cursor-not-allowed disabled:opacity-60 -mr-2">Edit</button>
      </div>
      <dl className="mt-1 grid grid-cols-[minmax(0,2fr)_minmax(0,5fr)] gap-x-4 gap-y-2.5 sm:grid-cols-[250px_minmax(0,1fr)] sm:gap-x-0">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-[0.8125rem] leading-snug text-muted-foreground sm:pt-0.5">{label}</dt>
            <dd className="text-[0.9375rem] leading-snug [overflow-wrap:anywhere]">{value === null || value === "" ? <span className="text-muted-foreground">Not provided</span> : <span className="text-foreground">{value}</span>}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export type ReviewStepProps = {
  form: FormState;
  areas: string[];
  serviceNames: string[];
  otherSelected: boolean;
  credentials: string[];
  documents: SelectedDocument[];
  progress: SubmissionProgress | null;
  locked: boolean;
  onEdit: (step: StepId) => void;
};

export function ReviewStep({ form, areas, serviceNames, otherSelected, credentials, documents, progress, locked, onEdit }: ReviewStepProps) {
  const text = (value: string) => value.trim() || null;
  const credentialLabels = CREDENTIAL_OPTIONS.filter((option) => credentials.includes(option.id)).map((option) => option.label);
  const transferring = documents.filter((document) => progress?.documents[document.id] === "transferring").length;
  const attempted = documents.filter((document) => ["transferred", "not_transferred"].includes(progress?.documents[document.id] ?? "")).length;
  return (
    <div>
      <Section title="Business" editLabel="Edit business" disabled={locked} onEdit={() => onEdit(1)} rows={[
        ["Business name", text(form.businessName)],
        ["Category", text(form.primaryCategory)],
        ["Team", text(form.teamSize)],
        ["Years in business", text(form.yearsExperience)],
        ["Description", text(form.businessDescription)],
      ]} />
      <Section title="Contact" editLabel="Edit contact" disabled={locked} onEdit={() => onEdit(2)} rows={[
        ["Contact", text(`${form.firstName.trim()} ${form.lastName.trim()}`)],
        ["Email", text(form.email.toLowerCase())],
        ["Phone", text(form.phone)],
        ["Address", text(form.address)],
        ["Website", text(form.website)],
        ["Preferred method", PREFERRED_CONTACT_OPTIONS.find((option) => option.value === form.preferredContact)?.label ?? null],
      ]} />
      <Section title="Service area & services" editLabel="Edit service area and services" disabled={locked} onEdit={() => onEdit(3)} rows={[
        [`Communities (${areas.length})`, areas.join(", ") || null],
        [`Listed services (${serviceNames.length})`, serviceNames.join(", ") || null],
        ["Other", otherSelected ? text(form.otherServices) : null],
        ["Notes", text(form.additionalNotes)],
      ]} />
      <Section title="Credentials & documents" editLabel="Edit credentials and documents" disabled={locked} onEdit={() => onEdit(4)} rows={[
        ["License / tax receipt", text(form.licenseNumber)],
        ["Insurance", text(form.insurancePolicyNumber)],
        ["Credentials", credentialLabels.join(", ") || null],
        ["Other certification", text(form.otherCertification)],
        [`Documents (${documents.length})`, documents.length === 0 ? <span className="text-muted-foreground">None selected (optional)</span> : (
          <ul className="space-y-1.5">
            {documents.map((document) => <li key={document.id}>{document.file.name} · {DOCUMENT_KIND_LABELS[document.kind]} · Selected, not attached yet</li>)}
          </ul>
        )],
      ]} />

      <Notice title="Commercial terms">
        Free to join, no setup fee. {STANDARD_COMMISSION_LABEL} standard commission on completed jobs. Example: {formatUsd(EXAMPLE_SERVICE_CENTS)} service subtotal → {formatUsd(EXAMPLE_SPLIT.commissionCents)} commission and {formatUsd(EXAMPLE_SPLIT.vendorProceedsCents)} to you before any separate deductions. Tips are yours in full.
      </Notice>

      <div role="status" aria-live="polite" className="mt-5 empty:hidden">
        {progress && (
          <div className="rounded-lg border border-border-strong px-4 py-4">
            <p className="flex items-center gap-2.5 text-[0.9375rem] font-semibold text-foreground">
              <Loader2 aria-hidden="true" className="size-4 shrink-0 animate-spin text-commitment" />
              {progress.phase === "saving" && "Saving your application…"}
              {progress.phase === "uploading" && `Transferring documents privately: ${attempted + (transferring ? 1 : 0)} of ${documents.length}…`}
              {progress.phase === "finalizing" && "Confirming your attachments…"}
            </p>
            <p className="mt-1.5 text-[0.8125rem] text-muted-foreground">Keep this page open until this finishes.</p>
            {progress.phase !== "saving" && documents.length > 0 && (
              <ul aria-label="Document transfers" className="mt-3 space-y-1.5 text-[0.8125rem]">
                {documents.map((document) => (
                  <li key={document.id} className="flex flex-wrap justify-between gap-x-4 [overflow-wrap:anywhere]">
                    <span className="text-foreground">{document.file.name}</span>
                    <span className="text-muted-foreground">{transferLabel[progress.documents[document.id] ?? "waiting"]}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
