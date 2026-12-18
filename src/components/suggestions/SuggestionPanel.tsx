"use client";

import { ServicePhoto } from "@/components/request/ServicePhoto";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** A suggestion as shown (TRACE-173/175): always with a real local price, never pre-selected. */
export type SuggestionItem = { id: string; base: string; name: string; baseName: string; reason: string; cadence: string; price: string };

/**
 * "Worth considering": up to two services that go with the homeowner's own, each with one
 * action to take it and one to decline it for good. After either, focus moves to the result.
 */
export function SuggestionPanel({ headingId, heading, intro, items, notice, relation = "Goes with", onAdd, hrefFor, onDecline, className }: {
  headingId: string;
  heading: string;
  intro: string;
  items: SuggestionItem[];
  notice: string | null;
  /** "Goes with" in a request; "Goes with your" beside existing requests. */
  relation?: string;
  /** Adds the service to the request in place. */
  onAdd?: (item: SuggestionItem) => void;
  /** Where a new request for the service starts, when it cannot be added in place. */
  hrefFor?: (item: SuggestionItem) => string;
  onDecline: (item: SuggestionItem) => void;
  className?: string;
}) {
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const acted = useRef(false);
  useEffect(() => {
    if (acted.current && notice) noticeRef.current?.focus();
  }, [notice]);
  if (items.length === 0 && !notice) return null;
  return (
    <section aria-labelledby={headingId} className={cn("rounded-2xl border border-border-strong bg-card p-4 sm:p-5", className)}>
      <h3 id={headingId} className="font-semibold">{heading}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{intro}</p>
      <p ref={noticeRef} role="status" tabIndex={-1} className={cn("text-sm font-medium", notice && "mt-3")}>{notice}</p>
      {items.length > 0 && (
        <ul className="mt-4 space-y-3">
          {items.map((item) => (
            <li key={item.id} id={`suggestion-${item.id}`} className="flex items-start gap-3 rounded-xl border border-border bg-background p-4">
              <ServicePhoto serviceId={item.id} className="w-16" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <p className="font-medium">{item.name}</p>
                  <p className="text-sm font-semibold tabular-nums">{item.price}</p>
                </div>
                <p className="text-xs text-muted-foreground">{item.cadence} · {relation} {item.baseName}</p>
                <p className="mt-2 text-sm">{item.reason}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {hrefFor
                    ? <Link href={hrefFor(item)} className={buttonVariants({ variant: "outline", size: "sm" })}>Request {item.name}</Link>
                    : <Button type="button" variant="outline" size="sm" onClick={() => { acted.current = true; onAdd?.(item); }}>Add {item.name}</Button>}
                  <Button type="button" variant="ghost" size="sm" onClick={() => { acted.current = true; onDecline(item); }}>
                    No thanks<span className="sr-only">, don’t suggest {item.name}</span>
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
