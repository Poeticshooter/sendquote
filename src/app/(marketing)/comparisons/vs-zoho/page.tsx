import type { Metadata } from "next";
import { ComparisonPage } from "../comparison-page";

export const metadata: Metadata = {
  title: "SendQuote vs Zoho Invoice / Zoho Books",
  description:
    "Honest comparison: SendQuote (AI proposal-to-payment) vs Zoho Invoice/Books (full accounting). Where Zoho wins, where a deal room wins, and pricing.",
};

export default function VsZohoPage() {
  return (
    <ComparisonPage
      data={{
        competitor: "Zoho",
        intro:
          "Zoho Invoice and Zoho Books are mature, full-featured accounting products. SendQuote does one job — proposal to payment — and deliberately does not try to be your books.",
        verdict:
          "For accounting depth, GST compliance workflows, inventory and a huge app ecosystem, Zoho wins and it is not close. SendQuote wins when the bottleneck is winning the work: AI-drafted proposals, a negotiation deal room, buyer-intent tracking and sign-and-pay in one link, at a flat per-workspace price. The honest setup for many firms is SendQuote in front, Zoho/Tally behind.",
        rows: [
          ["AI quote drafting from a description", true, false, "SendQuote free plan includes 5 AI generations/month"],
          ["Interactive deal room (negotiate in the quote)", true, false],
          ["Buyer view tracking", true, true],
          ["E-signature in the quote flow", true, true],
          ["GST quotes & invoices (CGST/SGST/IGST)", true, true],
          ["Full accounting, inventory & ledgers", false, true, "Zoho Books wins — SendQuote is not accounting software"],
          ["GSTR filing workflows / e-invoicing", false, true, "Use Zoho/your CA for compliance filing"],
          ["CRM sync (HubSpot/Pipedrive)", true, true, "Zoho has its own CRM ecosystem"],
          ["Flat per-workspace pricing (seats included)", true, false, "Pro ₹999/mo includes 3 seats"],
          ["Free plan", true, true, "Zoho Invoice free tier; SendQuote Free with interior BOQ + AI"],
        ],
        competitorPricing: [
          { plan: "Invoice (free tier)", price: "₹0", features: "Free invoicing tier with annual invoice limits — verify on zoho.com" },
          { plan: "Books (approx.)", price: "~₹749/mo", features: "Full accounting, typically per-user pricing — verify on zoho.com" },
        ],
        chooseThem: [
          "You need complete books, inventory, GST filing and reports",
          "You already run Zoho CRM/Books and want one ecosystem",
          "Your quotes are simple and rarely negotiated",
        ],
        chooseUs: [
          "Deals stall between sending a PDF and hearing back",
          "You negotiate scope and price on most proposals",
          "You want AI drafting and sign-and-pay without per-seat accounting pricing",
          "You want a free plan that includes the AI feature, not just invoicing",
        ],
        faqs: [
          { q: "Can SendQuote replace Zoho Books?", a: "No — and we won't pretend otherwise. SendQuote handles proposal → negotiation → e-sign → payment → GST invoice. Books, inventory and GSTR filing still belong in Zoho/Tally with your CA." },
          { q: "Which is cheaper for a small team?", a: "SendQuote Pro is ₹999/mo (₹9,588/yr) per studio workspace with 3 seats included. Zoho Books was around ₹749/mo when checked in December 2026, typically per user — verify current pricing on zoho.com. Zoho Invoice also has a free tier if invoicing is all you need." },
        ],
      }}
    />
  );
}
