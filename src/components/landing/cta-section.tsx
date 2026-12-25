"use client";

import { m } from "@/components/shared/motion-client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { FOUNDING_OFFER, formatInr } from "@/lib/plans";

export function CTASection() {
  return (
    <section className="border-t border-border px-4 py-24 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <m.div
          initial={{ opacity: 0, scale: 0.97 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary to-[#06D6A0] px-8 py-20 text-center sm:px-16"
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,rgba(255,255,255,0.1)_0%,transparent_50%)]" />
          <div className="relative z-10">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl text-primary-foreground">Get your last quote rebuilt free</h2>
            <p className="mt-4 text-lg text-primary-foreground/70 max-w-2xl mx-auto">
              Send us the last BOQ you quoted in Excel. We will rebuild it as a SendQuote deal room with your rates, and you can send it to a real client. Founding studios also lock Pro at {formatInr(FOUNDING_OFFER.monthlyInr)}/mo for {FOUNDING_OFFER.lockMonths} months with free rate-card setup.
            </p>
            <m.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 }}
              className="mt-8 flex flex-col items-center gap-4 sm:flex-row sm:justify-center"
            >
              <Link href="/demo" className="group inline-flex h-11 items-center justify-center rounded-xl bg-background px-6 text-sm font-semibold text-foreground hover:bg-background/90 transition-all">
                Claim the free rebuild
                <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link href="/signup" className="inline-flex h-11 items-center justify-center rounded-xl border border-primary-foreground/20 px-6 text-sm font-medium text-primary-foreground hover:bg-primary-foreground/5 transition-all">
                Start free instead
              </Link>
            </m.div>
          </div>
        </m.div>
      </div>
    </section>
  );
}
