import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

// TRACE-218 (provisional): the local navigation shared by /faq and /contact. It sits under the
// unchanged public header and adds no route.

/** 1232px frame: 20px gutters on phones, 32px from the lg breakpoint. */
export const SUPPORT_FRAME = "mx-auto w-full max-w-[77rem] px-5 lg:px-8";

const LINKS = [
  { id: "help", label: "Help Center", href: "/faq" },
  { id: "contact", label: "Contact us", href: "/contact" },
] as const;

export function SupportSubnav({ active, onNavigate }: {
  active: (typeof LINKS)[number]["id"];
  /** Lets the Contact page ask before a visitor leaves an unsent message. */
  onNavigate?: ComponentProps<typeof Link>["onNavigate"];
}) {
  return (
    <nav aria-label="Help and contact" className="border-b border-border bg-background">
      <ul className={cn(SUPPORT_FRAME, "flex gap-7")}>
        {LINKS.map((link) => {
          const current = link.id === active;
          return (
            <li key={link.id}>
              <Link
                href={link.href}
                onNavigate={current ? undefined : onNavigate}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "-mb-px inline-flex min-h-[3.125rem] items-center border-b-2 text-sm font-semibold transition-colors",
                  current
                    ? "border-coral text-foreground"
                    : "border-transparent text-slate hover:text-foreground",
                )}
              >
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
