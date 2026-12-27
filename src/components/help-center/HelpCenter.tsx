"use client";

import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BriefcaseBusiness,
  CalendarDays,
  DollarSign,
  House,
  LayoutGrid,
  MessageSquareText,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  HELP_TOPICS,
  POPULAR_SEARCHES,
  helpTopic,
  isHelpAnswerId,
  type HelpAnswer,
  type HelpTopicId,
} from "@/lib/helpCenter/content";
import { findAnswers, type HelpAudienceFilter } from "@/lib/helpCenter/search";
import { cn } from "@/lib/utils";

// TRACE-217 (provisional): the Help Center on /faq. Every answer is in the server-rendered HTML
// as a native disclosure; search, topics and the audience filter only choose which of them show.
// Nothing typed here leaves the page: no request, no analytics event, no URL parameter, no storage.

const TOPIC_ICONS: Record<HelpTopicId, { icon: LucideIcon; tone: string }> = {
  "getting-started": { icon: House, tone: "border-accent-border bg-accent-subtle text-commitment" },
  "services-availability": { icon: LayoutGrid, tone: "border-slate-border bg-slate-soft text-foreground" },
  "pricing-quotes": { icon: DollarSign, tone: "border-coral-border bg-coral-soft text-coral-dark" },
  "requests-appointments": { icon: CalendarDays, tone: "border-slate-border bg-slate-soft text-foreground" },
  "quality-support": { icon: ShieldCheck, tone: "border-accent-border bg-accent-subtle text-commitment" },
  "vendor-resources": { icon: BriefcaseBusiness, tone: "border-coral-border bg-coral-soft text-coral-dark" },
};

const AUDIENCES: readonly { id: HelpAudienceFilter; label: string; heading: string }[] = [
  { id: "all", label: "All questions", heading: "Frequently asked questions" },
  { id: "homeowner", label: "Homeowners", heading: "Questions for homeowners" },
  { id: "vendor", label: "Vendors", heading: "Questions for vendors" },
];

const TEXT_LINK =
  "inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-commitment underline-offset-4 hover:underline";
const SECTION_HEADING = "text-[1.75rem] font-semibold leading-tight tracking-[-0.03em] text-foreground";

function focusElement(ref: RefObject<HTMLElement | null>) {
  // After the view has re-rendered, so the heading already names the new scope.
  requestAnimationFrame(() => ref.current?.focus());
}

export function HelpCenter() {
  const [inputValue, setInputValue] = useState("");
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState<HelpTopicId | null>(null);
  const [audience, setAudience] = useState<HelpAudienceFilter>("all");
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(new Set());
  const resultsHeadingRef = useRef<HTMLHeadingElement>(null);
  const accountRef = useRef<HTMLElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // A same-site link such as /faq#how-does-pricing-work opens that answer. The fragment holds
  // only one of the ten fixed answer ids; anything else is ignored.
  useEffect(() => {
    function openFromFragment() {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!isHelpAnswerId(id)) return;
      setInputValue("");
      setQuery("");
      setTopic(null);
      setAudience("all");
      setOpenIds((current) => new Set(current).add(id));
      requestAnimationFrame(() => {
        const row = document.getElementById(id);
        row?.scrollIntoView({ block: "start" });
        row?.querySelector("summary")?.focus({ preventScroll: true });
      });
    }
    openFromFragment();
    window.addEventListener("hashchange", openFromFragment);
    return () => window.removeEventListener("hashchange", openFromFragment);
  }, []);

  const answers = findAnswers({ query, topic, audience });
  const filtered = query !== "" || topic !== null || audience !== "all";
  const heading = query
    ? "Search results"
    : topic
      ? helpTopic(topic).title
      : AUDIENCES.find((entry) => entry.id === audience)!.heading;
  const count = `${answers.length} ${answers.length === 1 ? "answer" : "answers"}${query ? ` for “${query}”` : ""}`;

  // A new search starts from every answer: the earlier topic and audience are dropped.
  function runSearch(value: string) {
    const next = value.trim();
    setInputValue(value);
    setQuery(next);
    setTopic(null);
    setAudience("all");
    const top = next ? findAnswers({ query: next })[0] : undefined;
    setOpenIds(top ? new Set([top.id]) : new Set());
    focusElement(resultsHeadingRef);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    runSearch(inputValue);
  }

  // A topic likewise replaces the earlier search and audience.
  function chooseTopic(id: HelpTopicId) {
    setInputValue("");
    setQuery("");
    setAudience("all");
    setTopic(id);
    setOpenIds(new Set());
    focusElement(resultsHeadingRef);
  }

  function reset() {
    setInputValue("");
    setQuery("");
    setTopic(null);
    setAudience("all");
    setOpenIds(new Set());
    focusElement(resultsHeadingRef);
  }

  function clearSearchField() {
    setInputValue("");
    searchInputRef.current?.focus();
  }

  function setAnswerOpen(id: string, open: boolean) {
    setOpenIds((current) => {
      if (current.has(id) === open) return current;
      const next = new Set(current);
      if (open) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  const accountBand = (
    <section
      ref={accountRef}
      id="account-support"
      tabIndex={-1}
      aria-labelledby="account-support-title"
      className="scroll-mt-24 rounded-[0.875rem] border border-border bg-card p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3.5">
          <span className="flex size-[2.625rem] shrink-0 items-center justify-center rounded-[0.625rem] bg-cta-section text-white">
            <UserRound className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 id="account-support-title" className="text-[1.375rem] font-semibold leading-tight tracking-[-0.03em] text-foreground">
              Already have an account?
            </h2>
            <p className="mt-1 text-sm leading-6 text-slate">
              Sign in to access existing service or vendor support if eligible.{" "}
              <Link href="/contact" className="font-semibold text-commitment underline underline-offset-4">
                Can’t sign in? Contact us
              </Link>
            </p>
          </div>
        </div>
        {/* The existing portal guards decide access: a signed-out visitor is sent to sign in and
            returned, and an account without the role is sent to its own portal. Not prefetched,
            so opening this page never asks a guarded route for anything. */}
        <div className="grid grid-cols-1 gap-2.5 min-[22.5rem]:grid-cols-2 lg:flex lg:shrink-0">
          <Link href="/support" prefetch={false} className={cn(buttonVariants({ variant: "outline" }), "border-input bg-card px-2 text-[0.8125rem] font-semibold text-commitment sm:px-4 sm:text-sm")}>
            Homeowner support <ArrowRight aria-hidden="true" />
          </Link>
          <Link href="/vendor/support" prefetch={false} className={cn(buttonVariants({ variant: "outline" }), "border-input bg-card px-2 text-[0.8125rem] font-semibold text-commitment sm:px-4 sm:text-sm")}>
            Vendor support <ArrowRight aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );

  return (
    <>
      <section aria-labelledby="help-center-title" className="grid gap-10 pb-12 pt-10 lg:grid-cols-[minmax(0,1fr)_19.625rem] lg:gap-14 lg:pb-16 lg:pt-14">
        <div className="min-w-0">
          <p className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-commitment">
            <span aria-hidden="true" className="h-0.5 w-6 bg-coral" />
            Mercurius Help Center
          </p>
          <h1 id="help-center-title" className="mt-3 text-[2.375rem] font-semibold leading-[1.05] tracking-[-0.045em] text-foreground sm:text-5xl lg:text-[3.875rem]">
            How can we <span className="text-coral-dark">help?</span>
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-7 text-slate lg:max-w-none">
            Find answers about home services, pricing, appointments and joining our local network.
          </p>

          <form
            role="search"
            // Existing opt-outs: the form is blocked from session replay, and the choices below
            // are left out of click analytics, so no search, topic or audience choice is recorded.
            data-private
            data-analytics-private
            aria-label="Help Center"
            onSubmit={handleSubmit}
            className="mt-6 flex items-center gap-2 rounded-xl border border-input bg-card p-2 pl-4 focus-within:border-commitment focus-within:ring-3 focus-within:ring-focus-ring/25"
          >
            <Search className="size-5 shrink-0 text-commitment" aria-hidden="true" />
            <label htmlFor="help-search" className="sr-only">Search questions or topics</label>
            <input
              ref={searchInputRef}
              id="help-search"
              type="search"
              value={inputValue}
              onChange={(event) => setInputValue(event.target.value)}
              placeholder="Search questions or topics"
              autoComplete="off"
              enterKeyHint="search"
              className="h-12 min-w-0 flex-1 bg-transparent px-2 text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:outline-none [&::-webkit-search-cancel-button]:appearance-none"
            />
            {inputValue && (
              <button
                type="button"
                onClick={clearSearchField}
                aria-label="Clear search"
                className="flex size-11 shrink-0 items-center justify-center rounded-lg text-slate hover:bg-surface-hover hover:text-foreground"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            )}
            <button type="submit" className={cn(buttonVariants({ variant: "commitment", size: "lg" }), "shrink-0 px-5 font-semibold sm:px-7")}>
              Search
            </button>
          </form>

          <div data-analytics-private className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span id="popular-searches" className="mr-1 text-[0.8125rem] text-slate">Popular:</span>
            <ul aria-labelledby="popular-searches" className="flex flex-wrap gap-x-1.5 gap-y-1 sm:gap-x-2">
              {POPULAR_SEARCHES.map((entry) => (
                <li key={entry.label}>
                  <button
                    type="button"
                    onClick={() => runSearch(entry.query)}
                    className="min-h-11 rounded-full px-1.5 text-[0.8125rem] text-slate underline decoration-border-strong underline-offset-4 hover:text-foreground sm:border sm:border-border sm:px-3 sm:no-underline sm:hover:border-border-strong"
                  >
                    {entry.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-3 flex flex-wrap gap-x-8 lg:hidden">
            <Link href="/contact" className={TEXT_LINK}>
              Contact our team <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <button
              type="button"
              className={TEXT_LINK}
              onClick={() => {
                accountRef.current?.scrollIntoView({ block: "start" });
                accountRef.current?.focus({ preventScroll: true });
              }}
            >
              Account support <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <aside aria-labelledby="personal-assistance-title" className="hidden self-start rounded-[0.875rem] border border-border bg-card p-[1.375rem] shadow-sm lg:mt-9 lg:block">
          <span className="flex size-[2.625rem] items-center justify-center rounded-[0.625rem] bg-cta-section text-white">
            <MessageSquareText className="size-5" aria-hidden="true" />
          </span>
          <h2 id="personal-assistance-title" className="mt-4 text-[1.3125rem] font-semibold leading-tight tracking-[-0.03em] text-foreground">
            Need personal assistance?
          </h2>
          <p className="mt-2.5 text-sm leading-[1.6] text-slate">
            Contact Mercurius directly, without needing an account.
          </p>
          <Link href="/contact" className={cn(TEXT_LINK, "mt-1.5")}>
            Contact our team <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </aside>
      </section>

      {!filtered && (
        <section aria-labelledby="browse-topics-title" className="pb-11">
          <h2 id="browse-topics-title" className={SECTION_HEADING}>Browse by topic</h2>
          <p className="mt-1.5 text-[0.9375rem] text-slate">Choose a subject to find relevant answers.</p>
          <ul data-analytics-private className="mt-5 grid grid-cols-1 gap-2 min-[22.5rem]:grid-cols-2 sm:gap-3 lg:grid-cols-3">
            {HELP_TOPICS.map((entry) => {
              const { icon: Icon, tone } = TOPIC_ICONS[entry.id];
              return (
                <li key={entry.id} className="min-w-0">
                  <button
                    type="button"
                    onClick={() => chooseTopic(entry.id)}
                    className="group flex h-full min-h-[4.5rem] w-full items-center gap-2.5 rounded-xl border border-border bg-card p-2.5 text-left transition-colors hover:border-border-strong sm:gap-3.5 sm:p-4 lg:min-h-[6.25rem]"
                  >
                    <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg border sm:size-[2.625rem]", tone)}>
                      <Icon className="size-4 sm:size-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[0.8125rem] font-semibold leading-snug text-foreground sm:text-[0.9375rem]">{entry.title}</span>
                      <span className="mt-1 hidden text-[0.8125rem] leading-snug text-slate sm:block">{entry.description}</span>
                    </span>
                    <ArrowRight className="size-3.5 shrink-0 text-commitment transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {!filtered && <div className="pb-11">{accountBand}</div>}

      <section aria-labelledby="help-results-title" className="grid gap-10 pb-10 lg:grid-cols-[minmax(0,1fr)_16.5rem] lg:gap-11">
        <div className="min-w-0">
          <h2 id="help-results-title" ref={resultsHeadingRef} tabIndex={-1} className={cn(SECTION_HEADING, "scroll-mt-24 outline-none")}>
            {heading}
          </h2>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div role="group" aria-label="Filter by audience" data-analytics-private className="flex flex-wrap gap-1.5">
              {AUDIENCES.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  aria-pressed={audience === entry.id}
                  onClick={() => setAudience(entry.id)}
                  className={cn(
                    "min-h-11 rounded-full border px-3.5 text-[0.8125rem] font-medium transition-colors",
                    audience === entry.id
                      ? "border-cta-section bg-cta-section text-white"
                      : "border-border bg-card text-foreground hover:border-border-strong",
                  )}
                >
                  {entry.label}
                </button>
              ))}
            </div>
            <p role="status" className="min-w-0 text-sm text-slate [overflow-wrap:anywhere]">{count}</p>
          </div>

          {filtered && answers.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button type="button" onClick={reset} className={TEXT_LINK}>Reset and browse all</button>
            </div>
          )}

          {answers.length > 0 ? (
            <div className="mt-3 border-t border-border">
              {answers.map((answer) => (
                <AnswerRow
                  key={answer.id}
                  answer={answer}
                  open={openIds.has(answer.id)}
                  onOpenChange={(open) => setAnswerOpen(answer.id, open)}
                />
              ))}
            </div>
          ) : (
            <div className="mt-5 rounded-xl border border-border bg-card p-6">
              <h3 className="text-xl font-semibold tracking-[-0.02em] text-foreground">No matching answers</h3>
              <p className="mt-2 text-[0.9375rem] leading-6 text-slate">
                Try a different keyword, reset your filters, or ask our team directly.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
                <button type="button" onClick={reset} className={cn(buttonVariants({ variant: "outline" }), "border-input bg-card px-4 font-semibold text-commitment")}>
                  Browse all questions
                </button>
                <Link href="/contact" className={TEXT_LINK}>
                  Contact Mercurius <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          )}
        </div>

        <aside aria-label="More ways to get started" className="hidden self-start rounded-xl border border-border bg-card p-5 lg:block">
          <h3 className="text-base font-semibold text-foreground">Looking to join our network?</h3>
          <p className="mt-2 text-sm leading-[1.6] text-slate">Explore vendor information or submit an application.</p>
          <Link href="/vendors/apply" className={cn(TEXT_LINK, "mt-1")}>
            Vendor application <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <hr className="my-3.5 border-border" />
          <h3 className="text-base font-semibold text-foreground">Planning home services?</h3>
          <p className="mt-2 text-sm leading-[1.6] text-slate">Explore the Plan Builder to express your home care needs.</p>
          <Link href="/plan-builder" className={cn(TEXT_LINK, "mt-1")}>
            Plan Builder <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </aside>
      </section>

      {filtered && <div className="pb-6">{accountBand}</div>}

      <section aria-labelledby="still-need-help-title" className="flex flex-col gap-5 border-t border-border py-9 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="still-need-help-title" className="text-[1.625rem] font-semibold leading-tight tracking-[-0.03em] text-foreground">Still need help?</h2>
          <p className="mt-2 text-[0.9375rem] text-slate">Reach us Monday–Friday, 9 a.m.–5 p.m. Eastern.</p>
        </div>
        <Link href="/contact" className={cn(buttonVariants({ variant: "commitment", size: "lg" }), "px-5 font-semibold")}>
          Contact Mercurius <ArrowRight aria-hidden="true" />
        </Link>
      </section>
    </>
  );
}

function AnswerRow({
  answer,
  open,
  onOpenChange,
}: {
  answer: HelpAnswer;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <details
      id={answer.id}
      open={open}
      onToggle={(event) => onOpenChange(event.currentTarget.open)}
      className="group scroll-mt-24 border-b border-border"
    >
      <summary className="flex min-h-[4.375rem] cursor-pointer list-none items-center justify-between gap-4 px-1 py-4 text-[1.0625rem] font-semibold leading-snug text-foreground group-open:text-commitment [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">{answer.question}</span>
        <Plus className="size-5 shrink-0 text-commitment group-open:hidden" aria-hidden="true" />
        <Minus className="hidden size-5 shrink-0 text-commitment group-open:block" aria-hidden="true" />
      </summary>
      <div className="px-1 pb-7">
        <p className="inline-block rounded-md bg-accent-subtle px-2.5 py-1 text-xs font-semibold text-commitment">
          {helpTopic(answer.topic).title}
        </p>
        <p className="mt-3 max-w-[52rem] text-base leading-[1.72] text-slate">{answer.answer}</p>
        {answer.href && answer.linkLabel && (
          <Link href={answer.href} className={cn(TEXT_LINK, "mt-2")}>
            {answer.linkLabel} <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        )}
      </div>
    </details>
  );
}
