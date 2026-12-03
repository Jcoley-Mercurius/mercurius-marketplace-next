import Link from "next/link";
import { ArrowRight, CircleCheck } from "lucide-react";
import { ATTENTION_GROUPS, type AttentionGroup, type AttentionItem } from "@/lib/providerProfile/attention";

/**
 * TRACE-156 PROTOTYPE, review gallery only. A private panel for the provider (or an operator
 * looking at that provider): what their public profile is missing and where to add it.
 */
export function ProfileAttentionPanel({ items, headingId }: { items: readonly AttentionItem[]; headingId: string }) {
  const groups = (Object.keys(ATTENTION_GROUPS) as AttentionGroup[])
    .map((group) => ({ group, items: items.filter((item) => item.group === group) }))
    .filter((entry) => entry.items.length > 0);

  return <section aria-labelledby={headingId} data-profile-attention className="rounded-xl bg-card p-5 ring-1 ring-border-strong sm:p-6">
    <p className="text-sm text-slate">Only you and Mercurius see this</p>
    <h2 id={headingId} className="mt-1 text-xl font-semibold text-foreground">{items.length ? "Profile needs attention" : "Nothing needs attention"}</h2>
    {items.length === 0
      ? <p className="mt-3 flex items-start gap-2 text-base leading-6 text-foreground"><CircleCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-sage-dark" />Your profile has photos, descriptions and business details in place.</p>
      : <div className="mt-4 space-y-6">
        {groups.map(({ group, items: groupItems }) => <div key={group} data-attention-group={group}>
          <h3 className="text-base font-semibold text-foreground">{ATTENTION_GROUPS[group]}</h3>
          <ul className="mt-2 divide-y divide-border">
            {groupItems.map((item) => <li key={item.key} data-attention-item={item.key} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
              <p className="min-w-0">
                <span className="block text-base font-medium text-foreground [overflow-wrap:anywhere]">{item.title}</span>
                <span className="mt-0.5 block text-sm leading-5 text-slate [overflow-wrap:anywhere]">{item.detail}</span>
              </p>
              <Link href={item.editor.href} className="inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-medium text-sage-dark underline underline-offset-4">
                {item.editor.label}<ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </li>)}
          </ul>
        </div>)}
      </div>}
    <p className="mt-4 border-t border-border pt-4 text-sm leading-5 text-slate">
      These are suggestions. They do not change whether your profile is listed, and they are separate from licence, insurance and specialty verification, which Mercurius reviews.
    </p>
  </section>;
}
