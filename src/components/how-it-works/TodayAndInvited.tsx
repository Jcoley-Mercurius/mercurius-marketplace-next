// TRACE-200: what is open to everyone now, and what an invitation adds. An early-access submission is
// never called a booking, a place in a queue or a promise (R0).
const today = [
  ["Browse the full service list", "See what each service covers, and package prices where a provider has published them."],
  ["Join early access", "It’s free. Tell us your ZIP code in Lee County and the services you want."],
  ["Create an account if you like", "You’ll need a free one to book, but not to browse or to join early access."],
] as const;

const invited = [
  ["We open in stages", "Invitations go out by area and service, as local providers are ready."],
  ["We email you", "If your area and service are selected, you get an email with what to do next."],
  ["You can send a request", "Sign in and choose “Request a service.” The steps below show what happens from there."],
] as const;

export function TodayAndInvited() {
  return (
    <section aria-label="Before you book" className="bg-background py-14 md:py-20">
      <div className="container-wide">
        <div className="grid gap-12 lg:grid-cols-2 lg:gap-0">
          <Column id="today-title" title="What you can do today" items={today} className="lg:pr-16" />
          <Column id="invited-title" title="How invitations work" items={invited} className="border-t border-border pt-12 lg:border-l lg:border-t-0 lg:pl-16 lg:pt-0" />
        </div>
        <p className="mt-10 max-w-3xl text-base leading-relaxed text-muted-foreground lg:mt-12">
          Joining early access isn’t a booking. It doesn’t reserve a date or a place in line, and we can’t promise when your area will open.
        </p>
      </div>
    </section>
  );
}

function Column({ id, title, items, className }: { id: string; title: string; items: readonly (readonly [string, string])[]; className?: string }) {
  return (
    <div className={className}>
      <h2 id={id} className="text-balance text-[1.75rem] font-bold leading-tight tracking-tight text-foreground sm:text-4xl">{title}</h2>
      <ul aria-labelledby={id} className="mt-6 space-y-5">
        {items.map(([name, detail]) => (
          <li key={name}>
            <p className="text-lg font-semibold text-foreground">{name}</p>
            <p className="mt-1 max-w-lg leading-relaxed text-muted-foreground">{detail}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
