"use client";

import { m } from "@/components/shared/motion-client";
import { Zap, BarChart3, MessageSquare, Shield, Bot, FileText, Users, Clock, Sofa, IndianRupee } from "lucide-react";

const features = [
  { icon: Sofa, title: "Room-Wise Interior BOQ", description: "Living, kitchen, bedrooms, bathrooms, false ceiling, electrical, painting — with indicative Pune ₹/sq.ft rate ranges you replace with your own rate card." },
  { icon: FileText, title: "Excel BOQ Import (CSV)", description: "Already quote in Excel? Save as CSV and import your line items instead of retyping. Your rates come with you." },
  { icon: Bot, title: "AI BOQ Drafting", description: "Describe the job — \u201c2BHK in Kharadi, modular kitchen, wardrobes, false ceiling\u201d — and AI drafts room-wise line items and staged payment terms for your review." },
  { icon: MessageSquare, title: "WhatsApp Deal Room", description: "One link on WhatsApp: client toggles optional add-ons, asks questions in-quote, and requests changes in writing instead of a scattered chat thread." },
  { icon: Shield, title: "E-Signature", description: "Native signature collection on the quote link. No printing, no scanning, no \u201cwill sign and send tomorrow\u201d." },
  { icon: IndianRupee, title: "UPI Advance Collection", description: "Booking advance by UPI, cards or net banking via Razorpay on the same link. GST invoice auto-generated when the client accepts." },
  { icon: Zap, title: "Day 1/3/7 Follow-Ups", description: "View alerts tell you when the quote is opened; ready follow-up messages and reminders keep the deal warm without you remembering." },
  { icon: BarChart3, title: "Pipeline & Win/Loss", description: "See every active deal room, who viewed, who went quiet, and why quotes are won or lost (paid plans)." },
  { icon: Users, title: "Team Seats & Approvals", description: "Pro includes 3 seats; Studio includes 10 with approval workflows before a quote goes out. Per workspace, not per seat." },
  { icon: Clock, title: "GST-Ready Invoices", description: "CGST/SGST/IGST handled on quotes and invoices. Accounting stays with Tally/Zoho/your CA — SendQuote owns quote-to-close." },
];

export function FeaturesGrid() {
  return (
    <section className="border-t border-border px-4 py-24 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <m.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl text-foreground">Everything a studio needs to close</h2>
          <p className="mt-4 text-lg text-muted-foreground">Not another billing app — the quote-to-close system between your site visit and your signed, advance-paid order.</p>
        </m.div>

        <div className="mt-12 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {features.map((feature, i) => (
            <m.div
              key={feature.title}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.05 }}
              className="group rounded-xl border border-border bg-muted/20 p-6 hover:bg-white/[0.04] hover:border-primary/20 transition-colors duration-300"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted/30 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-all duration-500">
                <feature.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-semibold text-foreground">{feature.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{feature.description}</p>
            </m.div>
          ))}
        </div>
      </div>
    </section>
  );
}
