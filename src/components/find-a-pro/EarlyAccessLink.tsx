"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { EARLY_ACCESS_PATH, earlyAccessHref } from "@/lib/earlyAccessExperience";
import { requestedFilter } from "@/lib/findAPro/directory";

// TRACE-211: the page's early-access links carry the service named in the address, so the form
// opens with it chosen. The id is only shape-checked here; the form drops any id that is not in
// the live catalog. Until the address is read, the link is the plain early-access link.
function LinkForAddress({ className, children }: { className?: string; children: React.ReactNode }) {
  const serviceId = requestedFilter(useSearchParams()).serviceId;
  return <Link href={earlyAccessHref([serviceId])} className={className}>{children}</Link>;
}

export function EarlyAccessLink(props: { className?: string; children: React.ReactNode }) {
  return (
    <Suspense fallback={<Link href={EARLY_ACCESS_PATH} className={props.className}>{props.children}</Link>}>
      <LinkForAddress {...props} />
    </Suspense>
  );
}
