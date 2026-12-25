"use client";

import { useState } from "react";
import { m } from "@/components/shared/motion-client";
import Link from "next/link";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  PUBLIC_PLANS,
  PRICING_NOTES,
  ANNUAL_SAVING_LABEL,
  FOUNDING_OFFER,
  annualPerMonthInr,
  annualSavingInr,
  formatInr,
} from "@/lib/plans";

type BillingPeriod = "monthly" | "annual";

/**
 * All prices, seats, limits and features come from src/lib/plans.ts —
 * the single source of truth. Do not hard-code amounts here.
 */
export function PricingTable() {
  const [billing, setBilling] = useState<BillingPeriod>("monthly");
  const isAnnual = billing === "annual";

  return (
    <section className="border-t border-border px-4 py-24 sm:px-6 lg:px-8" id="pricing">
      <div className="mx-auto max-w-7xl">
        <m.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl text-foreground">Pricing for studios, not per seat</h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Start free with 3 active deal rooms, no card required. Pro and Studio are
            per studio workspace with seats included — monthly billing, cancel anytime.
          </p>
        </m.div>

        {/* Founding offer */}
        <div className="mx-auto mt-10 max-w-3xl rounded-2xl border border-primary/30 bg-primary/5 p-6 text-center">
          <p className="text-sm font-semibold text-primary">{FOUNDING_OFFER.headline}</p>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Pro at <strong className="text-foreground">{formatInr(FOUNDING_OFFER.monthlyInr)}/mo locked for {FOUNDING_OFFER.lockMonths} months</strong>,
            plus free rate-card setup (normally {formatInr(FOUNDING_OFFER.setupFeeInr)}): we load your
            rates and rebuild your last quote with you.{" "}
            <Link href="/demo" className="font-medium text-primary hover:underline">
              Claim it with a free demo
            </Link>{" "}
            — founding pricing is applied after a quick call, not at self-serve checkout.
          </p>
        </div>

        {/* Billing Toggle */}
        <div className="mt-10 flex items-center justify-center">
          <div className="inline-flex items-center rounded-lg border border-border bg-muted/20 p-1">
            <button
              onClick={() => setBilling("monthly")}
              className={cn(
                "rounded-md px-4 py-2 text-sm font-medium transition-colors duration-200",
                billing === "monthly"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Monthly
            </button>
            <button
              onClick={() => setBilling("annual")}
              className={cn(
                "rounded-md px-4 py-2 text-sm font-medium transition-colors duration-200",
                billing === "annual"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Annual{" "}
              <span className={cn(
                "ml-1 rounded-full px-2 py-0.5 text-xs font-semibold",
                billing === "annual"
                  ? "bg-primary-foreground/20 text-primary-foreground"
                  : "bg-primary/20 text-primary"
              )}>
                {ANNUAL_SAVING_LABEL}
              </span>
            </button>
          </div>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {PUBLIC_PLANS.map((plan, i) => {
            const displayPrice = isAnnual ? plan.annualInr : plan.monthlyInr;
            const displayPeriod = isAnnual ? "/yr" : "/mo";
            const cta = plan.monthlyInr === 0 ? "Start Free" : `Start with ${plan.name}`;

            return (
              <m.div
                key={plan.id}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ delay: i * 0.1 }}
                className={cn(
                  "relative rounded-2xl border p-8 transition-all duration-500",
                  plan.featured
                    ? "border-primary/30 bg-gradient-to-b from-primary/5 to-transparent"
                    : "border-border bg-muted/20"
                )}
              >
                {plan.featured && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-primary to-[#06D6A0] px-4 py-1 text-xs font-semibold text-primary-foreground shadow-lg">
                    Most Popular
                  </div>
                )}
                <h3 className="text-lg font-semibold text-foreground">{plan.name}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{plan.description}</p>
                <div className="mt-6">
                  <span className="text-4xl font-bold text-foreground">{formatInr(displayPrice)}</span>
                  <span className="ml-1 text-sm text-muted-foreground">{displayPeriod}</span>
                  {isAnnual && plan.monthlyInr > 0 && (
                    <span className="ml-2 text-xs text-muted-foreground">
                      ({formatInr(annualPerMonthInr(plan))}/mo)
                    </span>
                  )}
                  {isAnnual && plan.monthlyInr > 0 && (
                    <div className="mt-1">
                      <span className="inline-block rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-medium text-primary">
                        Saves {formatInr(annualSavingInr(plan))} a year
                      </span>
                    </div>
                  )}
                  <p className="mt-2 text-xs text-muted-foreground">
                    {plan.seatsIncluded} seat{plan.seatsIncluded === 1 ? "" : "s"} included · per workspace, not per seat
                  </p>
                </div>
                <ul className="mt-8 space-y-3">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-3">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span className="text-sm text-foreground/80">{feat}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href="/signup"
                  className={cn(
                    "mt-8 flex h-10 w-full items-center justify-center rounded-xl text-sm font-semibold transition-all",
                    plan.featured
                      ? "bg-primary text-primary-foreground hover:bg-primary/90"
                      : "border border-border text-muted-foreground hover:bg-muted/30 hover:text-foreground"
                  )}
                >
                  {cta}
                </Link>
              </m.div>
            );
          })}
        </div>

        {/* Seats / GST / trial clarity */}
        <div className="mx-auto mt-10 max-w-3xl rounded-2xl border border-border bg-muted/20 p-6">
          <h3 className="text-sm font-semibold text-foreground">Good to know before you pay</h3>
          <ul className="mt-3 space-y-2">
            {PRICING_NOTES.map((note) => (
              <li key={note} className="flex items-start gap-2 text-sm text-muted-foreground">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>{note}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
