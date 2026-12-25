import type { Metadata } from "next";
import { Navbar } from "@/components/landing/navbar";
import { Footer } from "@/components/landing/footer";
import { PLANS, FOUNDING_OFFER, formatInr, ANNUAL_SAVING_LABEL, annualPerMonthInr } from "@/lib/plans";

export const metadata: Metadata = {
  title: "FAQ: Interior Quotation Software, BOQ, WhatsApp Quotes & Pricing",
  description:
    "Answers for interior studio owners: room-wise BOQ, Excel import, WhatsApp deal rooms, e-sign, UPI advance, GST invoices, founding offer and pricing.",
  openGraph: {
    title: "FAQ: GST Invoicing, AI Quotes & Pricing Questions Answered",
    description: "SendQuote FAQ for interior studios — free plan (3 active deal rooms), BOQ import, WhatsApp follow-ups, e-sign, UPI advance and pricing.",
    url: "https://sendquote.in/faq",
    siteName: "SendQuote",
    locale: "en_IN",
    type: "website",
    images: [{ url: "https://sendquote.in/og-image.webp", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "FAQ: Interior Quotation Software & Pricing",
    description: "Room-wise BOQ, WhatsApp deal room, e-sign and UPI advance for design-and-build studios.",
  },
  alternates: { canonical: "https://sendquote.in/faq" },
};

// Prices/limits from src/lib/plans.ts. Only claim integrations that
// exist in code: Razorpay payments; HubSpot + Pipedrive CRM sync.
// (No Stripe, no Salesforce — see README roadmap.)
const faqs = [
  { q: "What is SendQuote?", a: "SendQuote is a quote-to-close system for owner-operated interior design-and-build studios: build a room-wise BOQ from your rate card (or import your Excel), send one WhatsApp link, and the client toggles options, e-signs and pays the booking advance on it. It is not a lead marketplace." },
  { q: "Who is SendQuote for?", a: "Owner-operated interior design-and-build studios of 2–15 people, starting in Pune East (Wagholi, Kharadi, Hadapsar, Viman Nagar). It is not accounting software — keep Tally/Zoho/your CA for books and GSTR filing; SendQuote owns BOQ to signed, advance-paid quote." },
  { q: "How does the interior BOQ work?", a: "Start from the room-wise template (living, kitchen, bedrooms, bathrooms, false ceiling, electrical, painting) with indicative Pune rate ranges, import your Excel BOQ as CSV, or describe the job and let AI draft it. You edit every rate to your studio rate card before sending — template rates are starting points, never a client promise." },
  { q: "Can I import my existing Excel BOQ?", a: "Yes. In Excel use Save As → CSV, then import the file in the quote editor (description, quantity, rate; room and unit columns are understood too). Native .xlsx upload is not supported yet — CSV is the honest current path. Or take the done-for-you setup and we load your rate card with you." },
  { q: "Is there a free plan?", a: `Yes. Free covers ${PLANS.free.activeDealRooms} active deal rooms and ${PLANS.free.aiGenerationsPerMonth} AI generations/month, ${PLANS.free.seatsIncluded} seat, interior BOQ template, e-signature, client view tracking and Razorpay payments. No credit card required.` },
  { q: "How much do paid plans cost, and how many seats are included?", a: `Pro is ${formatInr(PLANS.pro.monthlyInr)}/month or ${formatInr(annualPerMonthInr(PLANS.pro))}/month billed annually (${formatInr(PLANS.pro.annualInr)}/year) with ${PLANS.pro.seatsIncluded} seats included. Studio is ${formatInr(PLANS.studio.monthlyInr)}/month or ${formatInr(annualPerMonthInr(PLANS.studio))}/month billed annually with ${PLANS.studio.seatsIncluded} seats and approval workflows. Prices are per studio workspace, not per seat.` },
  { q: "What is the founding offer?", a: `The first ${FOUNDING_OFFER.studioCap} Pune studios get Pro at ${formatInr(FOUNDING_OFFER.monthlyInr)}/month locked for ${FOUNDING_OFFER.lockMonths} months plus free rate-card setup (normally ${formatInr(FOUNDING_OFFER.setupFeeInr)}). Claim it via the free demo at /demo — founding pricing is applied by us after a quick call, not at self-serve checkout.` },
  { q: "Is GST included in the price? Is there a free trial of paid plans?", a: "All prices are in INR and GST, if applicable, is shown at checkout before you pay. There is no separate trial of paid plans — the Free plan (3 active deal rooms) is how you evaluate SendQuote, and you can upgrade or cancel anytime." },
  { q: "Do you offer discounts for annual billing?", a: `Yes — ${ANNUAL_SAVING_LABEL.toLowerCase()}. Pro annual is ${formatInr(PLANS.pro.annualInr)}/year; Studio annual is ${formatInr(PLANS.studio.annualInr)}/year. Monthly billing stays available; no annual lock-in is required.` },
  { q: "Can I collect the booking advance inside the quote?", a: "Yes, via Razorpay — clients e-sign and pay the advance by UPI, card or net banking from the deal-room link. A GST invoice is generated on acceptance. Stripe is not supported." },
  { q: "Which CRMs do you integrate with?", a: "HubSpot and Pipedrive. Salesforce is on the roadmap, not available today — we will not claim it until it ships." },
  { q: "Does SendQuote send WhatsApp messages automatically?", a: "Today you share the quote link and day 1/3/7 follow-up messages on WhatsApp with one tap from your own number (wa.me links with ready copy — no API cost, no ban risk). The WhatsApp Business API module is built and env-gated; automatic sending turns on once the API account is configured. We will not claim automation that is not live." },
  { q: "Can clients change scope inside the quote?", a: "Clients can toggle optional add-on lines to preview their total, chat in the deal room (paid plans), and request changes in writing. If their selection differs from the quote total, the studio confirms a revised quote before signing so the signed total matches." },
  { q: "Do you support GST invoices?", a: "Yes. GST rates with CGST/SGST/IGST split are built into quotes, and a GST invoice is generated on acceptance. SendQuote does not file GSTR returns or generate e-invoice IRNs — your accounting tool/CA still handles compliance filing." },
  { q: "How secure is my data?", a: "Data is encrypted in transit (TLS), access is controlled per workspace, and payments run through Razorpay rather than our servers. We do not claim SOC 2 or similar certifications we have not completed." },
  { q: "What happens when I exceed my plan limit?", a: "On Free, accepted/expired/lost quotes free up an active deal-room slot; AI generations reset monthly. Upgrade from Settings for unlimited deal rooms — existing quotes stay accessible either way." },
  { q: "Can I cancel anytime?", a: "Yes. Cancel from Settings with no lock-in contract; you keep paid access until the end of the billing period." },
];

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
};

export default function FAQPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <Navbar />
      <main className="px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Frequently Asked Questions</h1>
          <p className="mt-3 text-muted-foreground">Everything you need to know about SendQuote.</p>
          <div className="mt-10 space-y-6">
            {faqs.map((faq, i) => (
              <div key={i} className="rounded-xl border bg-card p-6">
                <h2 className="font-semibold text-base">{faq.q}</h2>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
