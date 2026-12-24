/* eslint-disable @next/next/no-img-element -- Reviewed, pre-generated WebP crops with their own srcset, as on /services. */
import { CalendarDays, Check, History, LayoutDashboard, ReceiptText } from "lucide-react";
import { Status } from "@/components/ui/status";
import { EXAMPLE_UPDATE_PHOTO as photo } from "@/lib/homeownersPage/imagery";

// TRACE-201: the product showcase. The preview is a static illustration of the homeowner account:
// it is labelled "Example", names no provider or customer, holds no control and is not a
// screenshot. Its section names are the dashboard's own (HomeownerSidebar), its status is MPS §5.1
// vocabulary (Status), and every step it shows is implemented: request, quote approval, appointment
// time, provider completion photos, homeowner confirmation and the kept record.
const sections = [
  { label: "Overview", icon: LayoutDashboard, current: true },
  { label: "Upcoming", icon: CalendarDays },
  { label: "Past Services", icon: History },
  { label: "Invoices", icon: ReceiptText },
];
const progress = [
  { label: "Requested", done: true },
  { label: "Quote approved", done: true },
  { label: "Scheduled", done: true },
  { label: "Completed", done: false },
];

export function OnePlace() {
  return (
    <section aria-labelledby="one-place-title" className="bg-background py-10 md:py-14">
      <div className="container-wide grid items-center gap-8 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-16">
        <div>
          <h2 id="one-place-title" className="text-balance text-[1.75rem] font-bold leading-tight tracking-tight text-foreground sm:text-4xl">Your home services, in one place.</h2>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted-foreground">
            Request service, review quotes, approve the work, and keep a clear record. All in Mercurius.
          </p>
        </div>

        <figure aria-label="Example: a pool service job in a homeowner account" className="overflow-hidden rounded-2xl border border-border bg-card shadow-lg">
          <figcaption className="border-b border-border bg-muted px-5 py-2.5 text-sm text-muted-foreground">Example <span className="font-semibold text-foreground">homeowner account</span>, with made-up details</figcaption>
          <div className="grid sm:grid-cols-[11rem_minmax(0,1fr)]">
            <div className="hidden border-r border-border px-4 py-5 sm:block">
              <p className="px-2 text-base font-bold tracking-tight text-foreground">Mercurius</p>
              <ul className="mt-4 space-y-1 text-sm">
                {sections.map(({ label, icon: Icon, current }) => (
                  <li key={label} className={current ? "flex items-center gap-2.5 rounded-lg bg-secondary px-2 py-1.5 font-semibold text-foreground" : "flex items-center gap-2.5 px-2 py-1.5 text-muted-foreground"}>
                    <Icon aria-hidden="true" className="size-4 shrink-0" />{label}
                  </li>
                ))}
              </ul>
            </div>
            <div className="px-5 py-5 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <p className="text-lg font-semibold tracking-tight text-foreground">Pool Service</p>
                <Status state="completion_pending" />
              </div>
              <ol className="mt-5 grid grid-cols-4">
                {progress.map(({ label, done }, index) => (
                  <li key={label} className="relative flex flex-col items-center gap-2 text-center">
                    {index > 0 && <span aria-hidden="true" className={`absolute right-1/2 top-3.5 h-0.5 w-full -translate-y-1/2 ${done ? "bg-commitment" : "bg-border-strong"}`} />}
                    <span className={`relative flex size-7 items-center justify-center rounded-full border-2 ${done ? "border-commitment bg-commitment text-commitment-foreground" : "border-commitment bg-card"}`}>
                      {done && <Check aria-hidden="true" className="size-4" strokeWidth={3} />}
                    </span>
                    <span className="text-xs leading-tight text-foreground sm:text-sm">{label}<span className="sr-only">{done ? ", done" : ", waiting for you"}</span></span>
                  </li>
                ))}
              </ol>
              <div className="mt-5 grid gap-4 rounded-xl border border-border p-3 min-[420px]:grid-cols-[9.5rem_minmax(0,1fr)] sm:p-4">
                <div>
                  <img src={photo.src} srcSet={photo.srcSet} sizes="(min-width: 420px) 9.5rem, calc(100vw - 6rem)" width={photo.width} height={photo.height} alt={photo.alt} loading="lazy" decoding="async"
                    className="aspect-[3/2] w-full rounded-lg bg-secondary object-cover" />
                  <p className="mt-1.5 text-xs text-muted-foreground">Representative photo</p>
                </div>
                <div className="text-sm">
                  <p className="font-semibold text-foreground">Your provider says the work is finished.</p>
                  <p className="mt-1 text-muted-foreground">Wed, Mar 12 · 3 completion photos</p>
                  <p className="mt-2 leading-relaxed text-foreground">“Pool brushed and skimmed, filter cleaned, chemistry balanced.”</p>
                  <p className="mt-2 text-muted-foreground">You confirm it’s done or report an issue. The photos and details stay in your service record.</p>
                </div>
              </div>
            </div>
          </div>
        </figure>
      </div>
    </section>
  );
}
