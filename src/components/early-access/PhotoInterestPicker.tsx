/* eslint-disable @next/next/no-img-element -- Reviewed, pre-generated WebP crops with their own srcset (scripts/build-services-page-imagery.mjs), as on /services. */
"use client";

import { useState } from "react";
import { ChevronDown, Hammer, Leaf, Loader2, RefreshCw, Search, Sparkles, Waves, X, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { InterestCatalog } from "@/components/early-access/ServiceInterestPicker";
import { SHORTCUT_SERVICE_IDS, shortcutPhoto, type ShortcutServiceId } from "@/lib/earlyAccessPage/imagery";
import { chooseService, chooseStillExploring, filterInterestGroups, groupInterestServices, type InterestChoice, type InterestGroup, type InterestService } from "@/lib/interestSelection";
import { cn } from "@/lib/utils";

/** Shown in the photo's place when its file does not load. */
const SHORTCUT_ICONS: Record<ShortcutServiceId, LucideIcon> = {
  "lawn-mowing": Leaf,
  "pool-service": Waves,
  "house-cleaning": Sparkles,
  handyman: Hammer,
};

const checkboxClass = "size-5 shrink-0 accent-commitment";

// TRACE-208: the public, photo-led presentation of the early-access interest choice. Same
// contract as ServiceInterestPicker (TRACE-103), which the account card keeps: the catalog is
// the live read from useInterestCatalog, the selection is the one list the form owns, and the
// rules are the shared ones in src/lib/interestSelection.ts. The four shortcuts, the full list
// and the selected summary are three views of that one list; none holds its own state.
export function PhotoInterestPicker({ id, catalog, selected, stillExploring, disabled, error, browseOpen, onChange }: {
  id: string;
  catalog: InterestCatalog;
  selected: string[];
  stillExploring: boolean;
  disabled?: boolean;
  error?: string;
  /** Start with the full list open: an inbound selection includes a service with no shortcut. */
  browseOpen?: boolean;
  onChange: (next: InterestChoice) => void;
}) {
  const describedBy = [`${id}-help`, error && `${id}-error`].filter(Boolean).join(" ");
  const [browseChoice, setBrowseChoice] = useState<boolean | null>(null);
  const [search, setSearch] = useState("");
  // Categories holding a selection start open; after any interaction the person's choice stands.
  const [openIds, setOpenIds] = useState<Set<string> | null>(null);
  const [failedPhotos, setFailedPhotos] = useState<ReadonlySet<string>>(new Set());

  const ready = catalog.status === "ready";
  const services: InterestService[] = ready ? catalog.services : [];
  const groups: InterestGroup[] = ready ? groupInterestServices(catalog.categories, catalog.services) : [];
  const byId = new Map(services.map((service) => [service.id, service]));
  const shortcuts = SHORTCUT_SERVICE_IDS.flatMap((shortcutId) => {
    const service = byId.get(shortcutId);
    return service ? [{ id: shortcutId, service }] : [];
  });
  const chosen = selected.flatMap((serviceId) => byId.get(serviceId) ?? []);
  // The full list starts open when it is the only way to choose (no shortcut to show) or when
  // it holds an inbound selection that no shortcut can show. After that the person decides.
  const browsing = browseChoice ?? (ready && services.length > 0 && (shortcuts.length === 0 || Boolean(browseOpen)));
  const searching = search.trim().length > 0;
  const visibleGroups = filterInterestGroups(groups, search);
  const open = openIds ?? new Set(groups.filter((group) => group.services.some((service) => selected.includes(service.id))).map((group) => group.category.id));

  // Once the full list is on screen, a choice must not open or close a category under the
  // person; before that, the list opens on the categories that hold their selections.
  const holdOpen = () => { if (!openIds && browsing) setOpenIds(open); };
  const toggle = (serviceId: string, checked: boolean) => {
    holdOpen();
    onChange(chooseService(selected, serviceId, checked));
  };
  const remove = (serviceId: string) => {
    toggle(serviceId, false);
    // The removed button is gone; keep keyboard focus inside the picker.
    window.requestAnimationFrame(() => (document.getElementById(`${id}-browse`) ?? document.getElementById(id))?.focus());
  };

  return (
    <fieldset id={id} tabIndex={-1} aria-describedby={describedBy} aria-invalid={error ? true : undefined} className="min-w-0 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-focus-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background">
      <legend className="text-sm font-medium">Services you’re interested in (required)</legend>
      <div className="mt-2 space-y-3">
        <p id={`${id}-help`} className="text-sm text-muted-foreground">Choose any that apply, or tell us you’re still exploring.</p>

        {catalog.status === "loading" && (
          <p role="status" className="flex min-h-11 items-center gap-2 text-sm text-muted-foreground"><Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />Loading services…</p>
        )}
        {catalog.status === "error" && (
          <div role="alert" className="space-y-2 rounded-lg border border-status-warning bg-status-warning-bg p-3 text-sm text-status-warning">
            <p>Services couldn’t be loaded. You can choose “I’m still exploring,” or try again.</p>
            <Button type="button" variant="outline" size="sm" onClick={catalog.retry}><RefreshCw aria-hidden="true" />Try again</Button>
          </div>
        )}
        {ready && services.length === 0 && (
          <p role="status" className="rounded-lg border border-border p-3 text-sm text-muted-foreground">No services are listed right now. You can still join by choosing “I’m still exploring.”</p>
        )}

        {shortcuts.length > 0 && (
          <div>
            <ul data-interest-shortcuts className="grid grid-cols-1 gap-2.5 min-[480px]:grid-cols-2 min-[480px]:gap-3">
              {shortcuts.map(({ id: shortcutId, service }) => {
                const photo = shortcutPhoto(shortcutId);
                const Icon = SHORTCUT_ICONS[shortcutId];
                return (
                  <li key={shortcutId}>
                    <label className="flex min-h-16 cursor-pointer items-stretch overflow-hidden rounded-xl border border-border-strong bg-card transition-colors hover:border-commitment has-[:checked]:border-commitment has-[:checked]:bg-accent-soft has-[:checked]:shadow-[inset_0_0_0_1px_var(--color-commitment)] has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-focus-ring has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60 motion-reduce:transition-none min-[480px]:flex-col">
                      <span data-shortcut-photo className="relative block w-24 shrink-0 bg-secondary min-[480px]:aspect-[2/1] min-[480px]:w-full">
                        {failedPhotos.has(shortcutId) ? (
                          <span className="absolute inset-0 flex items-center justify-center text-muted-foreground"><Icon aria-hidden="true" className="size-7" /></span>
                        ) : (
                          <img
                            src={photo.src}
                            srcSet={photo.srcSet}
                            sizes="(min-width: 480px) 260px, 96px"
                            width={photo.width}
                            height={photo.height}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            onError={() => setFailedPhotos((current) => new Set(current).add(shortcutId))}
                            className="absolute inset-0 h-full w-full object-cover"
                          />
                        )}
                      </span>
                      <span className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-sm font-semibold text-foreground">
                        <input type="checkbox" className={checkboxClass} checked={selected.includes(service.id)} disabled={disabled}
                          onChange={(event) => toggle(service.id, event.target.checked)} />
                        <span className="min-w-0 break-words">{service.name}</span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">Representative photos</p>
          </div>
        )}

        {ready && services.length > 0 && (
          <>
            <button
              type="button"
              id={`${id}-browse`}
              aria-expanded={browsing}
              aria-controls={`${id}-all`}
              onClick={() => setBrowseChoice(!browsing)}
              className="flex min-h-11 w-full items-center gap-3 rounded-lg border border-border-strong bg-card px-3 py-2 text-left text-sm font-medium text-foreground outline-none transition-colors hover:bg-surface-hover focus-visible:border-accent-border focus-visible:ring-3 focus-visible:ring-focus-ring motion-reduce:transition-none"
            >
              <Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              <span className="flex-1">Browse all services</span>
              <ChevronDown aria-hidden="true" className={cn("size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none", browsing && "rotate-180")} />
            </button>

            {browsing && (
              <div id={`${id}-all`} role="group" aria-label="All services" className="space-y-3 rounded-xl border border-border p-3">
                <div className="space-y-1.5">
                  <label htmlFor={`${id}-search`} className="block text-sm font-medium">Search services</label>
                  <div className="flex gap-2">
                    <Input
                      id={`${id}-search`}
                      type="search"
                      autoComplete="off"
                      enterKeyHint="search"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      // Enter in a form field would submit the early-access form.
                      onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }}
                      className="h-11"
                    />
                    {searching && <Button type="button" variant="outline" className="h-11 shrink-0" onClick={() => { setSearch(""); document.getElementById(`${id}-search`)?.focus(); }}>Clear search</Button>}
                  </div>
                </div>
                <p role="status" className={visibleGroups.length === 0 ? "text-sm text-muted-foreground" : "sr-only"}>
                  {!searching ? "" : visibleGroups.length === 0
                    ? "No services match your search. Your selections are unchanged."
                    : `${visibleGroups.reduce((count, group) => count + group.services.length, 0)} matching services shown.`}
                </p>
                {visibleGroups.map(({ category, services: groupServices }) => {
                  const count = groupServices.filter((service) => selected.includes(service.id)).length;
                  const list = (
                    <ul className={searching ? "px-3 py-1" : "border-t border-border px-3 py-1"}>
                      {groupServices.map((service) => (
                        <li key={service.id}>
                          <label className="flex min-h-11 cursor-pointer items-center gap-3 py-1 text-sm">
                            <input type="checkbox" className={checkboxClass} checked={selected.includes(service.id)} disabled={disabled}
                              onChange={(event) => toggle(service.id, event.target.checked)} />
                            <span className="min-w-0 break-words">{service.name}</span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  );
                  const heading = (
                    <>
                      <span>{category.name}</span>
                      {count > 0 && <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs text-commitment">{count} selected</span>}
                    </>
                  );
                  // While searching, every matching category is shown expanded and cannot be collapsed.
                  if (searching) {
                    return (
                      <div key={category.id || "other"} data-interest-category className="rounded-lg border border-border">
                        <p className="flex min-h-11 items-center justify-between gap-3 border-b border-border px-3 py-2 text-sm font-medium">{heading}</p>
                        {list}
                      </div>
                    );
                  }
                  return (
                    <details key={category.id || "other"} data-interest-category open={open.has(category.id)} className="rounded-lg border border-border"
                      onToggle={(event) => {
                        const isOpen = event.currentTarget.open;
                        if (isOpen === open.has(category.id)) return;
                        const next = new Set(open);
                        if (isOpen) next.add(category.id); else next.delete(category.id);
                        setOpenIds(next);
                      }}>
                      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-focus-ring">{heading}</summary>
                      {list}
                    </details>
                  );
                })}
              </div>
            )}
          </>
        )}

        <div className="flex flex-col gap-x-5 gap-y-1 min-[480px]:flex-row min-[480px]:items-center">
          {ready && services.length > 0 && (
            <p id={`${id}-count`} role="status" className="flex min-h-11 items-center text-sm font-medium text-foreground">
              {selected.length === 0 ? "No services selected" : `${selected.length} ${selected.length === 1 ? "service" : "services"} selected`}
            </p>
          )}
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium has-[:disabled]:cursor-not-allowed">
            <input type="checkbox" className={checkboxClass} checked={stillExploring} disabled={disabled}
              onChange={(event) => { holdOpen(); onChange(chooseStillExploring(selected, event.target.checked)); }} />
            I’m still exploring
          </label>
        </div>

        {chosen.length > 0 && (
          <ul aria-label="Selected services" className="flex flex-wrap gap-2">
            {chosen.map((service) => (
              <li key={service.id} className="min-w-0">
                <button type="button" disabled={disabled} onClick={() => remove(service.id)}
                  className="flex min-h-11 max-w-full items-center gap-2 rounded-full border border-accent-border bg-accent-soft py-1.5 pl-4 pr-3 text-left text-sm font-medium text-commitment outline-none transition-colors hover:border-commitment focus-visible:ring-3 focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none">
                  <span className="sr-only">Remove </span>
                  <span className="min-w-0 break-words">{service.name}</span>
                  <X aria-hidden="true" className="size-4 shrink-0" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {error && <p id={`${id}-error`} role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
    </fieldset>
  );
}
