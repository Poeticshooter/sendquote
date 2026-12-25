import type { Metadata } from "next";
import { Navbar } from "@/components/landing/navbar";
import { PricingTable } from "@/components/landing/pricing-table";
import { CTASection } from "@/components/landing/cta-section";
import { Footer } from "@/components/landing/footer";
import { PLANS, PUBLIC_PLANS, BRAND } from "@/lib/plans";

// Prices/limits come from src/lib/plans.ts — never hard-code them here.
const pro = PLANS.pro;
const studio = PLANS.studio;

export const metadata: Metadata = {
  title: `Pricing: Free, Pro ₹${pro.monthlyInr}/mo, Studio ₹${studio.monthlyInr}/mo for Interior Studios`,
  description: `Interior quotation software pricing — Free covers 3 active deal rooms. Pro ₹${pro.monthlyInr}/mo (₹${pro.annualInr.toLocaleString("en-IN")}/yr, 3 seats) for unlimited deal rooms. Studio ₹${studio.monthlyInr}/mo (10 seats, approvals). Founding offer for first 50 Pune studios: Pro ₹499/mo locked 12 months + free rate-card setup.`,
  openGraph: {
    title: `Pricing: Free, Pro ₹${pro.monthlyInr}/mo, Studio ₹${studio.monthlyInr}/mo | ${BRAND.name}`,
    description: `Start free with 3 active deal rooms. Pro at ₹${pro.monthlyInr}/mo includes unlimited deal rooms, room-wise BOQ, e-sign and UPI advance collection.`,
  },
};

const reviewSchema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Product",
      name: "SendQuote",
      description: "Interior quotation software for design-and-build studios",
      brand: { "@type": "Brand", name: "SendQuote" },
      offers: {
        "@type": "AggregateOffer",
        priceCurrency: "INR",
        lowPrice: 0,
        highPrice: studio.monthlyInr,
        offerCount: PUBLIC_PLANS.length,
        offers: PUBLIC_PLANS.flatMap((plan) => [
          { "@type": "Offer", name: `${plan.name} (monthly)`, price: plan.monthlyInr, priceCurrency: "INR" },
          ...(plan.annualInr
            ? [{ "@type": "Offer", name: `${plan.name} (annual)`, price: plan.annualInr, priceCurrency: "INR" }]
            : []),
        ]),
      },
    },
    {
      "@type": "HowTo",
      name: "How to Send an Interior Quote with SendQuote",
      description: "Create and send a professional quote in 4 simple steps.",
      step: [
        { "@type": "HowToStep", name: "Build BOQ", text: "Build a room-wise BOQ from your rate card, Excel CSV import, or AI drafting" },
        { "@type": "HowToStep", name: "Review", text: "Review rates and optional add-on lines before sending" },
        { "@type": "HowToStep", name: "Send", text: "Share the deal-room link on WhatsApp" },
        { "@type": "HowToStep", name: "Close", text: "Client e-signs and pays the UPI booking advance on the same link" },
      ],
    },
  ],
};

export default function PricingPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(reviewSchema) }} />
      <Navbar />
      <main>
        <div className="px-4 pt-16 pb-8 text-center">
          <h1 className="text-4xl font-bold tracking-tight">Pricing</h1>
          <p className="mt-4 text-lg text-muted-foreground">For interior design-and-build studios. Per workspace, seats included — monthly billing, no annual lock-in required.</p>
        </div>
        <PricingTable />
        <CTASection />
      </main>
      <Footer />
    </>
  );
}
