"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ComponentProps, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertDialog } from "@base-ui/react/alert-dialog";
import { ArrowRight, Check, House, Mail, Minus, Phone, Plus, type LucideIcon } from "lucide-react";
import { IntakeTrapField, useIntakeGuard } from "@/components/marketing/IntakeGuard";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  CONTACT_FIELDS,
  CONTACT_LIMITS,
  CONTACT_TOPICS,
  EMPTY_CONTACT_DRAFT,
  contactDraftHasText,
  contactOutcome,
  contactSubmissionBody,
  contactTopic,
  subjectAfterTopic,
  validateContactDraft,
  type ContactDraft,
  type ContactField,
  type ContactOutcome,
  type SubjectSource,
} from "@/lib/helpCenter/contact";
import { normalizeRequestId } from "@/lib/requestContext";
import { cn } from "@/lib/utils";
import { SUPPORT_FONT, SUPPORT_FRAME, SupportSubnav } from "./SupportSubnav";

// TRACE-217 (provisional): the Contact page on /contact. The form posts the same JSON to the same
// POST /api/contact-submissions as before. The guide is advice only and is never sent. Nothing
// typed here is stored, logged or put in the URL; an unsent message lives in this component.

type Status = "idle" | "pending" | "error" | "success";
type Failure = Exclude<ContactOutcome, { kind: "accepted" }>;
type NavigateHandler = NonNullable<ComponentProps<typeof Link>["onNavigate"]>;

const TEXT_LINK =
  "inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-commitment underline-offset-4 hover:underline";
const FIELD_LABEL = "block text-sm font-semibold text-foreground";
const FIELD_CONTROL = "h-12 rounded-lg px-3.5 text-base md:text-base";

const subscribeToNothing = () => () => {};
/** The `?request=` value, only when it is a well-formed id. Read in the browser, never shown. */
function useRequestId() {
  return useSyncExternalStore(
    subscribeToNothing,
    () => normalizeRequestId(new URLSearchParams(window.location.search).get("request")),
    () => null,
  );
}

const DESKTOP = "(min-width: 64rem)";
function useIsDesktop() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(DESKTOP);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(DESKTOP).matches,
    () => false,
  );
}

// The element ids the form has always had (firstName … message); the error-reporting privacy
// test addresses the fields by them.
const fieldId = (field: ContactField) => field;
function focusById(id: string) {
  requestAnimationFrame(() => document.getElementById(id)?.focus());
}

function withoutError(errors: Partial<Record<ContactField, string>>, field: ContactField) {
  const next = { ...errors };
  delete next[field];
  return next;
}

export function ContactCenter() {
  const router = useRouter();
  const requestId = useRequestId();
  const isDesktop = useIsDesktop();
  const { trapRef, intakePayload } = useIntakeGuard();

  const [draft, setDraft] = useState<ContactDraft>(EMPTY_CONTACT_DRAFT);
  const [subjectSource, setSubjectSource] = useState<SubjectSource>("untouched");
  const [topicId, setTopicId] = useState<string | null>(null);
  // null: the visitor has not used the toggle, so the guide is open on desktop and closed below it.
  const [guideChoice, setGuideChoice] = useState<boolean | null>(null);
  const [errors, setErrors] = useState<Partial<Record<ContactField, string>>>({});
  const [status, setStatus] = useState<Status>("idle");
  const [failure, setFailure] = useState<Failure | null>(null);
  const [leaveTo, setLeaveTo] = useState<string | null>(null);

  const inFlight = useRef(false);
  const failureRef = useRef<HTMLDivElement>(null);
  const confirmationRef = useRef<HTMLDivElement>(null);
  const stayRef = useRef<HTMLButtonElement>(null);

  const topic = contactTopic(topicId);
  const pending = status === "pending";
  const guideOpen = guideChoice ?? isDesktop;
  // A subject the guide suggested is not something the visitor wrote, so it is not a draft.
  const unsent = status !== "success" && contactDraftHasText(subjectSource === "generated" ? { ...draft, subject: "" } : draft);

  // Reload, close and navigation the page does not own: the browser's own prompt.
  useEffect(() => {
    if (!unsent) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsent]);

  useEffect(() => {
    if (status === "error") failureRef.current?.focus();
    if (status === "success") confirmationRef.current?.focus();
  }, [status, failure]);

  // Links this page renders: ask before discarding an unsent message. Header links, footer
  // links and Back are not intercepted.
  const guard = (href: string): NavigateHandler => (event) => {
    if (!unsent) return;
    event.preventDefault();
    setLeaveTo(href);
  };

  function setField(field: ContactField, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
    if (field === "subject") setSubjectSource("manual");
    if (errors[field]) setErrors((current) => withoutError(current, field));
  }

  function chooseTopic(id: string | null) {
    if (pending) return;
    const next = subjectAfterTopic({ subject: draft.subject, source: subjectSource }, contactTopic(id));
    setTopicId(id);
    setSubjectSource(next.source);
    if (next.subject !== draft.subject) {
      setDraft((current) => ({ ...current, subject: next.subject }));
      if (next.subject && errors.subject) setErrors((current) => withoutError(current, "subject"));
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    const found = validateContactDraft(draft);
    setErrors(found);
    const firstInvalid = CONTACT_FIELDS.find((field) => found[field]);
    if (firstInvalid) {
      focusById(fieldId(firstInvalid));
      return;
    }

    inFlight.current = true;
    setFailure(null);
    setStatus("pending");
    let outcome: ContactOutcome = { kind: "unknown" };
    try {
      const response = await fetch("/api/contact-submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...contactSubmissionBody(draft, requestId), intake: intakePayload() }),
      });
      outcome = contactOutcome(response.status, await response.json().catch(() => null));
    } catch {
      // No answer reached the page. Whether the message was saved is not known, and it is not
      // sent again automatically.
    }
    inFlight.current = false;

    if (outcome.kind === "accepted") {
      setDraft(EMPTY_CONTACT_DRAFT);
      setSubjectSource("untouched");
      setTopicId(null);
      setStatus("success");
    } else {
      setFailure(outcome);
      setStatus("error");
    }
  }

  function startNewMessage() {
    setStatus("idle");
    focusById(fieldId("firstName"));
  }

  const describedBy = (field: ContactField, extra?: string) =>
    [extra, errors[field] && `${fieldId(field)}-error`].filter(Boolean).join(" ") || undefined;
  const control = (field: ContactField) => ({
    id: fieldId(field),
    name: field,
    value: draft[field],
    maxLength: CONTACT_LIMITS[field],
    "aria-invalid": errors[field] ? (true as const) : undefined,
    onChange: (event: { target: { value: string } }) => setField(field, event.target.value),
  });
  const fieldError = (field: ContactField) =>
    errors[field] && <p id={`${fieldId(field)}-error`} className="mt-1.5 text-[0.8125rem] text-destructive">{errors[field]}</p>;

  const channelsLink = (children: ReactNode) => (
    <button type="button" onClick={() => focusById("contact-channels")} className="font-semibold text-commitment underline underline-offset-4">
      {children}
    </button>
  );

  return (
    <>
      <SupportSubnav active="contact" onNavigate={guard("/faq")} />
      <main id="main-content" tabIndex={-1} className="flex-1">
        <div className={SUPPORT_FRAME}>
          <section aria-labelledby="contact-title" className="pb-8 pt-10 lg:pb-10 lg:pt-14">
            <p className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-commitment">
              <span aria-hidden="true" className="h-0.5 w-6 bg-coral" />
              Mercurius Help Center
            </p>
            <h1 id="contact-title" className="mt-3 text-[2.375rem] font-semibold leading-[1.05] tracking-[-0.045em] text-foreground sm:text-5xl lg:text-[3.875rem]">
              Contact <span className="text-coral-dark">Mercurius.</span>
            </h1>
            <p className="mt-4 text-lg leading-7 text-slate">Tell us what you need. We’ll help you find the next practical step.</p>
            <ul className="mt-4 flex flex-wrap gap-x-8 gap-y-0">
              <li>
                <button type="button" onClick={() => focusById(status === "success" ? "contact-confirmation" : fieldId("firstName"))} className={TEXT_LINK}>
                  Send a message <ArrowRight className="size-4" aria-hidden="true" />
                </button>
              </li>
              <li>
                <button type="button" onClick={() => focusById("contact-channels")} className={TEXT_LINK}>
                  Email &amp; phone <ArrowRight className="size-4" aria-hidden="true" />
                </button>
              </li>
              <li>
                <Link href="/faq" onNavigate={guard("/faq")} className={TEXT_LINK}>
                  Browse help instead <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </li>
            </ul>
          </section>

          <div className="grid gap-4 pb-14 lg:grid-cols-[minmax(0,1fr)_27.625rem] lg:grid-rows-[auto_1fr] lg:gap-x-10 lg:gap-y-8 lg:pb-20">
            {/* The optional guide. Choosing a topic is never recorded: it is left out of click
                analytics and is not part of the message. */}
            <section aria-labelledby="contact-guide-title" data-analytics-private className="rounded-[0.875rem] border border-border bg-card shadow-xs lg:col-start-2 lg:row-start-1">
              <h2 id="contact-guide-title">
                <button
                  type="button"
                  aria-expanded={guideOpen}
                  aria-controls="contact-guide"
                  onClick={() => setGuideChoice(!guideOpen)}
                  className="flex min-h-[3.375rem] w-full items-center gap-3 rounded-[0.875rem] px-4 text-left sm:px-5"
                >
                  <span className="flex-1 text-base font-semibold text-foreground sm:text-lg">What do you need help with?</span>
                  <span className="rounded-md border border-border px-2 py-0.5 text-xs font-normal text-slate">Optional</span>
                  <Plus className={cn("size-4 shrink-0 text-commitment", guideChoice === null ? "lg:hidden" : guideOpen && "hidden")} aria-hidden="true" />
                  <Minus className={cn("size-4 shrink-0 text-commitment", guideChoice === null ? "hidden lg:block" : !guideOpen && "hidden")} aria-hidden="true" />
                </button>
              </h2>
              <div id="contact-guide" className={cn("px-4 pb-5 sm:px-5", guideChoice === null ? "hidden lg:block" : !guideOpen && "hidden")}>
                <p className="text-sm leading-6 text-slate">Choose a topic for suggested next steps, or send your message directly.</p>
                <ul className="mt-3.5 grid grid-cols-1 gap-2 min-[22.5rem]:grid-cols-2">
                  {CONTACT_TOPICS.map((entry) => {
                    const chosen = entry.id === topicId;
                    return (
                      <li key={entry.id}>
                        <button
                          type="button"
                          aria-pressed={chosen}
                          disabled={pending}
                          onClick={() => chooseTopic(entry.id)}
                          className={cn(
                            "flex min-h-12 w-full items-center justify-between gap-2 rounded-lg border px-3 text-left text-[0.8125rem] leading-tight text-foreground transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                            chosen ? "border-commitment bg-accent-subtle font-semibold text-commitment" : "border-input bg-card hover:border-commitment",
                          )}
                        >
                          {entry.name}
                          {chosen ? <Check className="size-3.5 shrink-0" aria-hidden="true" /> : <ArrowRight className="size-3.5 shrink-0 text-slate" aria-hidden="true" />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <div aria-live="polite">
                  {topic && (
                    <div className="mt-5 border-t border-border pt-5">
                      <h3 className="text-base font-semibold text-foreground">Suggested next step</h3>
                      <p className="mt-2 text-sm leading-6 text-slate">{topic.description}</p>
                      <ul className="mt-2">
                        {topic.links.map((link) => (
                          <li key={link.href}>
                            {/* Account links go to the existing guarded routes with no parameter
                                added, and are not prefetched. */}
                            <Link href={link.href} prefetch={link.account ? false : undefined} onNavigate={guard(link.href)} className={TEXT_LINK}>
                              {link.label} <ArrowRight className="size-4" aria-hidden="true" />
                            </Link>
                          </li>
                        ))}
                        {topic.relatedAnswerHref && (
                          <li>
                            <Link href={topic.relatedAnswerHref} onNavigate={guard(topic.relatedAnswerHref)} className={TEXT_LINK}>
                              Read the related answer <ArrowRight className="size-4" aria-hidden="true" />
                            </Link>
                          </li>
                        )}
                      </ul>
                      <button
                        type="button"
                        onClick={() => focusById(status === "success" ? "contact-confirmation" : fieldId("firstName"))}
                        className={cn(buttonVariants({ variant: "outline" }), "mt-2 w-full border-input bg-card font-semibold text-foreground")}
                      >
                        Continue to your message <ArrowRight aria-hidden="true" />
                      </button>
                      <button type="button" disabled={pending} onClick={() => chooseTopic(null)} className={cn(TEXT_LINK, "mt-2 disabled:opacity-60")}>
                        Clear topic
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </section>

            <section aria-labelledby={status === "success" ? "contact-confirmation-title" : "contact-form-title"} className="rounded-[0.875rem] border border-border bg-card p-5 shadow-xs sm:p-7 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:self-start">
              {status === "success" ? (
                <div ref={confirmationRef} id="contact-confirmation" tabIndex={-1} role="status" className="scroll-mt-24 py-6 text-center outline-none">
                  <span className="mx-auto flex size-14 items-center justify-center rounded-full border border-accent-border bg-accent-subtle text-commitment">
                    <Check className="size-6" aria-hidden="true" />
                  </span>
                  <h2 id="contact-confirmation-title" className="mt-5 text-[1.75rem] font-semibold leading-tight tracking-[-0.03em] text-foreground">Message received</h2>
                  <p className="mx-auto mt-3 max-w-md text-base leading-7 text-slate">
                    Thank you for contacting Mercurius. Expect a response within one business day.
                  </p>
                  <div className="mt-6 flex flex-col items-center gap-2">
                    <button type="button" onClick={startNewMessage} className={cn(buttonVariants({ variant: "outline" }), "border-input bg-card px-5 font-semibold text-foreground")}>
                      Send another message <ArrowRight aria-hidden="true" />
                    </button>
                    <Link href="/faq" className={TEXT_LINK}>
                      Back to Help Center <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-[0.625rem] border border-accent-border bg-accent-subtle text-commitment">
                      <Mail className="size-[1.125rem]" aria-hidden="true" />
                    </span>
                    <h2 id="contact-form-title" className="text-[1.5rem] font-semibold leading-tight tracking-[-0.03em] text-foreground sm:text-[1.75rem]">Send us a message</h2>
                  </div>
                  <p className="mt-2 text-[0.9375rem] leading-6 text-slate">Tell us about your inquiry and the best way to reach you.</p>

                  {requestId && (
                    <p className="mt-4 rounded-lg border border-accent-border bg-accent-subtle px-4 py-3 text-sm leading-6 text-foreground">
                      <strong className="block font-semibold">Existing request context</strong>
                      A request reference will be included with your message. Sending this inquiry does not change or cancel your request.
                    </p>
                  )}

                  {status === "error" && failure && (
                    <div ref={failureRef} role="alert" tabIndex={-1} className="mt-4 scroll-mt-24 rounded-lg border border-destructive bg-card px-4 py-3 text-sm leading-6 text-foreground outline-none">
                      <strong className="block font-semibold text-destructive">
                        {failure.kind === "unknown" ? "We couldn’t confirm that your message was saved." : "We couldn’t save your message."}
                      </strong>
                      {failure.kind === "unknown" ? (
                        <>Your information is still here. If you send it again, we may receive it twice. You can also {channelsLink("contact us by email or phone")}.</>
                      ) : failure.reason === "validation" ? (
                        <>{failure.message ? `${failure.message} ` : ""}Your information is still here. Check it and try again, or {channelsLink("contact us by email or phone")}.</>
                      ) : failure.reason === "blocked" ? (
                        <>Your information is still here. Please wait a moment and try again, or {channelsLink("contact us by email or phone")}.</>
                      ) : (
                        <>Your information is still here. Try again or {channelsLink("contact us by email or phone")}.</>
                      )}
                    </div>
                  )}

                  {/* data-private: the form is blocked from session replay. */}
                  <form noValidate data-private onSubmit={handleSubmit} className="mt-5">
                    <fieldset disabled={pending} className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-5">
                      <legend className="sr-only">Your message</legend>
                      <div className="min-w-0">
                        <label htmlFor={fieldId("firstName")} className={FIELD_LABEL}>First name</label>
                        <Input {...control("firstName")} type="text" autoComplete="given-name" required aria-describedby={describedBy("firstName")} className={cn(FIELD_CONTROL, "mt-2")} />
                        {fieldError("firstName")}
                      </div>
                      <div className="min-w-0">
                        <label htmlFor={fieldId("lastName")} className={FIELD_LABEL}>Last name</label>
                        <Input {...control("lastName")} type="text" autoComplete="family-name" required aria-describedby={describedBy("lastName")} className={cn(FIELD_CONTROL, "mt-2")} />
                        {fieldError("lastName")}
                      </div>
                      <div className="col-span-2 min-w-0 sm:col-span-1">
                        <label htmlFor={fieldId("email")} className={FIELD_LABEL}>Email address</label>
                        <Input {...control("email")} type="email" autoComplete="email" inputMode="email" required placeholder="you@example.com" aria-describedby={describedBy("email")} className={cn(FIELD_CONTROL, "mt-2")} />
                        {fieldError("email")}
                      </div>
                      <div className="col-span-2 min-w-0 sm:col-span-1">
                        <label htmlFor={fieldId("phone")} className={FIELD_LABEL}>
                          Phone number <span className="text-xs font-normal text-slate">(optional)</span>
                        </label>
                        <Input {...control("phone")} type="tel" autoComplete="tel" aria-describedby={describedBy("phone")} className={cn(FIELD_CONTROL, "mt-2")} />
                        {fieldError("phone")}
                      </div>
                      <div className="col-span-2 min-w-0">
                        <label htmlFor={fieldId("subject")} className={FIELD_LABEL}>Subject</label>
                        <Input {...control("subject")} type="text" autoComplete="off" required placeholder="What is your inquiry about?" aria-describedby={describedBy("subject")} className={cn(FIELD_CONTROL, "mt-2")} />
                        {fieldError("subject")}
                      </div>
                      <div className="col-span-2 min-w-0">
                        <label htmlFor={fieldId("message")} className={FIELD_LABEL}>How can we help?</label>
                        <Textarea {...control("message")} rows={5} autoComplete="off" required placeholder="Tell us what you need help with" aria-describedby={describedBy("message", "contact-message-count")} className="mt-2 block min-h-36 rounded-lg px-3.5 py-3 text-base [overflow-wrap:anywhere]" />
                        <p id="contact-message-count" className="mt-1.5 text-right text-[0.8125rem] text-slate">
                          {draft.message.length.toLocaleString("en-US")} / 5,000
                        </p>
                        {fieldError("message")}
                      </div>
                      <IntakeTrapField inputRef={trapRef} />
                      <Button type="submit" variant="commitment" size="lg" className="col-span-2 h-[3.125rem] w-full font-semibold">
                        {pending ? "Sending…" : <>Send message <ArrowRight aria-hidden="true" /></>}
                      </Button>
                    </fieldset>
                    <p className="mt-2 flex flex-wrap items-center gap-x-1.5 text-[0.8125rem] leading-6 text-slate">
                      <span role="status" className={pending ? "w-full" : "sr-only"}>{pending ? "Saving your message…" : ""}</span>
                      <span>Please do not include passwords or payment details.</span>
                      <Link href="/privacy" onNavigate={guard("/privacy")} className="inline-flex min-h-11 items-center font-semibold text-commitment underline-offset-4 hover:underline">
                        Privacy policy
                      </Link>
                    </p>
                  </form>
                </>
              )}
            </section>

            <aside id="contact-channels" tabIndex={-1} aria-labelledby="contact-channels-title" className="scroll-mt-24 px-1 pt-4 outline-none lg:col-start-2 lg:row-start-2 lg:pt-0">
              <h2 id="contact-channels-title" className="text-[1.5rem] font-semibold leading-tight tracking-[-0.03em] text-foreground">Reach our team</h2>
              <ul className="mt-2 divide-y divide-border border-b border-border">
                <Channel icon={Mail} title="Email">
                  <a href="mailto:hello@mercuriusmarketplace.com" className="inline-flex min-h-11 items-center text-[0.9375rem] font-semibold text-commitment underline-offset-4 [overflow-wrap:anywhere] hover:underline">
                    hello@mercuriusmarketplace.com
                  </a>
                  <p>Response within one business day.</p>
                </Channel>
                <Channel icon={Phone} title="Call">
                  <a href="tel:+12393393895" className="inline-flex min-h-11 items-center text-[0.9375rem] font-semibold text-commitment underline-offset-4 hover:underline">
                    239-339-3895
                  </a>
                  <p>Monday–Friday, 9 a.m.–5 p.m. Eastern. Closed weekends.</p>
                </Channel>
                <Channel icon={House} title="Serving Lee County">
                  <p>Availability depends on your location and provider capacity.</p>
                </Channel>
              </ul>
              <ul className="mt-2 flex flex-wrap gap-x-8">
                <li>
                  <Link href="/plan-builder" onNavigate={guard("/plan-builder")} className={TEXT_LINK}>
                    Plan Builder <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </li>
                <li>
                  <Link href="/vendors" onNavigate={guard("/vendors")} className={TEXT_LINK}>
                    Vendor information <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </li>
              </ul>
              <p className="mt-3 border-l-2 border-coral pl-3 text-[0.8125rem] leading-6 text-slate">
                If there is an immediate threat to health or property, contact the appropriate emergency service first. Mercurius is not emergency dispatch.
              </p>
            </aside>
          </div>
        </div>
      </main>

      <AlertDialog.Root open={leaveTo !== null} onOpenChange={(open) => { if (!open) setLeaveTo(null); }}>
        <AlertDialog.Portal>
          <AlertDialog.Backdrop className="fixed inset-0 z-50 bg-black/50" />
          <AlertDialog.Popup initialFocus={stayRef} className={cn("fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 space-y-4 overflow-y-auto rounded-xl border border-border-strong bg-popover p-6 text-popover-foreground outline-none", SUPPORT_FONT)}>
            <AlertDialog.Title className="text-xl font-semibold text-foreground">Leave without sending?</AlertDialog.Title>
            <AlertDialog.Description className="text-sm leading-6 text-slate">
              Your message has not been sent. If you leave this page, what you typed will be lost.
            </AlertDialog.Description>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <AlertDialog.Close ref={stayRef} render={<Button variant="commitment" />}>Stay and keep my message</AlertDialog.Close>
              <Button
                variant="outline"
                onClick={() => {
                  const destination = leaveTo;
                  setLeaveTo(null);
                  if (destination) router.push(destination);
                }}
              >
                Leave this page
              </Button>
            </div>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </>
  );
}

function Channel({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-3.5 py-4">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-accent-border bg-accent-subtle text-commitment">
        <Icon className="size-[1.125rem]" aria-hidden="true" />
      </span>
      <div className="min-w-0 text-sm leading-6 text-slate">
        <h3 className="text-[0.9375rem] font-semibold text-foreground">{title}</h3>
        {children}
      </div>
    </li>
  );
}
