import type { Metadata } from "next";
import { Navbar } from "@/components/landing/navbar";
import { FeaturesGrid } from "@/components/landing/features-grid";
import { Footer } from "@/components/landing/footer";

export const metadata: Metadata = {
  title: "Features: AI Quoting, GST Invoices, Deal Rooms & e-Signature for Indian Businesses",
  description:
    "Explore SendQuote's AI-powered quoting features built for Indian SMBs: AI quote generator (60 seconds), interactive deal rooms, e-signature collection, GST-ready invoices, buyer intent tracking, CRM sync, approval workflows, and team collaboration. Everything you need to collect e-signatures and Razorpay payments from one link.",
  openGraph: {
    title: "Features: AI Quoting, GST Invoices, Deal Rooms & e-Signature for Indian Businesses",
    description:
      "AI-powered quoting (60 seconds), interactive deal rooms with e-signature, GST-compliant invoices, buyer intent tracking, CRM sync (HubSpot/Pipedrive), and team collaboration. Built for Indian businesses.",
    url: "https://sendquote.in/features",
    siteName: "SendQuote",
    locale: "en_IN",
    type: "website",
    images: [{ url: "https://sendquote.in/og-image.webp", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Features: AI Quoting, GST Invoices, Deal Rooms & e-Signature for Indian Businesses",
    description:
      "Draft GST-ready quotes with AI in about a minute with AI. Deal rooms, e-signature, Razorpay payments, buyer tracking, and CRM sync. Built for Indian SMBs.",
  },
  alternates: { canonical: "https://sendquote.in/features" },
};

export default function FeaturesPage() {
  return (
    <>
      <Navbar />
      <main>
        <div className="px-4 pt-20 pb-8 text-center">
          <h1 className="text-4xl font-bold tracking-tight text-foreground">Features</h1>
          <p className="mt-4 text-lg text-muted-foreground max-w-xl mx-auto">
            Everything you need to collect e-signatures and Razorpay payments from one link — from AI quote generation to e-signature.
          </p>
        </div>
        <FeaturesGrid />
        <section className="px-4 pb-24">
          <div className="mx-auto max-w-3xl space-y-8">
            <div>
              <h2 className="text-2xl font-semibold">Integrations — what exists today</h2>
              <ul className="mt-3 space-y-2 text-muted-foreground">
                <li>• <strong>Payments:</strong> Razorpay (UPI, cards, net banking). Stripe is not supported.</li>
                <li>• <strong>CRM:</strong> HubSpot and Pipedrive sync on paid plans. Salesforce is on the roadmap, not live.</li>
                <li>• <strong>WhatsApp:</strong> one-tap wa.me share links for quotes/invoices. Automated WhatsApp Business API messaging is not available yet.</li>
                <li>• <strong>Accounting:</strong> GST invoices are generated on acceptance; GSTR filing, e-invoice IRN and ledgers stay with Tally/Zoho/your CA.</li>
              </ul>
            </div>
            <div>
              <h2 className="text-2xl font-semibold">Built for proposal-heavy teams</h2>
              <p className="mt-3 text-muted-foreground leading-relaxed">
                Agencies, IT/consulting firms and interior designers who negotiate scope and
                price before closing — not a replacement for accounting software. Start free
                with 5 quotes and 5 AI generations a month; Growth is ₹499/mo per workspace
                with 5 seats included.
              </p>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
