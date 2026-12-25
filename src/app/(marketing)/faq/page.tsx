import type { Metadata } from "next";
import { Navbar } from "@/components/landing/navbar";
import { Footer } from "@/components/landing/footer";
import { PLANS, formatInr, ANNUAL_SAVING_LABEL } from "@/lib/plans";

export const metadata: Metadata = {
  title: "FAQ: GST Invoicing, AI Quotes & Pricing Questions Answered",
  description:
    "All your questions about SendQuote's AI-powered quoting platform answered: GST invoices, free plan limits, pricing, e-signatures, payment integration, data security, and team collaboration for Indian businesses.",
  openGraph: {
    title: "FAQ: GST Invoicing, AI Quotes & Pricing Questions Answered",
    description: "Get answers about SendQuote — free Starter plan (5 quotes + 5 AI generations/mo), GST invoices, e-signatures, Razorpay payments, seats and pricing.",
    url: "https://sendquote.in/faq",
    siteName: "SendQuote",
    locale: "en_IN",
    type: "website",
    images: [{ url: "https://sendquote.in/og-image.webp", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "FAQ: GST Invoicing, AI Quotes & Pricing Questions Answered",
    description: "Free Starter includes 5 GST-ready quotes and 5 AI generations/month. E-signatures, buyer tracking, and Razorpay payments for Indian businesses.",
  },
  alternates: { canonical: "https://sendquote.in/faq" },
};

// Prices/limits from src/lib/plans.ts. Only claim integrations that
// exist in code: Razorpay payments; HubSpot + Pipedrive CRM sync.
// (No Stripe, no Salesforce — see README roadmap.)
const faqs = [
  { q: "What is SendQuote?", a: "SendQuote is AI-powered quoting for Indian businesses: describe a job, AI drafts a GST-ready quote, and your client reviews, negotiates, e-signs and pays from one interactive deal-room link — instead of a static PDF over email/WhatsApp." },
  { q: "Who is SendQuote for?", a: "Agencies, IT/consulting firms, interior designers and other B2B service businesses that send proposals regularly and negotiate before closing. It is not accounting/inventory software — keep Tally/Zoho/your CA for books and GSTR filing; SendQuote sits in front of them, from proposal to payment." },
  { q: "How does AI quote generation work?", a: "Describe your project briefly — AI drafts line items, pricing, terms and notes. You review and edit everything before sending; AI output is a draft, not a final quote." },
  { q: "Is there a free plan?", a: `Yes. Starter is free with ${PLANS.free.quotesPerMonth} quotes/month and ${PLANS.free.aiGenerationsPerMonth} AI quote generations/month, ${PLANS.free.seatsIncluded} seat, e-signature, buyer view tracking and Razorpay payments. No credit card required.` },
  { q: "How much do paid plans cost, and how many seats are included?", a: `Growth is ${formatInr(PLANS.growth.monthlyInr)}/month or ${formatInr(PLANS.growth.annualInr)}/year with ${PLANS.growth.seatsIncluded} seats included. Pro is ${formatInr(PLANS.pro.monthlyInr)}/month or ${formatInr(PLANS.pro.annualInr)}/year with ${PLANS.pro.seatsIncluded} seats included. Prices are per workspace, not per seat.` },
  { q: "Is GST included in the price? Is there a free trial of paid plans?", a: "All prices are in INR and GST, if applicable, is shown at checkout before you pay. There is no separate trial of paid plans — the free Starter plan is how you evaluate SendQuote, and you can upgrade or cancel anytime." },
  { q: "Do you offer discounts for annual billing?", a: `Yes. Annual billing is 10 × the monthly price — ${ANNUAL_SAVING_LABEL}. Growth annual is ${formatInr(PLANS.growth.annualInr)}/year; Pro annual is ${formatInr(PLANS.pro.annualInr)}/year.` },
  { q: "Can I accept payments inside the quote?", a: "Yes, via Razorpay — buyers can sign and pay by UPI, card or net banking from the deal-room link. Stripe is not supported." },
  { q: "Which CRMs do you integrate with?", a: "HubSpot and Pipedrive. Salesforce is on the roadmap, not available today — we will not claim it until it ships." },
  { q: "Does SendQuote send WhatsApp messages automatically?", a: "Not yet. You can share any quote/invoice link on WhatsApp with one tap (a wa.me share link with a pre-written message). Automated WhatsApp Business API messaging is not available today." },
  { q: "Can clients negotiate inside the quote?", a: "Yes, on paid plans the deal room lets clients request changes and counter-offer inside the quote page, and you see when they open it." },
  { q: "Do you support GST invoices?", a: "Yes. GST rates with CGST/SGST/IGST split are built into quotes, and a GST invoice is generated on acceptance. SendQuote does not file GSTR returns or generate e-invoice IRNs — your accounting tool/CA still handles compliance filing." },
  { q: "How secure is my data?", a: "Data is encrypted in transit (TLS), access is controlled per workspace, and payments run through Razorpay rather than our servers. We do not claim SOC 2 or similar certifications we have not completed." },
  { q: "What happens when I exceed my plan limit?", a: "Free-plan AI generations and quotes reset each month. If you hit a limit mid-month you can upgrade from Settings for immediate higher limits, or wait for the reset — your existing quotes stay accessible." },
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
