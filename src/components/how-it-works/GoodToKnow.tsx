import Link from "next/link";

const link = "font-medium text-commitment underline underline-offset-4 hover:no-underline";

// TRACE-200: the published change, cancellation and support terms, in short. /reschedule-policy holds
// the full terms; these figures must match it (tests/unit/how-it-works.test.ts).
export function GoodToKnow() {
  return (
    <section aria-labelledby="good-to-know-title" className="border-t border-border bg-background py-14 md:py-20">
      <div className="container-wide">
        <h2 id="good-to-know-title" className="text-balance text-[1.75rem] font-bold leading-tight tracking-tight text-foreground sm:text-4xl">If plans change</h2>
        <div className="mt-8 grid gap-10 md:grid-cols-3">
          <Item title="Rescheduling">
            Free with 48 hours’ notice or more, and $25 between 24 and 48 hours. Later than that, it’s case by case and not guaranteed.
          </Item>
          <Item title="Canceling">
            A full refund with 72 hours’ notice or more, half between 24 and 72 hours, and none after that. <Link href="/reschedule-policy" className={link}>Read the full policy</Link>
          </Item>
          <Item title="Getting help">
            Our team answers Monday to Friday, 9 AM to 5 PM Eastern, and replies within one business day. <Link href="/contact" className={link}>Contact us</Link>
          </Item>
        </div>
      </div>
    </section>
  );
}

function Item({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-lg font-semibold text-foreground">{title}</h3>
      <p className="mt-2 max-w-md leading-relaxed text-muted-foreground">{children}</p>
    </div>
  );
}
