import type { ReactNode } from "react";
import { Camera, Check, X } from "lucide-react";
import { ExampleCard, ExampleRows } from "@/components/how-it-works/ExampleCard";
import { Status } from "@/components/ui/status";
import { EXAMPLE_JOB_IMAGE as photo } from "@/lib/howItWorks/imagery";

// TRACE-200: the homeowner walkthrough. One example job runs through all five steps. Every rule
// stated here is implemented behaviour; the sources are listed in governance/HOW-IT-WORKS-REDESIGN.md.
// Never "confirmed appointment" (MPS E1 is open): a recorded time is an appointment time.
type Role = "You" | "Mercurius" | "Provider";
type Step = { title: string; lead: string; roles: readonly (readonly [Role, string])[]; example: ReactNode };

const steps: readonly Step[] = [
  {
    title: "Choose a service and describe the job",
    lead: "Start with your ZIP code and the service you need. We check that it’s available at your address before you send anything.",
    roles: [
      ["You", "Answer a few questions, pick the dates that suit you, and add photos if they help."],
      ["Mercurius", "Checks availability. If no provider can take the job, you see “Not available yet in your area.”"],
    ],
    example: (
      <ExampleCard title="request" state={<Status state="submitted" />} note="Preferred dates are a request, not an appointment.">
        <ExampleRows rows={[
          ["Service", "Drywall repair"],
          ["Area", "Cape Coral, FL 33904"],
          ["Details", "Patch a two-foot hole in the hallway ceiling. The leak above it is already fixed."],
          ["Preferred", "Tuesday to Friday, mornings"],
          ["Photos", <PhotoCount key="photos" count={2} />],
        ]} />
      </ExampleCard>
    ),
  },
  {
    title: "Get matched with a provider",
    lead: "Choose an eligible provider yourself, or leave the match to us. Your job goes to one provider at a time.",
    roles: [
      ["You", "If the provider you chose passes, tell us whether to ask another one."],
      ["Provider", "Has up to four hours to accept or decline."],
      ["Mercurius", "Offers the job to the next eligible provider if the first one passes."],
    ],
    example: (
      <ExampleCard title="match" state={<Status state="matching" />} note="A provider is yours only once they accept.">
        <ol className="space-y-4 text-sm">
          <OfferLine icon={<X aria-hidden="true" className="h-4 w-4" />} name="First provider" result="Passed, so we asked the next one" />
          <OfferLine icon={<Check aria-hidden="true" className="h-4 w-4" />} name="Second provider" result="Accepted the job" accepted />
        </ol>
      </ExampleCard>
    ),
  },
  {
    title: "See the price before work starts",
    lead: "Some services have a fixed package price, which you see before you send the request. Others need a quote.",
    roles: [
      ["Provider", "Prepares an itemized quote for the job you described."],
      ["Mercurius", "Reviews the quote, confirms any tax, and sends it to you."],
      ["You", "Have 24 hours to approve or decline. Declining doesn’t cancel your request."],
    ],
    example: (
      <ExampleCard title="quote" state={<span className="text-sm font-medium text-foreground">Open for 24 hours</span>} note="Prices are made up for this example. Yours depend on the job.">
        <dl className="text-sm">
          <Money label="Labor: patch, tape and finish" value="$180.00" />
          <Money label="Materials: drywall, tape and compound" value="$45.00" />
          <Money label="Service subtotal" value="$225.00" strong />
          <Money label="Tax" value="Confirmed before you approve" />
        </dl>
      </ExampleCard>
    ),
  },
  {
    title: "Set the time and pay",
    lead: "Once a provider accepts and the price is settled, Mercurius records an appointment time you can both see.",
    roles: [
      ["You", "Pay Mercurius through secure checkout. Work starts only after payment."],
      ["Mercurius", "Records the time and any change to it, so there’s one schedule."],
      ["Provider", "Gets your access notes after accepting, not before."],
    ],
    example: (
      <ExampleCard title="appointment" state={<Status state="scheduled" />}>
        <ExampleRows rows={[
          ["Service", "Drywall repair"],
          ["Time", "Wednesday, 9:00 AM Eastern"],
          ["Payment", "Paid to Mercurius"],
          ["Access", "Side door. Please text on arrival."],
        ]} />
      </ExampleCard>
    ),
  },
  {
    title: "Check the finished work",
    lead: "The provider sends photos when the job is finished. Only you can confirm that it’s done.",
    roles: [
      ["Provider", "Uploads photos of the finished work and marks it complete."],
      ["You", "Confirm it’s done, or report an issue within 48 hours. You can leave a review afterward."],
      ["Mercurius", "Steps in on any issue. If you haven’t answered after 72 hours, we review the job. Silence never counts as a yes."],
    ],
    example: (
      <ExampleCard title="completion update" state={<Status state="completion_pending" />} note="You’d then choose “Confirm done” or “Report an issue.”">
        <p className="text-sm font-medium text-foreground">Your provider says the work is finished.</p>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">“Hole patched, taped and sanded. The ceiling is ready for paint.”</p>
        <p className="mt-3 text-sm font-medium text-foreground"><PhotoCount count={3} /></p>
      </ExampleCard>
    ),
  },
];

export function Walkthrough() {
  return (
    <section aria-labelledby="walkthrough-title" className="border-t border-border bg-cream py-14 md:py-20 lg:py-24">
      <div className="container-wide">
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:gap-16">
          <div>
            <h2 id="walkthrough-title" className="text-balance text-[1.75rem] font-bold leading-tight tracking-tight text-foreground sm:text-4xl">Once you’re invited: one job, start to finish</h2>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted-foreground">
              Follow a drywall repair through all five steps and see what you, your provider and Mercurius each do.
            </p>
          </div>
          <figure>
            <picture>
              <img src={photo.src} srcSet={photo.srcSet} sizes="(min-width: 1024px) 27rem, (min-width: 640px) calc(100vw - 3rem), calc(100vw - 2rem)" width={photo.width} height={photo.height}
                alt={photo.alt} loading="lazy" decoding="async" className="aspect-[2/1] w-full rounded-2xl bg-secondary object-cover lg:aspect-[3/2]" />
            </picture>
            <figcaption className="mt-2 text-sm text-muted-foreground">Representative photo</figcaption>
          </figure>
        </div>

        <ol className="mt-12 lg:mt-16">
          {steps.map((step, index) => (
            <li key={step.title} className="grid gap-x-16 gap-y-7 border-t border-border-strong py-10 last:pb-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:py-14">
              <div className="grid grid-cols-[1.75rem_minmax(0,1fr)] items-baseline gap-x-3 sm:grid-cols-[3rem_minmax(0,1fr)] sm:gap-x-8">
                <span aria-hidden="true" className="text-3xl font-bold leading-none tracking-tight text-commitment tabular-nums sm:text-5xl">{index + 1}</span>
                <h3 className="text-balance text-2xl font-semibold leading-snug tracking-tight text-foreground">{step.title}</h3>
                <div className="col-span-2 sm:col-span-1 sm:col-start-2">
                  <p className="mt-3 max-w-xl text-lg leading-relaxed text-muted-foreground">{step.lead}</p>
                  <dl className="mt-6 max-w-xl space-y-3">
                    {step.roles.map(([role, action]) => (
                      <div key={role} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 sm:grid-cols-[6.5rem_minmax(0,1fr)] sm:gap-x-4">
                        <dt className="font-semibold text-foreground">{role}</dt>
                        <dd className="leading-relaxed text-foreground">{action}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
              <div className="self-start sm:pl-20 lg:pl-0">{step.example}</div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function PhotoCount({ count }: { count: number }) {
  return <span className="inline-flex items-center gap-2"><Camera aria-hidden="true" className="h-4 w-4 text-muted-foreground" />{count} photos attached</span>;
}

function OfferLine({ icon, name, result, accepted = false }: { icon: ReactNode; name: string; result: string; accepted?: boolean }) {
  return (
    <li className="flex items-center gap-3">
      <span className={accepted ? "flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-status-success-bg text-status-success" : "flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"}>{icon}</span>
      <span><span className="block font-medium text-foreground">{name}</span><span className="block text-muted-foreground">{result}</span></span>
    </li>
  );
}

function Money({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={strong ? "mt-3 flex justify-between gap-x-4 border-t border-border pb-1 pt-4 font-semibold text-foreground" : "flex justify-between gap-x-4 py-1 text-foreground"}>
      <dt>{label}</dt><dd className="text-right tabular-nums">{value}</dd>
    </div>
  );
}
