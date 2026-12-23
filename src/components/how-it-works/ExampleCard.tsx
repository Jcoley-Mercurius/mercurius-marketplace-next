import type { ReactNode } from "react";

// TRACE-200: a static illustration of a Mercurius screen. It is always labelled "Example", names no
// provider or customer, and holds no control, so it cannot be taken for a real record or be operated.
export function ExampleCard({ title, state, children, note }: { title: string; state?: ReactNode; children: ReactNode; note?: string }) {
  return (
    <figure aria-label={`Example: ${title}`} className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <figcaption className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border bg-muted px-5 py-3">
        <span className="text-sm text-muted-foreground">Example <span className="font-semibold text-foreground">{title}</span></span>
        {state}
      </figcaption>
      <div className="px-5 py-4">{children}</div>
      {note && <p className="border-t border-border px-5 py-3 text-sm text-muted-foreground">{note}</p>}
    </figure>
  );
}

export function ExampleRows({ rows }: { rows: readonly (readonly [string, ReactNode])[] }) {
  return (
    <dl className="divide-y divide-border text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-4 py-2.5 first:pt-0 last:pb-0 sm:grid-cols-[7.5rem_minmax(0,1fr)]">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="font-medium text-foreground">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
