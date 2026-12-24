import type { Metadata } from "next";
import { ComparisonPage } from "../comparison-page";

export const metadata: Metadata = {
  title: "SendQuote vs WhatsApp + Excel + PDF",
  description:
    "The real incumbent is free: Excel quote, PDF on WhatsApp, UPI QR. Honest comparison of what SendQuote adds — tracking, negotiation, e-sign, GST invoice — and when free is enough.",
};

export default function VsWhatsAppExcelPage() {
  return (
    <ComparisonPage
      data={{
        competitor: "WhatsApp + Excel",
        intro:
          "Most Indian service businesses quote like this today: build it in Excel, export a PDF, send it on WhatsApp, chase for a reply, share a UPI QR. It is free and familiar — and completely untracked.",
        verdict:
          "If you send two quotes a month to people who already trust you, WhatsApp + Excel is genuinely enough and you should not pay anyone. SendQuote earns its ₹499/mo when volume and negotiation grow: you see when the client opens the quote, they counter-offer inside the link instead of a chat thread, sign and pay in the same place, and a GST invoice is generated on acceptance. Start on the free plan and only upgrade if that saves you real follow-up time.",
        rows: [
          ["Price", false, true, "WhatsApp + Excel is free. SendQuote Starter is free; Growth ₹499/mo"],
          ["AI drafting of line items & terms", true, false, "5 free AI generations/month on Starter"],
          ["Know when the client opens your quote", true, false, "No read-receipt guessing from blue ticks"],
          ["Negotiation inside the quote", true, false, "Counter-offers in the deal room, not scattered chat"],
          ["E-signature in the same link", true, false],
          ["Payment in the same link (Razorpay/UPI)", true, false, "UPI QR works too — it just is not attached to the quote"],
          ["GST invoice generated on acceptance", true, false, "CGST/SGST/IGST split built in"],
          ["Works with zero setup / learning curve", false, true, "Excel + WhatsApp needs no signup"],
          ["Quote history, versions & analytics", true, false],
          ["Share on WhatsApp", true, true, "SendQuote links share via wa.me; no WhatsApp API automation yet"],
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
          "You send 10+ proposals a month and follow-ups eat your week",
          "Clients go silent and you cannot tell if they even opened the PDF",
          "Scope/price negotiation happens on most deals",
          "You want sign + payment + GST invoice without five separate tools",
        ],
        faqs: [
          { q: "Why pay when WhatsApp and Excel are free?", a: "You should not — until the free stack costs you deals or hours. SendQuote Starter is also free (5 quotes + 5 AI generations/month), so test whether tracking and in-quote negotiation help before paying ₹499/mo for Growth." },
          { q: "Does SendQuote replace WhatsApp?", a: "No. You still share the quote link on WhatsApp (one-tap wa.me share). Automated WhatsApp Business API messaging is not available yet — anyone claiming otherwise for SendQuote today is overselling." },
        ],
      }}
    />
  );
}
