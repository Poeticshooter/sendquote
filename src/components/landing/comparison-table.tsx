"use client";

import { m } from "@/components/shared/motion-client";
import { Check, X, Minus } from "lucide-react";
import Link from "next/link";

type Cell = boolean | "partial";
const rows: { label: string; excel: Cell; sendquote: Cell; note: string }[] = [
  { label: "Room-wise BOQ with your rates", excel: "partial", sendquote: true, note: "Excel can, if you rebuild it every time. SendQuote keeps your rate card loaded." },
  { label: "Client sees options and toggles add-ons", excel: false, sendquote: true, note: "Optional lines (pooja unit, tall unit…) preview the total live on the link." },
  { label: "Know when the client opened it", excel: false, sendquote: true, note: "View tracking on every deal-room link." },
  { label: "Follow-up on day 1 / 3 / 7", excel: false, sendquote: true, note: "Ready WhatsApp messages + reminders; auto-send when the WhatsApp API is connected." },
  { label: "E-sign without printing", excel: false, sendquote: true, note: "Signature captured on the same link." },
  { label: "UPI booking advance on the quote", excel: false, sendquote: true, note: "Razorpay UPI/cards/net banking; GST invoice auto-generated on acceptance." },
  { label: "Change requests captured in writing", excel: false, sendquote: true, note: "Client requests changes inside the deal room — not lost in chat." },
  { label: "Works alongside Tally / Zoho / your CA", excel: true, sendquote: true, note: "SendQuote is not accounting software and does not try to be." },
  { label: "Cost", excel: true, sendquote: "partial", note: "Excel + WhatsApp is free. SendQuote Free covers 3 active deal rooms; Pro is ₹999/mo." },
];

function CellIcon({ value }: { value: Cell }) {
  if (value === true) return <Check className="mx-auto h-4 w-4 text-primary" aria-label="Yes" />;
  if (value === "partial") return <Minus className="mx-auto h-4 w-4 text-amber-500" aria-label="Partially" />;
  return <X className="mx-auto h-4 w-4 text-muted-foreground/60" aria-label="No" />;
}

export function ComparisonTable() {
  return (
    <section className="border-t border-border px-4 py-24 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <m.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl text-foreground">
            Excel + WhatsApp vs SendQuote
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Honestly: if you send two quotes a month to people who already trust you,
            Excel + WhatsApp is enough. SendQuote earns its price when follow-up,
            revisions and advances start costing you projects.
          </p>
        </m.div>
        <div className="mt-12 overflow-x-auto rounded-2xl border border-border">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/20 text-left">
                <th className="px-4 py-3 font-semibold text-foreground">What matters</th>
                <th className="px-4 py-3 text-center font-semibold text-foreground">Excel + WhatsApp</th>
                <th className="px-4 py-3 text-center font-semibold text-primary">SendQuote</th>
                <th className="px-4 py-3 font-semibold text-foreground">Note</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label} className="border-b border-border last:border-0">
                  <td className="px-4 py-3 font-medium text-foreground/90">{row.label}</td>
                  <td className="px-4 py-3"><CellIcon value={row.excel} /></td>
                  <td className="px-4 py-3"><CellIcon value={row.sendquote} /></td>
                  <td className="px-4 py-3 text-muted-foreground">{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Full breakdown:{" "}
          <Link href="/comparisons/vs-whatsapp-excel" className="text-primary hover:underline">
            SendQuote vs WhatsApp + Excel
          </Link>
        </p>
      </div>
    </section>
  );
}
