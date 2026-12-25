"use client";

import { m } from "@/components/shared/motion-client";
import Link from "next/link";
import { ArrowRight, Sparkles, Eye, FileSignature, IndianRupee } from "lucide-react";
import { FOUNDING_OFFER, formatInr } from "@/lib/plans";

// Honest product facts only — no unsourced outcome stats. When pilot
// results exist, replace these with measured numbers + source/date.
const stats = [
  { icon: Eye, label: "See the moment your client opens the quote", value: "View alerts" },
  { icon: FileSignature, label: "E-sign on the same link — no printing, no scanning", value: "1 link" },
  { icon: IndianRupee, label: `Founding Pro for the first ${FOUNDING_OFFER.studioCap} Pune studios, locked ${FOUNDING_OFFER.lockMonths} months`, value: `${formatInr(FOUNDING_OFFER.monthlyInr)}/mo` },
];

export function Hero() {
  return (
    <section className="relative overflow-hidden px-4 pt-24 pb-20 sm:pt-28 sm:pb-24 lg:pt-32 lg:pb-28">
      <div className="absolute inset-0 -z-10">
        <div className="absolute top-[-300px] right-[-200px] h-[800px] w-[800px] rounded-full bg-[#00D4AA]/4 blur-[200px]" />
        <div className="absolute bottom-[-300px] left-[-200px] h-[700px] w-[700px] rounded-full bg-[#7C3AED]/4 blur-[180px]" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[600px] w-[600px] rounded-full bg-muted/10 blur-[150px]" />
      </div>

      <div className="mx-auto max-w-7xl">
        <div className="max-w-4xl mx-auto text-center">
          <m.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-4 py-1.5 text-xs font-medium text-primary mb-8">
              <Sparkles className="h-3.5 w-3.5" />
              Quote-to-close for interior design-and-build studios · Pune East first
            </span>
          </m.div>

          <m.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.6 }}
          >
            <h1 className="text-4xl sm:text-6xl md:text-7xl font-bold tracking-tight leading-[1.02]">
              <span className="text-foreground">Send a signed, advance-paid interior quote </span>
              <span className="bg-gradient-to-r from-[#00D4AA] via-[#06D6A0] to-[#7C3AED] bg-clip-text text-transparent">
                on WhatsApp today
              </span>
            </h1>
          </m.div>

          <m.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.6 }}
            className="mt-6 text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed"
          >
            Room-wise BOQ from your own rate card (or your Excel), one WhatsApp link
            where the client toggles options, e-signs and pays the UPI booking
            advance — with follow-ups that do not depend on you remembering.
            <br />
            <span className="text-foreground/80 font-medium">Built for owner-operated studios of 2–15 people. Not a lead marketplace.</span>
          </m.p>

          <m.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.6 }}
            className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4"
          >
            <Link
              href="/demo"
              className="group inline-flex h-12 items-center justify-center rounded-xl bg-primary px-7 text-sm font-semibold text-primary-foreground hover:bg-primary/90 hover:shadow-lg hover:shadow-primary/20 transition-all duration-300"
            >
              Get your last quote rebuilt free
              <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
            <Link
              href="/signup"
              className="inline-flex h-12 items-center justify-center rounded-xl border border-border bg-muted/20 px-7 text-sm font-medium text-muted-foreground hover:bg-white/[0.06] hover:text-white transition-all"
            >
              Start free — 3 deal rooms
            </Link>
          </m.div>
          <p className="mt-4 text-xs text-muted-foreground">
            No card required. Founding offer: first {FOUNDING_OFFER.studioCap} Pune studios get Pro at{" "}
            {formatInr(FOUNDING_OFFER.monthlyInr)}/mo locked {FOUNDING_OFFER.lockMonths} months + free
            rate-card setup (normally {formatInr(FOUNDING_OFFER.setupFeeInr)}).
          </p>
        </div>

        {/* Stats */}
        <m.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          className="mt-16 grid grid-cols-1 gap-3 sm:grid-cols-3 max-w-3xl mx-auto"
        >
          {stats.map((stat, i) => (
            <m.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7 + i * 0.12 }}
              className="rounded-xl border border-border bg-muted/20 p-5 text-center hover:bg-white/[0.04] hover:border-primary/10 transition-colors duration-300"
            >
              <stat.icon className="mx-auto h-5 w-5 text-primary mb-2" />
              <div className="text-2xl font-bold text-foreground">{stat.value}</div>
              <div className="mt-0.5 text-xs text-muted-foreground">{stat.label}</div>
            </m.div>
          ))}
        </m.div>

        {/* Floating animated elements */}
        <div className="absolute top-1/4 left-8 w-3 h-3 rounded-full bg-[#00D4AA]/40 motion-safe:animate-pulse" style={{ animationDuration: "3s" }} />
        <div className="absolute top-3/4 right-12 w-2 h-2 rounded-full bg-[#7C3AED]/30 motion-safe:animate-pulse" style={{ animationDuration: "4s" }} />
        <div className="absolute bottom-1/4 left-1/4 w-4 h-4 border border-border rounded-lg rotate-45 motion-safe:animate-pulse" style={{ animationDuration: "5s" }} />
      </div>
    </section>
  );
}
