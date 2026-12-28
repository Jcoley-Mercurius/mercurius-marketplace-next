"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { PageState } from "@/components/ui/page-state";
import {
  commandErrorMessage,
  parseCents,
  priceLines,
  priceStateLabel,
  sourceProblemLabel,
  type PricePreview,
  type PriceQueue,
  type ReviewOperation,
} from "@/lib/financeCommands";
import { formatCents } from "@/lib/financeReconciliation";
import { createClient } from "@/lib/supabase/client";

// #376: one finance operator prepares the payable price of a one-time booking. The database prices it from
// the accepted quote or the submitted offering; the operator adds only a fixed price's tax and its evidence.

const selectClass =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50";

const formatDate = (value: string) =>
  new Date(value).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

export function FinancePriceCommands({ version, busy, submitRequest, commandKey }: {
  /** Changes whenever the finance commands were read again, so this list is read again too. */
  version: string;
  busy: boolean;
  submitRequest: (operation: ReviewOperation, entity: string, call: () => PromiseLike<{ data: unknown; error: { message: string } | null }>) => Promise<void>;
  commandKey: (operation: string) => string;
}) {
  const [queue, setQueue] = useState<PriceQueue | null>(null);
  const [queueError, setQueueError] = useState(false);
  const [booking, setBooking] = useState("");
  const [preview, setPreview] = useState<PricePreview | null>(null);
  const [previewError, setPreviewError] = useState("");
  const [tax, setTax] = useState("");
  const [evidence, setEvidence] = useState("");
  const [until, setUntil] = useState("");
  const wanted = useRef("");

  const load = useCallback(async () => {
    const { data, error } = await createClient().rpc("money_price_queue");
    setQueueError(Boolean(error));
    if (!error) setQueue(data as unknown as PriceQueue);
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load, version]);

  const choose = async (id: string) => {
    wanted.current = id;
    setBooking(id); setPreview(null); setPreviewError(""); setTax(""); setEvidence(""); setUntil("");
    if (!id) return;
    const { data, error } = await createClient().rpc("money_price_preview", { p_request: id });
    // A slower answer for a booking the operator has left is never shown against the current one.
    if (wanted.current !== id) return;
    if (error) setPreviewError(commandErrorMessage(error.message));
    else setPreview(data as unknown as PricePreview);
  };

  if (!queue) {
    return queueError
      ? <PageState kind="error" title="Booking prices unavailable" description="The server did not return bookings waiting for a price. Refresh commands before preparing one." />
      : <PageState kind="loading" title="Loading booking prices" />;
  }

  const item = queue.items.find((row) => row.request_id === booking);
  const fixed = preview?.kind === "offering";
  const taxCents = preview ? (fixed ? parseCents(tax) : preview.tax) : null;
  const taxEvidence = preview ? (fixed ? evidence.trim() : preview.tax_evidence ?? "") : "";
  const untilDate = until ? new Date(until) : null;
  const total = preview && taxCents !== null ? preview.subtotal + taxCents : null;
  const entity = item ? `${item.service_type} · ${item.homeowner_name ?? "Homeowner"}${total === null ? "" : ` · ${formatCents(total)}`}` : "";
  const label = (row: PriceQueue["items"][number]) =>
    `${row.service_type} · ${row.homeowner_name ?? "Homeowner"} · ${row.scheduled_start_at ? formatDate(row.scheduled_start_at) : "no appointment"}`;

  return (
    <div className="space-y-3 rounded-xl border bg-card p-4">
      <h3 className="font-medium">Publish a booking price ({queue.items.length} waiting)</h3>
      <p className="text-sm text-muted-foreground">
        The homeowner can pay only a published price. You prepare it, a different finance operator approves it, then you publish it.
        {!queue.active && " Price publication is switched off, so nothing can be prepared yet."}
      </p>
      {queueError && <p role="alert" className="text-sm text-destructive">The list could not be refreshed. Refresh commands before preparing a price.</p>}
      <FormField label="Booking" required>
        {(control) => (
          <select {...control} className={selectClass} value={booking} disabled={busy || queue.items.length === 0} onChange={(event) => void choose(event.target.value)}>
            <option value="">{queue.items.length ? "Select a booking" : "No booking is waiting for a price"}</option>
            {queue.items.map((row) => <option key={row.request_id} value={row.request_id}>{label(row)}</option>)}
          </select>
        )}
      </FormField>
      {item && (
        <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
          {item.payee_name ?? "Provider"} · {item.kind === "quote" ? "accepted quote" : "fixed price"} · {priceStateLabel[item.price_state]}
          {item.problem && ` · ${sourceProblemLabel(item.problem)}`}
        </p>
      )}
      {item?.open_request_id && <p className="text-sm text-status-warning">A review of this price is already open above. Finish it before preparing another.</p>}
      {previewError && <p role="alert" className="text-sm text-destructive">{previewError}</p>}
      {booking && !preview && !previewError && <p role="status" className="text-sm text-muted-foreground">Reading the price…</p>}
      {preview && (
        <>
          {fixed && (
            <div className="grid gap-3 sm:grid-cols-2 sm:items-start">
              <FormField label="Tax (USD)" required help="Enter 0.00 when the approved rule says no tax is charged." error={tax && parseCents(tax) === null ? "Enter dollars and cents, for example 0.00." : undefined}>
                {(control) => <Input {...control} inputMode="decimal" value={tax} disabled={busy} onChange={(event) => setTax(event.target.value)} />}
              </FormField>
              <FormField label="Tax evidence" required help="The approved tax rule for this service and scope.">
                {(control) => <Input {...control} value={evidence} maxLength={1000} disabled={busy} onChange={(event) => setEvidence(event.target.value)} />}
              </FormField>
            </div>
          )}
          <dl aria-label="Price to publish" className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 rounded-lg border bg-muted/30 p-3 text-sm tabular-nums">
            {priceLines({ ...preview, tax: taxCents, total }).map(([name, value]) => (
              <div key={name} className="contents"><dt className="text-muted-foreground">{name}</dt><dd className="text-right">{value}</dd></div>
            ))}
          </dl>
          {!fixed && <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">Tax evidence from the accepted quote: {preview.tax_evidence}</p>}
          <FormField label="Payable until" required help="Your local time. After this the homeowner cannot pay this price and it must be published again.">
            {(control) => <Input {...control} type="datetime-local" value={until} disabled={busy} onChange={(event) => setUntil(event.target.value)} />}
          </FormField>
          <ConfirmAction
            disabled={busy || !queue.active || Boolean(item?.open_request_id) || taxCents === null || !taxEvidence || !untilDate || Number.isNaN(untilDate.getTime())}
            requireReason
            reasonLabel="What you checked"
            confirmationTone="commitment"
            triggerLabel="Request price approval"
            title="Request approval of this price?"
            entity={entity}
            consequence={`Creates a review request for a total of ${total === null ? "" : formatCents(total)}. A different finance operator must approve it within 24 hours; you then publish it. The homeowner sees nothing until then.`}
            confirmLabel="Request approval"
            onConfirm={(reason) => submitRequest("snapshot", entity, () => createClient().rpc("money_operator_request_price", {
              p_request: booking, p_source_version: preview.source_version,
              ...(fixed ? { p_tax: taxCents!, p_tax_evidence: taxEvidence } : { p_tax: null, p_tax_evidence: null }) as { p_tax: number; p_tax_evidence: string },
              p_payable_until: untilDate!.toISOString(), p_reason: reason, p_key: commandKey(`price:${booking}`),
            })).then(() => { void choose(""); })}
          />
        </>
      )}
    </div>
  );
}
