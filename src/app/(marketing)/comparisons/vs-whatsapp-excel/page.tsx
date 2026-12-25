import type { Metadata } from "next";
import { ComparisonPage } from "../comparison-page";

export const metadata: Metadata = {
  title: "SendQuote vs WhatsApp + Excel BOQ for Interior Studios",
  description:
    "The real incumbent is free: Excel BOQ, PDF on WhatsApp, UPI QR. Honest comparison of what SendQuote adds for interior studios — room-wise BOQ, view tracking, option toggling, e-sign, advance collection — and when free is enough.",
};

export default function VsWhatsAppExcelPage() {
  return (
    <ComparisonPage
      data={{
        competitor: "WhatsApp + Excel",
        intro:
          "Most interior studios quote like this today: build the BOQ in Excel, export a PDF, send it on WhatsApp, chase for a reply, share a UPI QR. It is free and familiar — and completely untracked.",
        verdict:
          "If you send two quotes a month to people who already trust you, WhatsApp + Excel is genuinely enough and you should not pay anyone. SendQuote Pro (₹999/mo) earns its price when volume and revisions grow: you see when the client opens the quote, they toggle optional items and request changes inside the link instead of a chat thread, e-sign and pay the booking advance in the same place, and a GST invoice is generated on acceptance. Start on the free plan and only upgrade if that saves you real follow-up time.",
        rows: [
          ["Price", false, true, "WhatsApp + Excel is free. SendQuote Free covers 3 active deal rooms; Pro ₹999/mo"],
          ["Room-wise BOQ + AI drafting", true, false, "Pune rate-range template, CSV import, 5 free AI generations/month"],
          ["Know when the client opens your quote", true, false, "No read-receipt guessing from blue ticks"],
          ["Option toggling + change requests", true, false, "Optional add-ons preview the total; changes captured in the deal room"],
          ["E-signature in the same link", true, false],
          ["Payment in the same link (Razorpay/UPI)", true, false, "UPI QR works too — it just is not attached to the quote"],
          ["GST invoice generated on acceptance", true, false, "CGST/SGST/IGST split built in"],
          ["Works with zero setup / learning curve", false, true, "Excel + WhatsApp needs no signup"],
          ["Quote history, versions & analytics", true, false],
          ["Share on WhatsApp", true, true, "One-tap wa.me share + day 1/3/7 follow-up templates; API auto-send env-gated, not live yet"],
        ],
        competitorPricing: [
          { plan: "DIY stack", price: "₹0", features: "Excel/Sheets + PDF + WhatsApp + UPI QR — your time is the cost" },
        ],
        chooseThem: [
          "You send a couple of quotes a month to known clients",
          "Every deal is bespoke and negotiated face-to-face anyway",
          "You have a spreadsheet system that already works for you",
        ],
        chooseUs: [
          "You send 6+ interior quotes a month and follow-ups eat your week",
          "Clients go silent and you cannot tell if they even opened the PDF",
          "Scope/price negotiation happens on most deals",
          "You want sign + payment + GST invoice without five separate tools",
        ],
        faqs: [
          { q: "Why pay when WhatsApp and Excel are free?", a: "You should not — until the free stack costs you projects or hours. SendQuote Free covers 3 active deal rooms, so test whether view tracking, option toggling and follow-ups help before paying ₹999/mo for Pro." },
          { q: "Does SendQuote replace WhatsApp?", a: "No. You still share the quote link and follow-ups on WhatsApp from your own number (one-tap wa.me). The WhatsApp Business API module is built and env-gated; automatic sending is not live until the API account is configured — anyone claiming otherwise today is overselling." },
        ],
      }}
    />
  );
}
