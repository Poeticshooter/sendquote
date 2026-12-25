import type { Metadata } from "next";
import { Navbar } from "@/components/landing/navbar";
import { FeaturesGrid } from "@/components/landing/features-grid";
import { Footer } from "@/components/landing/footer";

export const metadata: Metadata = {
  title: "Features: Interior BOQ, WhatsApp Deal Room, E-Sign & UPI Advance",
  description:
    "SendQuote features for interior studios: room-wise BOQ with Pune rate ranges, Excel CSV import, AI BOQ drafting, optional item toggling, WhatsApp sharing with day 1/3/7 follow-ups, e-signature, UPI advance collection and GST invoices.",
  openGraph: {
    title: "Features: Interior BOQ, WhatsApp Deal Room, E-Sign & UPI Advance",
    description:
      "Room-wise interior BOQ, WhatsApp deal room, option toggling, e-sign, UPI advance and GST invoices for design-and-build studios.",
    url: "https://sendquote.in/features",
    siteName: "SendQuote",
    locale: "en_IN",
    type: "website",
    images: [{ url: "https://sendquote.in/og-image.webp", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Features: Interior BOQ, WhatsApp Deal Room, E-Sign & UPI Advance",
    description:
      "Send a signed, advance-paid interior quote on WhatsApp today. Built for owner-operated studios.",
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
            From room-wise BOQ to signed, advance-paid quote — everything a studio needs to close, on one WhatsApp link.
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
                <li>• <strong>WhatsApp:</strong> one-tap wa.me share links plus day 1/3/7 follow-up message templates from your own number. The WhatsApp Business API module is built and env-gated; automatic sending turns on once the API account is configured.</li>
                <li>• <strong>Accounting:</strong> GST invoices are generated on acceptance; GSTR filing, e-invoice IRN and ledgers stay with Tally/Zoho/your CA.</li>
              </ul>
            </div>
            <div>
              <h2 className="text-2xl font-semibold">Built for owner-operated interior studios</h2>
              <p className="mt-3 text-muted-foreground leading-relaxed">
                Design-and-build studios of 2–15 people who quote BOQs in Excel and chase
                clients on WhatsApp — starting in Pune East. Not accounting software, not a
                lead marketplace. Start free with 3 active deal rooms; Pro is ₹999/mo per
                workspace with 3 seats included, and the first 50 Pune studios lock Pro at
                ₹499/mo for 12 months with free rate-card setup.
              </p>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
