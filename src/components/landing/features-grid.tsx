"use client";

import { m } from "@/components/shared/motion-client";
import { Zap, BarChart3, MessageSquare, Shield, Bot, FileText, Users, Clock } from "lucide-react";

const features = [
  { icon: Bot, title: "AI Quote Generation", description: "Draft complete GST-ready quotes from a brief description — line items, pricing and terms you review before sending. Free plan includes 5 AI generations/month." },
  { icon: BarChart3, title: "Buyer Intent Tracking", description: "See when a client opens your quote link, so follow-ups go out while the deal is warm." },
  { icon: MessageSquare, title: "In-Quote Negotiation", description: "Buyers can request changes and counter-offer directly inside the quote." },
  { icon: FileText, title: "Interactive Deal Room", description: "Every quote is an interactive link — not a static PDF. Clients review, negotiate, sign and pay in one place." },
  { icon: Shield, title: "E-Signature", description: "Native signature collection with no redirects. Sign and close in seconds." },
  { icon: Zap, title: "Automated Follow-Ups", description: "AI-drafted follow-ups on paid plans, timed around buyer views instead of guesswork." },
  { icon: Users, title: "Team Approvals & CRM", description: "Rule-based approvals on paid plans, plus CRM sync with HubSpot and Pipedrive." },
  { icon: Clock, title: "GST-Ready Invoices", description: "Auto-generate GST-compliant invoices on acceptance. Built for Indian businesses." },
];

export function FeaturesGrid() {
  return (
    <section className="border-t border-border px-4 py-24 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <m.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl text-foreground">Everything You Need to Close Deals</h2>
          <p className="mt-4 text-lg text-muted-foreground">Not just a quote builder — a complete deal-closing workflow for Indian businesses.</p>
        </m.div>

        <div className="mt-12 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
