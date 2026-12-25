import Link from "next/link";
import { Check, X, ArrowRight } from "lucide-react";
import { Navbar } from "@/components/landing/navbar";
import { Footer } from "@/components/landing/footer";
import { PUBLIC_PLANS, formatInr } from "@/lib/plans";

/**
 * Shared honest-comparison layout. SendQuote pricing is derived from
 * src/lib/plans.ts; competitor facts must carry a checked-date caveat
 * and name where the competitor is genuinely better.
 */
export interface ComparisonData {
  competitor: string;
  intro: string;
  verdict: string;
  /** Rows: [feature, sendquote, competitor, note?] */
  rows: [string, boolean, boolean, string?][];
  competitorPricing: { plan: string; price: string; features: string }[];
  chooseThem: string[];
  chooseUs: string[];
  faqs: { q: string; a: string }[];
}

export function ComparisonPage({ data }: { data: ComparisonData }) {
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: data.faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <Navbar />
      <main className="min-h-screen">
        <section className="px-4 pt-28 pb-12 text-center max-w-4xl mx-auto">
          <span className="inline-flex items-center gap-1 text-xs font-medium bg-primary/10 text-primary px-3 py-1 rounded-full mb-4">
            Honest Comparison
          </span>
          <h1 className="text-3xl md:text-5xl font-bold tracking-tight text-foreground">
            SendQuote vs {data.competitor}
          </h1>
          <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto">{data.intro}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            Competitor pricing/features as checked in December 2026 — verify current details on their site before deciding.
          </p>
        </section>

        <section className="px-4 pb-12 max-w-4xl mx-auto">
          <div className="bg-card border border-border rounded-xl p-6 md:p-8">
            <h2 className="text-lg font-semibold text-foreground">Quick Verdict</h2>
            <p className="mt-2 text-muted-foreground">{data.verdict}</p>
          </div>
        </section>

        <section className="px-4 pb-12 max-w-5xl mx-auto">
          <h2 className="text-2xl font-bold text-foreground mb-6">Feature Comparison</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-border">
                  <th className="pb-3 pr-4 text-sm font-semibold text-muted-foreground">Feature</th>
                  <th className="pb-3 px-4 text-center text-sm font-semibold text-primary">SendQuote</th>
                  <th className="pb-3 px-4 text-center text-sm font-semibold text-muted-foreground">{data.competitor}</th>
                  <th className="pb-3 pl-4 text-sm font-semibold text-muted-foreground hidden lg:table-cell">Notes</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map(([name, ours, theirs, note]) => (
                  <tr key={name} className="border-b border-border">
                    <td className="py-3 pr-4 text-sm text-foreground font-medium">{name}</td>
                    <td className="py-3 px-4 text-center">
                      {ours ? <Check className="w-5 h-5 text-primary inline-block" /> : <X className="w-5 h-5 text-destructive/80 inline-block" />}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {theirs ? <Check className="w-5 h-5 text-muted-foreground inline-block" /> : <X className="w-5 h-5 text-destructive/80 inline-block" />}
                    </td>
                    <td className="py-3 pl-4 text-xs text-muted-foreground hidden lg:table-cell">{note ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="px-4 pb-12 max-w-5xl mx-auto grid md:grid-cols-2 gap-6">
          <div className="bg-card border border-border rounded-xl p-6">
            <h2 className="text-lg font-semibold text-foreground">Choose {data.competitor} if…</h2>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              {data.chooseThem.map((item) => <li key={item}>• {item}</li>)}
            </ul>
          </div>
          <div className="bg-card border border-primary/30 rounded-xl p-6">
            <h2 className="text-lg font-semibold text-foreground">Choose SendQuote if…</h2>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              {data.chooseUs.map((item) => <li key={item}>• {item}</li>)}
            </ul>
          </div>
        </section>

        <section className="px-4 pb-12 max-w-5xl mx-auto">
          <h2 className="text-2xl font-bold text-foreground mb-6">Pricing</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {PUBLIC_PLANS.map((plan) => (
              <div key={plan.id} className="bg-card border border-primary/30 rounded-xl p-6">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">SendQuote {plan.name}</h3>
                <p className="mt-2 text-3xl font-bold text-foreground">
                  {formatInr(plan.monthlyInr)}<span className="text-sm text-muted-foreground">/mo</span>
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {plan.annualInr ? `${formatInr(plan.annualInr)}/yr · ` : ""}
                  {plan.seatsIncluded} seat{plan.seatsIncluded === 1 ? "" : "s"} included · {plan.features[0]}
                </p>
              </div>
            ))}
            {data.competitorPricing.map((tier) => (
              <div key={tier.plan} className="bg-card border border-border rounded-xl p-6">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">{data.competitor} {tier.plan}</h3>
                <p className="mt-2 text-3xl font-bold text-foreground">{tier.price}</p>
                <p className="mt-1 text-sm text-muted-foreground">{tier.features}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="px-4 pb-12 max-w-3xl mx-auto">
          <h2 className="text-2xl font-bold text-foreground mb-6">Questions</h2>
          <div className="space-y-4">
            {data.faqs.map((faq) => (
              <div key={faq.q} className="rounded-xl border bg-card p-6">
                <h3 className="font-semibold text-base">{faq.q}</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="px-4 pb-24 text-center">
          <div className="max-w-xl mx-auto bg-card border border-border rounded-xl p-8">
            <h2 className="text-2xl font-bold text-foreground">Try the Free plan — 3 active deal rooms</h2>
            <p className="mt-2 text-muted-foreground">5 quotes + 5 AI generations a month. No credit card required.</p>
            <Link href="/signup" className="mt-6 inline-flex items-center gap-2 bg-primary text-primary-foreground font-semibold px-6 py-3 rounded-lg hover:bg-primary/90 transition-colors">
              Get Started Free <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
