import type { Metadata } from "next";
import { Navbar } from "@/components/landing/navbar";
import { PricingTable } from "@/components/landing/pricing-table";
import { CTASection } from "@/components/landing/cta-section";
import { Footer } from "@/components/landing/footer";
import { PLANS, PUBLIC_PLANS, BRAND } from "@/lib/plans";

// Prices/limits come from src/lib/plans.ts — never hard-code them here.
const growth = PLANS.growth;
const pro = PLANS.pro;

export const metadata: Metadata = {
  title: `Pricing: Starter Free, Growth ₹${growth.monthlyInr}/mo, Pro ₹${pro.monthlyInr}/mo`,
  description: `SendQuote pricing for Indian businesses — Starter is free (5 quotes + 5 AI generations/month, 1 seat). Growth at ₹${growth.monthlyInr}/mo (₹${growth.annualInr.toLocaleString("en-IN")}/yr, 5 seats) adds unlimited quotes/AI, CRM sync and buyer chat. Pro ₹${pro.monthlyInr}/mo (20 seats). Per workspace, not per seat. Cancel anytime.`,
  openGraph: {
    title: `Pricing: Starter Free, Growth ₹${growth.monthlyInr}/mo, Pro ₹${pro.monthlyInr}/mo | ${BRAND.name}`,
    description: `Start free with 5 quotes + 5 AI generations/month. Growth at ₹${growth.monthlyInr}/mo includes unlimited AI generation, e-signatures, CRM sync, and buyer chat.`,
  },
};

const reviewSchema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Product",
      name: "SendQuote",
      description: "AI-powered quoting and revenue workflow platform",
      brand: { "@type": "Brand", name: "SendQuote" },
      offers: {
        "@type": "AggregateOffer",
        priceCurrency: "INR",
        lowPrice: 0,
        highPrice: pro.monthlyInr,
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
      name: "How to Create a Quote with SendQuote",
      description: "Create and send a professional quote in 4 simple steps.",
      step: [
        { "@type": "HowToStep", name: "Describe", text: "Describe your project briefly to AI" },
        { "@type": "HowToStep", name: "Review", text: "AI generates line items and pricing. Review and adjust." },
        { "@type": "HowToStep", name: "Send", text: "Share an interactive quote link with your client" },
        { "@type": "HowToStep", name: "Close", text: "Client signs and pays — deal closed in minutes" },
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
          <p className="mt-4 text-lg text-muted-foreground">Start free. Upgrade as you grow. Per workspace, seats included — no per-seat surprises.</p>
        </div>
        <PricingTable />
        <CTASection />
      </main>
      <Footer />
    </>
  );
}
