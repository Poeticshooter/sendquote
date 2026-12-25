import type { Metadata } from "next";
import { Navbar } from "@/components/landing/navbar";
import { Footer } from "@/components/landing/footer";

export const metadata: Metadata = {
  title: "About SendQuote: AI-Powered Quoting & Invoicing for Indian SMBs",
  description:
    "SendQuote is an AI-powered quoting and revenue workflow platform built for Indian small and medium businesses. Draft GST-ready quotes with AI in about a minute, send interactive deal rooms, collect e-signatures, and get paid faster.",
  openGraph: {
    title: "About SendQuote — The Fastest Path from Conversation to Contract",
    description:
      "SendQuote helps Indian agencies and service businesses draft GST-ready quotes with AI, send interactive deal rooms, collect e-signatures, and accept Razorpay payments — all in one platform.",
    url: "https://sendquote.in/about",
    siteName: "SendQuote",
    locale: "en_IN",
    type: "website",
    images: [{ url: "https://sendquote.in/og-image.webp", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "About SendQuote — AI-Powered Quoting for Indian Businesses",
    description:
      "SendQuote is the revenue workflow platform built for Indian SMBs. Create GST-ready quotes with AI, send deal rooms, collect e-signatures, and accept payments.",
  },
  alternates: { canonical: "https://sendquote.in/about" },
};

export default function AboutPage() {
  return (
    <>
      <Navbar />
      <main className="px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl">
          <h1 className="text-4xl font-bold tracking-tight">About SendQuote</h1>
          <p className="mt-4 text-lg text-muted-foreground">
            AI-Powered Quoting for Indian Businesses. From conversation to contract — quote, sign and get paid from one link.
          </p>

          <div className="mt-12 space-y-8">
            <section>
              <h2 className="text-2xl font-semibold">What is SendQuote?</h2>
              <p className="mt-3 text-muted-foreground leading-relaxed">
                SendQuote is a proposal-to-payment tool for Indian agencies, IT/consulting firms,
                interior designers and other B2B service businesses. Describe a job and AI drafts a
                GST-ready quote; your client reviews, negotiates, e-signs and pays from one
                interactive deal-room link. It is deliberately not accounting, inventory or
                GSTR-filing software — it sits in front of tools like Tally/Zoho, where the
                deal is actually won or lost.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold">The Problem</h2>
              <p className="mt-3 text-muted-foreground leading-relaxed">
                Indian SMBs lose deals every day because creating professional quotes takes too long,
                sending them is cumbersome, and tracking client responses is impossible with email attachments.
                Existing tools are either too complex (ERP systems) or not India-specific (global SaaS
                that doesn&apos;t understand GST, UPI, or WhatsApp-based business communication).
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold">The Solution</h2>
              <p className="mt-3 text-muted-foreground leading-relaxed">
                SendQuote brings together AI-powered quote generation, GST-ready invoicing, interactive
                deal rooms with e-signature, Razorpay payment integration, buyer intent tracking, and
                CRM sync into one seamless workflow. From describing a project to getting paid, the
                entire process takes minutes instead of days.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold">Key Features</h2>
              <ul className="mt-3 space-y-2 text-muted-foreground">
                <li>• <strong>AI Quote Generation</strong> — Describe your project, get draft line items, pricing and terms to review (5 free generations/month on Free)</li>
                <li>• <strong>Interactive Deal Rooms</strong> — Clients can view, negotiate, sign, and pay in one page</li>
                <li>• <strong>GST-Compliant Invoicing</strong> — Auto-generated invoices with CGST/SGST/IGST split on acceptance</li>
                <li>• <strong>E-Signature Collection</strong> — Electronic signature capture built into the quote flow (for high-value contracts, take legal advice on execution formalities)</li>
                <li>• <strong>Razorpay Payments</strong> — Accept UPI, credit cards, and net banking</li>
                <li>• <strong>Buyer Intent Tracking</strong> — See when clients open, view, and engage with quotes</li>
                <li>• <strong>CRM Integration</strong> — Sync with HubSpot and Pipedrive on paid plans (Salesforce is on the roadmap, not live)</li>
                <li>• <strong>Team Collaboration</strong> — Approval workflows and shared deal rooms</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-semibold">Who It&apos;s For</h2>
              <p className="mt-3 text-muted-foreground leading-relaxed">
                Digital/IT agencies, consultants, interior designers and fit-out firms, and B2B
                service businesses sending 10+ proposals a month. If you mainly need stock,
                ledgers or GSTR filing, an accounting tool will serve you better — SendQuote
                is for winning and closing the deal before the invoice.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold">Where We Are, Honestly</h2>
              <p className="mt-3 text-muted-foreground leading-relaxed">
                SendQuote is early. We don&apos;t yet publish customer logos, testimonials or
                outcome statistics, because we won&apos;t invent them. We are running pilots
                with Indian service businesses and will publish measured results — with
                sources and dates — when we have them. Until then, judge us on the product:
                the Free plan includes 3 active deal rooms and 5 AI generations a month.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold">Who&apos;s Behind SendQuote</h2>
              <p className="mt-3 text-muted-foreground leading-relaxed">
                {/* TODO(owner): replace with founder name, background and photo. */}
                Founder and company details are being added here. In the meantime, a real
                person reads every email at{" "}
                <a href="mailto:support@sendquote.in" className="text-primary hover:underline">support@sendquote.in</a>.
              </p>
              <p className="mt-3 text-muted-foreground leading-relaxed">
                {/* TODO(owner): legal entity name, registered address, GSTIN (if any). */}
                Legal entity and registered address: to be published here.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold">Support</h2>
              <p className="mt-3 text-muted-foreground leading-relaxed">
                Email{" "}
                <a href="mailto:support@sendquote.in" className="text-primary hover:underline">support@sendquote.in</a>{" "}
                for product help or{" "}
                <a href="mailto:sales@sendquote.in" className="text-primary hover:underline">sales@sendquote.in</a>{" "}
                for plan questions. {/* TODO(owner): publish support hours + response-time target. */}
                Support hours and response-time targets will be published here once set —
                we&apos;d rather promise nothing than a number we can&apos;t keep.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-semibold">Our Mission</h2>
              <p className="mt-3 text-muted-foreground leading-relaxed">
                Every Indian small business deserves the same sales tools that large enterprises use.
                SendQuote makes enterprise-grade quoting, invoicing, and revenue workflow accessible
                to every SMB — at a price they can afford, with the India-specific features they need.
              </p>
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
