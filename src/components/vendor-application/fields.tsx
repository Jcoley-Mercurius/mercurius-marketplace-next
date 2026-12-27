"use client";

import { forwardRef, type ComponentProps, type ReactNode } from "react";
import { ChevronDown, CircleCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import type { StepErrors } from "@/lib/vendorApplication/form";

// TRACE-216: form parts local to /vendors/apply. Controls keep the shared `mds-control` base
// (44 px minimum, token border and placeholder colours) at this route's 50 px height.

const control = "mds-control h-[50px] rounded-lg px-3.5 text-base outline-none placeholder:text-muted-foreground aria-invalid:border-2 aria-invalid:border-destructive";

/** Moves keyboard focus to a field or group named in an error message. */
export function focusField(id: string) {
  const target = document.getElementById(id);
  if (!target) return;
  target.focus();
  target.scrollIntoView({ block: "center" });
}

type FieldProps = {
  id: string;
  label: string;
  required?: boolean;
  optional?: boolean;
  help?: string;
  error?: string;
  className?: string;
  children: (attributes: { id: string; "aria-invalid": true | undefined; "aria-describedby": string | undefined; "aria-required": true | undefined }) => ReactNode;
};

export function Field({ id, label, required, optional, help, error, className, children }: FieldProps) {
  const describedBy = [help ? `${id}-help` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className="mb-2 block text-[0.9375rem] font-semibold text-foreground">
        {label}{optional && " (optional)"}{required && <span aria-hidden="true"> *</span>}
      </label>
      {children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy, "aria-required": required ? true : undefined })}
      {help && <p id={`${id}-help`} className="mt-2 text-[0.8125rem] leading-snug text-muted-foreground">{help}</p>}
      {error && <p id={`${id}-error`} className="mt-2 text-[0.8125rem] font-semibold leading-snug text-destructive">{error}</p>}
    </div>
  );
}

export function TextInput({ className, ...props }: ComponentProps<"input">) {
  return <input {...props} className={cn(control, className)} />;
}

export function TextArea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea {...props} className={cn(control, "h-auto min-h-[104px] resize-y py-3 leading-relaxed", className)} />;
}

export function SelectInput({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <span className="relative block">
      <select {...props} className={cn(control, "appearance-none pr-10", !props.value && "text-muted-foreground", className)}>{children}</select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
    </span>
  );
}

/** A real checkbox presented as a selectable card; the tick, border, weight and tint mark it. */
export function CheckCard({ label, checked, disabled, onChange, className }: { label: string; checked: boolean; disabled?: boolean; onChange: (checked: boolean) => void; className?: string }) {
  return (
    <label className={cn(
      "flex min-h-[52px] cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-3.5 text-sm leading-snug [overflow-wrap:anywhere]",
      "has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus-ring",
      checked ? "border-2 border-commitment bg-commitment/5 px-[11px] py-[13px] font-semibold text-commitment" : "border-border-strong bg-background text-foreground hover:border-commitment",
      disabled && "cursor-not-allowed opacity-60 hover:border-border-strong",
      className,
    )}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} className="mt-px size-5 shrink-0 accent-commitment outline-none" />
      <span>{label}</span>
    </label>
  );
}

const noticeTone = {
  neutral: "border-commitment bg-status-neutral-bg text-foreground",
  danger: "border-status-danger bg-status-danger-bg text-status-danger",
  warning: "border-status-warning bg-status-warning-bg text-status-warning",
} as const;

type NoticeProps = Omit<ComponentProps<"div">, "title"> & { tone?: keyof typeof noticeTone; title: string; headingLevel?: "h2" | "h3" | "p" };

export const Notice = forwardRef<HTMLDivElement, NoticeProps>(function Notice({ tone = "neutral", title, headingLevel: Heading = "p", className, children, ...props }, ref) {
  return (
    <div ref={ref} {...props} className={cn("scroll-mt-6 rounded-r-lg border-l-4 px-4 py-3.5 text-[0.9375rem] leading-relaxed outline-none focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-focus-ring", noticeTone[tone], className)}>
      <Heading className="font-semibold">{title}</Heading>
      <div className="mt-1 [&_a]:font-semibold [&_a]:underline [&_a]:underline-offset-4">{children}</div>
    </div>
  );
});

/** Focused when Continue is refused; each message moves focus to its field. */
export const ErrorSummary = forwardRef<HTMLDivElement, { errors: StepErrors }>(function ErrorSummary({ errors }, ref) {
  const entries = Object.entries(errors);
  if (entries.length === 0) return null;
  return (
    <Notice ref={ref} tone="danger" tabIndex={-1} role="group" aria-label="Items to review" headingLevel="h2"
      title={entries.length === 1 ? "Please review 1 item before continuing." : `Please review ${entries.length} items before continuing.`}>
      <ul className="-my-1.5">
        {entries.map(([id, message]) => (
          <li key={id}>
            <a href={`#${id}`} className="inline-flex min-h-11 items-center" onClick={(event) => { event.preventDefault(); focusField(id); }}>{message}</a>
          </li>
        ))}
      </ul>
    </Notice>
  );
});

export function CheckList({ items, className }: { items: readonly string[]; className?: string }) {
  return (
    <ul className={cn("space-y-3", className)}>
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2.5 text-[0.9375rem] leading-snug text-foreground">
          <CircleCheck aria-hidden="true" className="mt-px size-5 shrink-0 text-commitment" />{item}
        </li>
      ))}
    </ul>
  );
}

export function SectionHeading({ id, title, required, aside, help, error }: { id?: string; title: string; required?: boolean; aside?: ReactNode; help?: string; error?: string }) {
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={id} className="text-xl font-semibold tracking-tight text-foreground">{title}{required && <span aria-hidden="true"> *</span>}</h2>
        {aside}
      </div>
      {help && <p id={id ? `${id}-help` : undefined} className="mt-2 text-[0.8125rem] leading-snug text-muted-foreground">{help}</p>}
      {error && <p id={id ? `${id}-error` : undefined} className="mt-2 text-[0.8125rem] font-semibold leading-snug text-destructive">{error}</p>}
    </div>
  );
}
