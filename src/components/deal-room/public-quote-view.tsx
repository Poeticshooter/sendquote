"use client";

import { useState } from "react";
import { Logo } from "@/components/shared/logo";
import { SignQuoteFlow } from "./sign-quote-flow";
import { ExpiryCountdown } from "./expiry-countdown";
import { CheckCircle } from "lucide-react";

interface PublicQuoteItem {
  id: string;
  description: string;
  quantity: number;
  rate: number;
  amount: number;
}

interface PublicQuoteData {
  quote_number: string;
  client_name: string;
  status: string;
  valid_until: string | null;
  quote_items: PublicQuoteItem[] | null;
  subtotal: number;
  gst_rate: string | number;
  gst_amount: string | number;
  total: string | number;
  notes: string | null;
  terms: string | null;
}

interface PublicQuoteViewProps {
  quote: PublicQuoteData;
  publicToken: string;
}

const isOptionalItem = (item: PublicQuoteItem) =>
  item.description.trim().toLowerCase().startsWith("optional:");

export function PublicQuoteView({ quote, publicToken }: PublicQuoteViewProps) {
  const [signed, setSigned] = useState(quote.status === "accepted");
  // Optional add-on lines ("Optional: …") can be toggled to preview the
  // total with/without them. This is a preview only: the signed total
  // stays the quote total until the studio confirms a revised quote —
  // the warning below the totals says so explicitly.
  const [excludedOptional, setExcludedOptional] = useState<Set<string>>(new Set());
  const items = quote.quote_items ?? [];
  const hasOptional = items.some(isOptionalItem);
  const excludedAmount = items
    .filter((item) => excludedOptional.has(item.id))
    .reduce((sum, item) => sum + Number(item.amount), 0);
  const gstRate = Number(quote.gst_rate) || 0;
  const previewDiffers = excludedAmount > 0;
  // Untouched quote: show the stored amounts exactly (discounts etc.).
  const previewSubtotal = previewDiffers
    ? Number(quote.subtotal) - excludedAmount
    : Number(quote.subtotal);
  const previewGst = previewDiffers
    ? Math.round(previewSubtotal * (gstRate / 100) * 100) / 100
    : Number(quote.gst_amount);
  const previewTotal = previewDiffers
    ? previewSubtotal + previewGst
    : Number(quote.total);
  const toggleOptional = (id: string) =>
    setExcludedOptional((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const [isExpired] = useState(() =>
    quote.status !== "accepted" &&
    (quote.status === "expired" ||
      (!!quote.valid_until && new Date(quote.valid_until).getTime() < Date.now())));

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border bg-card p-6 sm:p-8">
        <div className="flex items-center justify-between border-b border-border pb-6">
          <div className="flex items-center gap-2.5">
            <Logo size={60} variant="icon" className="h-[60px] w-[60px]" />
            <span className="text-xl font-bold text-foreground">SendQuote</span>
          </div>
          <span className="text-sm text-muted-foreground font-mono">{quote.quote_number}</span>
        </div>

        <div className="py-6">
          <h1 className="text-2xl font-bold text-foreground">Quote for {quote.client_name}</h1>
          <p className="text-muted-foreground mt-1">Review the details below.</p>
          <div className="mt-3">
            <ExpiryCountdown validUntil={quote.valid_until} />
          </div>
        </div>

        {signed && (
          <div className="mb-6 rounded-lg bg-[#00D4AA]/10 border border-[#00D4AA]/20 p-4 flex items-center gap-3">
            <CheckCircle className="h-5 w-5 text-primary shrink-0" />
            <p className="text-sm text-primary font-medium">This quote has been accepted.</p>
          </div>
        )}

        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-muted-foreground">
              <th className="pb-3 font-medium">Description</th>
              <th className="pb-3 font-medium text-right">Qty</th>
              <th className="pb-3 font-medium text-right">Rate</th>
              <th className="pb-3 font-medium text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item: PublicQuoteItem) => (
              <tr key={item.id} className={`border-b border-border ${excludedOptional.has(item.id) ? "opacity-45" : ""}`}>
                <td className="py-3 text-foreground/80">
                  {isOptionalItem(item) && !signed ? (
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        className="mt-1 h-4 w-4 shrink-0 accent-[#00D4AA]"
                        checked={!excludedOptional.has(item.id)}
                        onChange={() => toggleOptional(item.id)}
                        aria-label={`Include optional item: ${item.description}`}
                      />
                      <span>{item.description}</span>
                    </label>
                  ) : (
                    item.description
                  )}
                </td>
                <td className="py-3 text-right text-muted-foreground">{item.quantity}</td>
                <td className="py-3 text-right text-muted-foreground">₹{Number(item.rate).toLocaleString("en-IN")}</td>
                <td className="py-3 text-right text-foreground font-medium">₹{Number(item.amount).toLocaleString("en-IN")}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {hasOptional && !signed && (
          <p className="mt-4 text-xs text-muted-foreground">
            Tick or untick the optional items above to preview your total.
          </p>
        )}
        <div className="mt-6 space-y-1 text-right text-sm">
          <p className="text-muted-foreground">Subtotal: <span className="font-medium text-foreground">₹{previewSubtotal.toLocaleString("en-IN")}</span></p>
          {gstRate > 0 && (
            <p className="text-muted-foreground">GST ({quote.gst_rate}%): <span className="font-medium text-foreground">₹{previewGst.toLocaleString("en-IN")}</span></p>
          )}
          <p className="text-xl font-bold text-primary border-t border-border pt-2 mt-2">
            Total: ₹{previewTotal.toLocaleString("en-IN")}
          </p>
          {previewDiffers && (
            <p className="text-xs text-amber-600 dark:text-amber-400 pt-1">
              Preview only — the quote total is ₹{Number(quote.total).toLocaleString("en-IN")}.
              Tell the studio your picks in the chat below and they will confirm a revised
              quote before you sign, so the signed total matches your selection.
            </p>
          )}
        </div>

        {quote.notes && (
          <div className="mt-6 border-t border-border pt-4">
            <h3 className="font-medium text-foreground mb-2">Notes</h3>
            <p className="text-sm text-muted-foreground whitespace-pre-wrap">{quote.notes}</p>
          </div>
        )}
        {quote.terms && (
          <div className="mt-4 border-t border-border pt-4">
            <h3 className="font-medium text-foreground mb-2">Terms</h3>
            <p className="text-sm text-muted-foreground whitespace-pre-wrap">{quote.terms}</p>
          </div>
        )}

        <div className="mt-8 flex justify-center">
          {signed ? (
            <div className="text-center text-primary">
              <CheckCircle className="mx-auto h-8 w-8 mb-2" />
              <p className="font-medium">Quote Accepted</p>
            </div>
          ) : isExpired ? (
            <p className="text-center text-sm text-muted-foreground">
              This quote has expired. Please ask the sender for a revised quote.
            </p>
          ) : (
            <SignQuoteFlow publicToken={publicToken} quoteNumber={quote.quote_number} total={Number(quote.total)} onSigned={() => setSigned(true)} />
          )}
        </div>
      </div>
      <div className="text-center">
        <p className="text-sm text-muted-foreground">Powered by <span className="font-semibold text-foreground/50">SendQuote</span></p>
      </div>
    </div>
  );
}
