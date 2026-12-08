"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, FileSignature, FileText, ShieldCheck } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { documentRowState } from "@/lib/vendorPortalStatus";
import type { ComplianceStatus } from "@/lib/vendorCompliance";
import { cn } from "@/lib/utils";
import { PrototypeTag, QuietCard, StatusPill, type PillTone } from "./PortalPrimitives";

// Vendor portal prototype. Insurance and the marketplace agreement read the provider's own
// checklist (vendor_own_compliance_status) and link to the existing Compliance Documents page,
// where uploads already work. In-portal signing and the tax form are PROPOSED: they run on
// sample data in this session only and write nothing.

type SampleState = "idle" | "signed" | "submitted";
type DialogKind = "agreement" | "tax" | null;

const SAMPLE_BUSINESS = "Sample Business LLC";
const SAMPLE_SIGNER = "Alex Example";

export function VendorDocumentsCard({ status, unavailable }: { status: ComplianceStatus | null; unavailable: boolean }) {
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [agreementSample, setAgreementSample] = useState<SampleState>("idle");
  const [taxSample, setTaxSample] = useState<SampleState>("idle");
  const [notice, setNotice] = useState("");

  const find = (kind: string) => status?.items.find((item) => item.kind === kind);
  const insurance = documentRowState(find("insurance"));
  const agreement = documentRowState(find("agreement"));
  const agreementRecorded = find("agreement")?.state === "current";
  const insuranceItem = find("insurance");
  const insuranceNeedsUpload = Boolean(status?.accepting_uploads && insuranceItem && insuranceItem.state !== "current" && insuranceItem.awaiting_review === 0);

  const rows: Array<{ id: string; icon: typeof FileText; name: string; pill: { label: string; tone: PillTone }; detail: string; action: React.ReactNode; proposed?: boolean }> = [
    {
      id: "insurance", icon: ShieldCheck, name: "Certificate of insurance",
      pill: unavailable ? { label: "Status unavailable", tone: "neutral" } : { label: insurance.label, tone: insurance.tone },
      detail: unavailable ? "Your checklist could not be loaded. Uploads still work on the documents page." : insurance.detail,
      action: (
        <Link href={insuranceNeedsUpload ? "/vendor/compliance#renewal-upload-title" : "/vendor/compliance"} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "w-full sm:w-auto")}>
          {insuranceNeedsUpload ? (insuranceItem?.state === "expiring" ? "Upload renewal" : "Upload insurance") : "View details"}
        </Link>
      ),
    },
    {
      id: "agreement", icon: FileSignature, name: "Vendor agreement",
      pill: agreementSample === "signed"
        ? { label: "Signed · sample", tone: "success" }
        : unavailable ? { label: "Status unavailable", tone: "neutral" } : { label: agreementRecorded ? "On record" : agreement.label, tone: agreement.tone },
      detail: agreementSample === "signed"
        ? "Sample signature recorded for this session only."
        : agreementRecorded ? "Mercurius recorded your marketplace agreement." : "Mercurius records the marketplace agreement during onboarding.",
      action: <Button variant="outline" size="sm" className="w-full sm:w-auto" onClick={() => setDialog("agreement")}>{agreementSample === "signed" || agreementRecorded ? "View signed copy" : "Review and sign"}</Button>,
      proposed: true,
    },
    {
      id: "tax", icon: FileText, name: "Tax form (W-9)",
      pill: taxSample === "submitted" ? { label: "Under review · sample", tone: "info" } : { label: "Not collected yet", tone: "neutral" },
      detail: taxSample === "submitted" ? "Sample form submitted for this session only. Mercurius review would be the next step." : "Mercurius does not collect a tax form in the portal today.",
      action: <Button variant="outline" size="sm" className="w-full sm:w-auto" onClick={() => setDialog("tax")}>{taxSample === "submitted" ? "View submission" : "Open tax form"}</Button>,
      proposed: true,
    },
  ];

  return (
    <QuietCard aria-labelledby="overview-documents">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 id="overview-documents" className="font-heading text-base font-semibold">Documents</h3>
          <p className="mt-1 text-sm text-muted-foreground">Insurance, vendor agreement and tax form.</p>
        </div>
      </div>
      <ul className="mt-4 divide-y divide-border" aria-label="Document status">
        {rows.map((row) => (
          <li key={row.id} className="flex flex-col gap-3 py-3.5 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-sage-dark"><row.icon className="h-4 w-4" aria-hidden="true" /></span>
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-foreground">
                  {row.name}
                  <StatusPill tone={row.pill.tone}>{row.pill.label}</StatusPill>
                </p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{row.detail}</p>
                {row.proposed && <PrototypeTag className="mt-1.5">Proposed · sample interaction</PrototypeTag>}
              </div>
            </div>
            <div className="shrink-0 sm:pl-3">{row.action}</div>
          </li>
        ))}
      </ul>
      <p role="status" aria-live="polite" className={cn("rounded-lg bg-accent-subtle px-3 py-2 text-sm text-foreground", !notice && "hidden")}>{notice}</p>
      <Link href="/vendor/compliance" className="mt-auto inline-flex min-h-11 items-center gap-1.5 pt-3 text-sm font-semibold text-sage-dark hover:underline">
        Open documents<ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>

      <AgreementDialog
        open={dialog === "agreement"}
        recorded={agreementRecorded}
        sampleSigned={agreementSample === "signed"}
        close={() => setDialog(null)}
        sign={() => { setAgreementSample("signed"); setDialog(null); setNotice("Sample agreement signed. Nothing was saved."); }}
      />
      <TaxDialog
        open={dialog === "tax"}
        submitted={taxSample === "submitted"}
        close={() => setDialog(null)}
        submit={() => { setTaxSample("submitted"); setDialog(null); setNotice("Sample tax form submitted. Nothing was saved; Mercurius review would be the next step."); }}
      />
    </QuietCard>
  );
}

function AgreementDialog({ open, recorded, sampleSigned, close, sign }: {
  open: boolean; recorded: boolean; sampleSigned: boolean; close: () => void; sign: () => void;
}) {
  const [business, setBusiness] = useState("");
  const [signer, setSigner] = useState("");
  const [reviewed, setReviewed] = useState(false);
  const [showFlow, setShowFlow] = useState(false);
  const viewing = (recorded || sampleSigned) && !showFlow;
  const reset = () => { setBusiness(""); setSigner(""); setReviewed(false); setShowFlow(false); };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) { reset(); close(); } }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{viewing ? "Vendor agreement" : "Review and sign the vendor agreement"}</DialogTitle>
          <DialogDescription>
            {viewing ? "A copy for your records." : "Complete the business details, review the terms, and sign."}
          </DialogDescription>
          <PrototypeTag>Proposed · sample agreement, nothing is saved</PrototypeTag>
        </DialogHeader>
        {viewing ? (
          <div className="space-y-3">
            <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm">
              <p className="font-semibold">Sample agreement · sample version</p>
              <p className="mt-1 text-muted-foreground">{SAMPLE_BUSINESS}</p>
              <p className="text-muted-foreground">Signed by {SAMPLE_SIGNER} (sample signer)</p>
            </div>
            <p className="text-xs leading-5 text-muted-foreground">
              {recorded && !sampleSigned
                ? "Mercurius has your marketplace agreement on record. Today the portal shows its status only; a signed copy like this one is proposed."
                : "Sample signature for this session only."}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="max-h-44 overflow-y-auto rounded-xl border border-border bg-muted/40 p-4 text-sm leading-6" tabIndex={0} role="group" aria-label="Sample agreement text">
              <p className="font-semibold">Sample agreement</p>
              <p className="mt-1 text-muted-foreground">In the portal, the current vendor agreement and the business details it needs would appear here before signing.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5"><Label htmlFor="sample-business">Business name</Label><Input id="sample-business" className="h-11" value={business} readOnly placeholder="Sample business name" /></div>
              <div className="space-y-1.5"><Label htmlFor="sample-signer">Authorized signer</Label><Input id="sample-signer" className="h-11" value={signer} readOnly placeholder="Sample signer name" /></div>
            </div>
            <Button variant="outline" size="sm" onClick={() => { setBusiness(SAMPLE_BUSINESS); setSigner(SAMPLE_SIGNER); }}>Fill sample details</Button>
            <Checkbox label="I reviewed the sample agreement" checked={reviewed} onChange={(event) => setReviewed(event.target.checked)} />
          </div>
        )}
        <DialogFooter>
          {viewing && <Button variant="ghost" onClick={() => setShowFlow(true)}>Preview signing flow</Button>}
          <Button variant="outline" onClick={() => { reset(); close(); }}>{viewing ? "Close" : "Cancel"}</Button>
          {!viewing && <Button variant="commitment" disabled={!reviewed || !signer} onClick={() => { reset(); sign(); }}>Sign sample agreement</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TaxDialog({ open, submitted, close, submit }: { open: boolean; submitted: boolean; close: () => void; submit: () => void }) {
  const [useSample, setUseSample] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) { setUseSample(false); close(); } }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Tax form (W-9)</DialogTitle>
          <DialogDescription>
            {submitted ? "Your sample submission." : "Open the blank Form W-9, complete it, and submit a copy for review."}
          </DialogDescription>
          <PrototypeTag>Proposed · sample file, nothing is uploaded</PrototypeTag>
        </DialogHeader>
        {submitted ? (
          <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm">
            <p className="font-semibold">Sample submission</p>
            <p className="mt-1 text-muted-foreground">sample-completed-w9.pdf</p>
            <p className="text-muted-foreground">Mercurius reviews the submission and would confirm the outcome.</p>
          </div>
        ) : (
          <div className="space-y-3 text-sm">
            <p><a href="https://www.irs.gov/pub/irs-pdf/fw9.pdf" target="_blank" rel="noopener noreferrer" className="font-medium text-sage-dark underline underline-offset-4">Open blank W-9 on IRS.gov</a></p>
            <Checkbox label="Use sample-completed-w9.pdf" checked={useSample} onChange={(event) => setUseSample(event.target.checked)} className="rounded-lg border border-dashed border-border-strong px-3" />
            <p className="text-xs leading-5 text-muted-foreground">A tax form holds a taxpayer identification number. A real version would need its own storage, access and retention rules before any file is accepted.</p>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => { setUseSample(false); close(); }}>{submitted ? "Close" : "Cancel"}</Button>
          {!submitted && <Button variant="commitment" disabled={!useSample} onClick={() => { setUseSample(false); submit(); }}>Submit sample</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
