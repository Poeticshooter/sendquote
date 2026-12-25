"use client";

import { m } from "@/components/shared/motion-client";
import { Sparkles, Send, Eye, FileSignature, ArrowRight } from "lucide-react";

const steps = [
  { icon: Sparkles, title: "Build the room-wise BOQ", description: "Start from the interior template with Pune rate ranges, import your Excel BOQ as CSV, or describe the job and let AI draft it. Your rates, your margins — edit everything before sending." },
  { icon: Send, title: "Send one WhatsApp link", description: "Not a PDF. A deal-room link your client opens on their phone — room by room, with optional add-ons they can toggle to preview their total." },
  { icon: Eye, title: "See views, follow up on time", description: "You see when the client opens the quote. Day 1/3/7 follow-up messages are ready to send on WhatsApp, and change requests land inside the deal room — not lost in chat." },
  { icon: FileSignature, title: "E-sign + UPI advance", description: "The client signs and pays the booking advance (UPI, cards, net banking via Razorpay) on the same link. GST invoice is auto-generated on acceptance." },
];

export function HowItWorks() {
  return (
    <section className="border-t border-border px-4 py-24 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <m.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-16">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl text-foreground">How It Works</h2>
          <p className="mt-4 text-lg text-muted-foreground">From site measurement to signed, advance-paid quote in four steps.</p>
        </m.div>

        <div className="grid gap-12 lg:gap-16">
          {steps.map((step, i) => (
            <m.div
              key={step.title}
              initial={{ opacity: 0, x: i % 2 === 0 ? -30 : 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ type: "spring" as const, bounce: 0.2, duration: 0.7, delay: i * 0.1 }}
              className={`flex flex-col ${i % 2 === 0 ? "lg:flex-row" : "lg:flex-row-reverse"} items-center gap-8 lg:gap-16`}
            >
              <div className="flex-1">
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-[#06D6A0] text-primary-foreground shadow-lg mb-4">
                  <step.icon className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold text-foreground mb-2">{step.title}</h3>
                <p className="text-muted-foreground leading-relaxed max-w-md">{step.description}</p>
              </div>
              <div className="flex-1 flex justify-center">
                <div className="relative w-full max-w-sm rounded-2xl border border-border bg-muted/20 p-6">
                  {i === 0 && (
                    <div className="space-y-3">
                      <div className="h-2 w-24 rounded-full bg-muted/20" />
                      <div className="space-y-2">
                        {["Kitchen — modular units (rft)", "Master bedroom — wardrobe (sq.ft)", "False ceiling + painting"].map((item) => (
                          <div key={item} className="flex items-center gap-2 text-sm">
                            <div className="h-1.5 w-1.5 rounded-full bg-primary" />
                            <span className="text-foreground/80">{item}</span>
                          </div>
                        ))}
                      </div>
                      <div className="h-8 rounded-lg bg-primary/10 flex items-center px-3 text-xs text-primary font-medium"><Sparkles className="h-3 w-3 inline-block mr-1" /> BOQ drafted — review your rates</div>
                    </div>
                  )}
                  {i === 1 && (
                    <div className="space-y-3 text-center">
                      <div className="mx-auto h-12 w-12 rounded-full bg-muted/30 flex items-center justify-center">
                        <ArrowRight className="h-6 w-6 text-primary" />
                      </div>
                      <p className="text-sm font-medium text-foreground">Quote link sent on WhatsApp!</p>
                      <p className="text-xs text-muted-foreground">Client opens it on their phone — no app, no login</p>
                    </div>
                  )}
                  {i === 2 && (
                    <div className="space-y-3">
                      <div className="flex items-start gap-3">
                        <div className="h-6 w-6 rounded-full bg-muted/20 flex items-center justify-center text-xs font-bold text-foreground">A</div>
                        <div className="flex-1 rounded-lg bg-muted/30 p-2.5 text-xs">
                          <p className="font-medium text-foreground mb-1">Client · 2BHK, Kharadi</p>
                          <p className="text-muted-foreground">Can we add a pooja unit in the living room?</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3 justify-end">
                        <div className="flex-1 rounded-lg bg-gradient-to-r from-primary to-[#06D6A0] p-2.5 text-xs text-primary-foreground max-w-[80%]">
                          <p>Added as an optional line — toggle it on the quote to see the total.</p>
                        </div>
                        <div className="h-6 w-6 rounded-full bg-primary flex items-center justify-center text-[9px] font-bold text-primary-foreground">Y</div>
                      </div>
                    </div>
                  )}
                  {i === 3 && (
                    <div className="space-y-3 text-center">
                      <div className="flex justify-center">
                        <div className="h-20 w-20 rounded-xl border border-primary/20 bg-primary/5 flex flex-col items-center justify-center">
                          <svg className="h-8 w-8 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                          <span className="text-[10px] font-medium text-primary mt-1">Accepted</span>
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground">Booking advance paid · GST invoice auto-generated</p>
                    </div>
                  )}
                </div>
              </div>
            </m.div>
          ))}
        </div>
      </div>
    </section>
  );
}
