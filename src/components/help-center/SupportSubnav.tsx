import Link from "next/link";
import { cn } from "@/lib/utils";

// TRACE-217 (provisional): the local navigation shared by /faq and /contact. It sits under the
// unchanged public header and adds no route.

/**
 * Geist is loaded by the root layout as a variable on <body>, where the global --font-sans token
 * (declared on :root) cannot read it. The two support pages name the variable directly so they
 * render in Geist; the shared header and footer are left as they are everywhere else.
 */
export const SUPPORT_FONT = "font-[family-name:var(--font-geist-sans),system-ui,sans-serif]";

/** 1232px frame: 20px gutters on phones, 32px from the lg breakpoint. */
export const SUPPORT_FRAME = "mx-auto w-full max-w-[77rem] px-5 lg:px-8";

const LINKS = [
  { id: "help", label: "Help Center", href: "/faq" },
  { id: "contact", label: "Contact us", href: "/contact" },
] as const;

export function SupportSubnav({ active }: { active: (typeof LINKS)[number]["id"] }) {
  return (
    <nav aria-label="Help and contact" className={cn("border-b border-border bg-background", SUPPORT_FONT)}>
      <ul className={cn(SUPPORT_FRAME, "flex gap-7")}>
        {LINKS.map((link) => {
          const current = link.id === active;
          return (
            <li key={link.id}>
              <Link
                href={link.href}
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
