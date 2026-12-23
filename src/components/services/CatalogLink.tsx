"use client";

import type { ComponentProps } from "react";
import { openCatalogHref } from "@/lib/servicesPage/rowAnchor";

/**
 * A link into "All home services": the directory (`#all-services`), a category (`#category-<id>`)
 * or a service's row (`#service-<id>`). It is an ordinary in-page anchor, so it works before scripts
 * load and opens normally in a new tab; a plain click or Enter hands the jump to the catalog, which
 * opens the right category, scrolls clear of the sticky header and moves focus (TRACE-161, TRACE-198).
 */
export function CatalogLink({ href, onClick, ...props }: Omit<ComponentProps<"a">, "href"> & { href: `#${string}` }) {
  return (
    <a
      {...props}
      href={href}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        openCatalogHref(href);
      }}
    />
  );
}
