import type { ReactNode } from "react";
import { FlaskConical } from "lucide-react";
import { stepOwnerLabel, type StepOwner } from "@/lib/vendorPortalStatus";
import { cn } from "@/lib/utils";

// Vendor portal prototype: small shared pieces for the Overview and Profile. Tones use the MDS
// status tokens; every pill carries its meaning in text, never in colour alone.

export type PillTone = "success" | "info" | "warning" | "danger" | "neutral";

const pillTone: Record<PillTone, string> = {
  success: "border-status-success bg-status-success-bg text-status-success",
  info: "border-status-info bg-status-info-bg text-status-info",
  warning: "border-status-warning bg-status-warning-bg text-status-warning",
  danger: "border-status-danger bg-status-danger-bg text-status-danger",
  neutral: "border-border-strong bg-muted text-foreground",
};

export function StatusPill({ tone = "neutral", children, className }: { tone?: PillTone; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex w-fit max-w-full items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5", pillTone[tone], className)}>
      {children}
    </span>
  );
}

const ownerTone: Record<StepOwner, string> = {
  you: "border-accent-border bg-background text-sage-dark",
  mercurius: "border-status-info bg-status-info-bg text-status-info",
  homeowner: "border-border-strong bg-background text-foreground",
};

/** Who takes the next step. Shown whenever it is not the vendor. */
export function OwnerChip({ owner, className }: { owner: StepOwner; className?: string }) {
  return (
    <span className={cn("inline-flex w-fit items-center rounded-full border px-2.5 py-0.5 text-xs font-medium leading-5", ownerTone[owner], className)}>
      {stepOwnerLabel[owner]}
    </span>
  );
}

/** Marks anything in the prototype that the product does not do yet, or that runs on sample data. */
export function PrototypeTag({ children = "Prototype · sample data", className }: { children?: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex w-fit items-center gap-1 whitespace-nowrap rounded-full border border-dashed border-border-strong bg-background px-2 py-0.5 text-[11px] font-medium leading-5 text-muted-foreground", className)}>
      <FlaskConical className="h-3 w-3" aria-hidden="true" />{children}
    </span>
  );
}

export function SectionHeading({ id, title, description, action }: { id?: string; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <div className="min-w-0">
        <h2 id={id} className="font-heading text-lg font-semibold tracking-tight text-foreground sm:text-xl">{title}</h2>
        {description && <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}

/** The quieter card used for supporting information below the immediate actions. */
export function QuietCard({ className, children, ...props }: React.ComponentProps<"section">) {
  return (
    <section {...props} className={cn("flex min-w-0 flex-col rounded-2xl border border-border bg-card p-5 text-card-foreground sm:p-6", className)}>
      {children}
    </section>
  );
}
