import type { Metadata } from "next";
import { Navbar } from "@/components/landing/navbar";
import { Footer } from "@/components/landing/footer";
import { DemoForm } from "@/components/landing/demo-form";
import { FOUNDING_OFFER, PLANS, formatInr } from "@/lib/plans";
import { Check } from "lucide-react";

export const metadata: Metadata = {
  title: "Free Demo: Get Your Last Interior Quote Rebuilt Free",
  description:
    "Interior studio owners: send us your last Excel BOQ and we rebuild it as a SendQuote deal room with your rates — free. Founding offer for the first 50 Pune studios: Pro ₹499/mo locked 12 months + free rate-card setup.",
  alternates: { canonical: "https://sendquote.in/demo" },
  openGraph: {
    title: "Get your last interior quote rebuilt free | SendQuote",
    description:
      "Room-wise BOQ, WhatsApp deal room, e-sign and UPI advance — rebuilt from your own Excel quote, free for interior studios.",
    url: "https://sendquote.in/demo",
    siteName: "SendQuote",
    locale: "en_IN",
    type: "website",
  },
};

const included = [
  "Your last Excel BOQ rebuilt as a room-wise SendQuote quote, with your rates",
  "A live deal-room link you can send to a real client on WhatsApp",
  "Your rate card loaded for the next quote (free for founding studios)",
  "Day 1/3/7 follow-up messages ready for that client",
  "No obligation: keep using the Free plan (3 active deal rooms) either way",
];

export default function DemoPage() {
  return (
    <>
      <Navbar />
      <main className="px-4 pb-24 pt-16 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-2">
          <div>
            <span className="inline-flex items-center rounded-full border border-primary/20 bg-primary/5 px-4 py-1.5 text-xs font-medium text-primary">
              {FOUNDING_OFFER.headline} · Pro {formatInr(FOUNDING_OFFER.monthlyInr)}/mo locked{" "}
              {FOUNDING_OFFER.lockMonths} months
            </span>
            <h1 className="mt-6 text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
              Get your last quote rebuilt free
            </h1>
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
              You bring the last BOQ you quoted in Excel. On a short WhatsApp/video
              call we rebuild it in SendQuote with your rates — and you send the
              client a link they can sign and pay the booking advance on.
            </p>
            <ul className="mt-8 space-y-3">
              {included.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm text-foreground/85">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <p className="mt-8 text-sm text-muted-foreground">
              After the demo, Pro is {formatInr(PLANS.pro.monthlyInr)}/mo
              (founding studios: {formatInr(FOUNDING_OFFER.monthlyInr)}/mo locked{" "}
              {FOUNDING_OFFER.lockMonths} months + free setup, normally{" "}
              {formatInr(FOUNDING_OFFER.setupFeeInr)}). Cancel anytime.
            </p>
          </div>
          <div className="rounded-3xl border border-border bg-muted/20 p-6 sm:p-8">
            <h2 className="text-xl font-bold text-foreground">Book your free rebuild</h2>
            <p className="mb-6 mt-1 text-sm text-muted-foreground">
              For interior design-and-build studio owners. We reply on WhatsApp.
            </p>
            <DemoForm />
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
