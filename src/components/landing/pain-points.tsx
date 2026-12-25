"use client";

import { m } from "@/components/shared/motion-client";
import { FileSpreadsheet, Ghost, TrendingDown } from "lucide-react";

const pains = [
  {
    icon: FileSpreadsheet,
    title: "The Excel BOQ takes your evening",
    description:
      "Quote_final_v7(2).xlsx, rates from memory, a PDF the client cannot interact with. Every revision is another file, another version nobody can tell apart — and the client compares your total against a cheaper, vaguer quote.",
  },
  {
    icon: Ghost,
    title: "Clients ghost after the PDF",
    description:
      "You send the quote on WhatsApp, then silence. You do not know if they opened it, and follow-up depends on you remembering between site visits. Deals do not die on price first — they die on no follow-up.",
  },
  {
    icon: TrendingDown,
    title: "Margin leaks in the chat thread",
    description:
      "An extra wardrobe agreed on WhatsApp, a finish upgraded on a call, electrical points added on site — none of it in the signed quote, all of it billed to your margin. Change orders that are not written down are free work.",
  },
];

export function PainPoints() {
  return (
    <section className="border-t border-border px-4 py-24 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <m.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl text-foreground">
            You do not have a design problem. You have a quote-to-close problem.
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            If this sounds like your studio, SendQuote was built for you.
          </p>
        </m.div>
        <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-3">
          {pains.map((pain, i) => (
            <m.div
              key={pain.title}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08 }}
              className="rounded-2xl border border-border bg-muted/20 p-6"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted/30 text-primary">
                <pain.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-semibold text-foreground">{pain.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{pain.description}</p>
            </m.div>
          ))}
        </div>
      </div>
    </section>
  );
}
