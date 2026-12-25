"use client";

import { m } from "@/components/shared/motion-client";
import Link from "next/link";
import { PLANS, FOUNDING_OFFER, formatInr, annualPerMonthInr } from "@/lib/plans";

const faqs = [
  {
    q: "Who is SendQuote for?",
    a: "Owner-operated interior design-and-build studios of 2–15 people — starting in Pune East (Wagholi, Kharadi, Hadapsar, Viman Nagar). If you quote BOQs in Excel and chase clients on WhatsApp, this is built for your workflow. It is not a lead marketplace and does not sell homeowner leads.",
  },
  {
    q: "Do I have to retype my rate card?",
    a: "No. Import your existing Excel BOQ as CSV, start from the room-wise interior template with indicative Pune rate ranges, or take the done-for-you setup: we load your rates and rebuild your last quote with you. Setup is ₹2,999 one-time and free for founding studios.",
  },
  {
    q: "Does SendQuote send WhatsApp messages automatically?",
    a: "Today you share the quote link and day 1/3/7 follow-up messages on WhatsApp with one tap from your own number — no API cost, no ban risk. The WhatsApp Business API module is built and env-gated; automatic sending turns on once the API account is configured. We will not claim automation that is not live.",
  },
  {
    q: "How does the client sign and pay the advance?",
    a: "The client opens one link (no app, no login), reviews the room-wise BOQ, toggles optional add-ons to preview the total, e-signs, and pays the booking advance by UPI/card/net banking via Razorpay. A GST invoice is generated on acceptance.",
  },
  {
    q: "What does it cost?",
    a: `Free covers ${PLANS.free.activeDealRooms} active deal rooms. Pro is ${formatInr(PLANS.pro.monthlyInr)}/mo (${formatInr(annualPerMonthInr(PLANS.pro))}/mo billed annually) for unlimited deal rooms and ${PLANS.pro.seatsIncluded} seats. Studio is ${formatInr(PLANS.studio.monthlyInr)}/mo (${formatInr(annualPerMonthInr(PLANS.studio))}/mo annually) with ${PLANS.studio.seatsIncluded} seats and approvals. First ${FOUNDING_OFFER.studioCap} Pune studios: Pro at ${formatInr(FOUNDING_OFFER.monthlyInr)}/mo locked ${FOUNDING_OFFER.lockMonths} months + free rate-card setup.`,
  },
  {
    q: "Does it replace Tally or Zoho?",
    a: "No — and it should not. Your CA's accounting stays where it is. SendQuote owns the part before the invoice: BOQ, client approval, e-sign, advance collection and follow-up.",
  },
];

export function FaqSection() {
  return (
    <section className="border-t border-border px-4 py-24 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <m.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl text-foreground">
            Questions studio owners ask
          </h2>
        </m.div>
        <div className="mt-12 space-y-3">
          {faqs.map((faq, i) => (
            <m.details
              key={faq.q}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.05 }}
              className="group rounded-2xl border border-border bg-muted/20 px-5 py-4"
            >
              <summary className="cursor-pointer list-none font-semibold text-foreground marker:hidden">
                {faq.q}
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{faq.a}</p>
            </m.details>
          ))}
        </div>
        <p className="mt-8 text-center text-sm text-muted-foreground">
          More answers on the{" "}
          <Link href="/faq" className="text-primary hover:underline">FAQ page</Link>, or{" "}
          <Link href="/demo" className="text-primary hover:underline">get your last quote rebuilt free</Link>.
        </p>
      </div>
    </section>
  );
}
