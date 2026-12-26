"use client";

import { useState, type ReactNode } from "react";
import { EarlyAccessForm } from "@/components/early-access/EarlyAccessForm";
import { cn } from "@/lib/utils";

// TRACE-208: the A+ page frame. One DOM order at every width: introduction, registration (or
// its result), photograph, then "What happens next". From 1024 px the introduction and the
// photograph share the left column and the registration panel spans the right, so the visual
// order, the DOM order and the focus order agree and no photograph precedes a contact field.
//
// The frame is a client component only to know when a save has been confirmed: the result
// carries its own next steps, so the entry's lower "What happens next" is then removed, and
// on small screens the introduction shortens so the result sits near the top.
export function EarlyAccessExperience({ preselected, eyebrow, heading, promise, photo, nextSteps }: {
  preselected: string[];
  eyebrow: ReactNode;
  heading: ReactNode;
  promise: ReactNode;
  photo: ReactNode;
  nextSteps: ReactNode;
}) {
  const [saved, setSaved] = useState(false);
  return (
    <div className="container-wide py-8 sm:py-12 lg:py-16">
      <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,35rem)] lg:grid-rows-[auto_1fr] lg:gap-y-10 xl:gap-x-16">
        <section aria-labelledby="early-access-heading" className="min-w-0 lg:col-start-1 lg:row-start-1 lg:pt-2">
          {eyebrow}
          {heading}
          <div className={cn(saved && "hidden lg:block")}>{promise}</div>
        </section>
        <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <EarlyAccessForm preselected={preselected} onSaved={() => setSaved(true)} />
        </div>
        <div className="min-w-0 lg:col-start-1 lg:row-start-2">{photo}</div>
      </div>
      {!saved && nextSteps}
    </div>
  );
}
