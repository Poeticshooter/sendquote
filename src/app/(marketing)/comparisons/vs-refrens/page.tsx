import type { Metadata } from "next";
import { ComparisonPage } from "../comparison-page";

export const metadata: Metadata = {
  title: "SendQuote vs Refrens",
  description:
    "Honest comparison: SendQuote (AI proposal-to-payment deal rooms) vs Refrens (Indian invoicing/accounting). Pricing, GST, e-sign, negotiation and where each wins.",
};

export default function VsRefrensPage() {
  return (
    <ComparisonPage
      data={{
        competitor: "Refrens",
        intro:
          "Refrens is the closest Indian alternative — strong on invoicing and accounting for freelancers and small businesses. SendQuote is built for the step before the invoice: drafting, negotiating and closing the proposal.",
        verdict:
          "If your pain is GST invoicing, expenses and books, Refrens is the more complete tool today. If your pain is slow proposals, silent PDFs and chasing clients on WhatsApp, SendQuote's AI drafting, deal-room negotiation, buyer tracking and sign-and-pay link are built for exactly that. Many teams would use SendQuote in front and an accounting tool behind it.",
        rows: [
          ["AI quote drafting from a description", true, false, "SendQuote free plan includes 5 AI generations/month"],
          ["Interactive deal room (negotiate in the quote)", true, false],
          ["Buyer view tracking", true, true],
          ["E-signature in the quote flow", true, true],
          ["GST quotes & invoices (CGST/SGST/IGST)", true, true],
          ["Razorpay / UPI payment collection", true, true],
          ["Full accounting, expenses & ledgers", false, true, "Refrens wins — SendQuote is not accounting software"],
          ["GSTR reports / filing support", false, true, "Keep your CA/accounting tool for filing"],
          ["CRM sync (HubSpot/Pipedrive)", true, false, "SendQuote paid plans"],
          ["Free plan", true, false, "Free: 3 active deal rooms + 5 AI generations/month"],
        ],
        competitorPricing: [
          { plan: "Essential (approx.)", price: "~₹5,900/yr", features: "Invoicing/accounting for small businesses — verify current price on refrens.com" },
        ],
        chooseThem: [
          "You need accounting, expense tracking and GST reports in one tool",
          "You send simple invoices more than negotiated proposals",
          "You want a mature, widely used Indian invoicing product",
        ],
        chooseUs: [
          "Proposals take hours and clients go silent after a PDF",
          "You negotiate scope/price before closing (agencies, interiors, IT)",
          "You want AI drafting plus sign-and-pay in one link",
          "You want to start free and pay ₹999/mo only when deal-room volume grows",
        ],
        faqs: [
          { q: "Is SendQuote a Refrens replacement?", a: "Not for accounting. SendQuote replaces the proposal workflow (draft → negotiate → sign → pay → GST invoice). For ledgers, expenses and GSTR filing, keep Refrens/Zoho/Tally or your CA." },
          { q: "Which is cheaper?", a: "SendQuote Free covers 3 active deal rooms; Pro is ₹999/mo or ₹9,588/yr per studio workspace with 3 seats. Refrens Essential was around ₹5,900/yr when checked in December 2026 — verify current pricing on their site." },
        ],
      }}
    />
  );
}
