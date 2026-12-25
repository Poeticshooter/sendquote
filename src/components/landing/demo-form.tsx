"use client";

import { useState } from "react";
import { CheckCircle, Loader2 } from "lucide-react";

const inputClass =
  "w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary";
const labelClass = "block text-sm font-medium text-foreground mb-1.5";

export function DemoForm() {
  const [form, setForm] = useState({
    name: "",
    studio: "",
    phone: "",
    city: "Pune",
    monthly_quotes: "6-15",
    email: "",
    website: "",
  });
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [error, setError] = useState("");

  const set = (field: keyof typeof form) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => setForm((f) => ({ ...f, [field]: e.target.value }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    setError("");
    try {
      const res = await fetch("/api/demo-lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Something went wrong. Please try again.");
      setState("done");
    } catch (err) {
      setState("error");
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  }

  if (state === "done") {
    return (
      <div className="rounded-2xl border border-primary/30 bg-primary/5 p-8 text-center">
        <CheckCircle className="mx-auto h-10 w-10 text-primary" />
        <h2 className="mt-4 text-xl font-bold text-foreground">Request received</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          We will WhatsApp you on <strong className="text-foreground">{form.phone}</strong> to
          pick a time. Keep your last Excel BOQ handy — we rebuild it live with your
          rates, and you leave with a deal-room link you can send to a real client.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="demo-name" className={labelClass}>Your name *</label>
          <input id="demo-name" required value={form.name} onChange={set("name")} placeholder="e.g. Priya Sharma" className={inputClass} autoComplete="name" />
        </div>
        <div>
          <label htmlFor="demo-studio" className={labelClass}>Studio name *</label>
          <input id="demo-studio" required value={form.studio} onChange={set("studio")} placeholder="e.g. Sharma Interiors" className={inputClass} autoComplete="organization" />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="demo-phone" className={labelClass}>WhatsApp number *</label>
          <input id="demo-phone" required value={form.phone} onChange={set("phone")} placeholder="+91 98765 43210" className={inputClass} autoComplete="tel" inputMode="tel" />
        </div>
        <div>
          <label htmlFor="demo-city" className={labelClass}>City *</label>
          <input id="demo-city" required value={form.city} onChange={set("city")} placeholder="Pune" className={inputClass} autoComplete="address-level2" />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="demo-quotes" className={labelClass}>Quotes you send per month *</label>
          <select id="demo-quotes" value={form.monthly_quotes} onChange={set("monthly_quotes")} className={inputClass}>
            <option value="1-5">1–5</option>
            <option value="6-15">6–15</option>
            <option value="16-30">16–30</option>
            <option value="30+">30+</option>
          </select>
        </div>
        <div>
          <label htmlFor="demo-email" className={labelClass}>Email (optional)</label>
          <input id="demo-email" type="email" value={form.email} onChange={set("email")} placeholder="you@studio.in" className={inputClass} autoComplete="email" />
        </div>
      </div>
      {/* Honeypot — hidden from humans */}
      <input
        type="text"
        value={form.website}
        onChange={set("website")}
        className="hidden"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
      />
      {state === "error" && (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={state === "sending"}
        className="flex h-12 w-full items-center justify-center rounded-xl bg-primary px-7 text-sm font-semibold text-primary-foreground transition-all hover:bg-primary/90 disabled:opacity-60"
      >
        {state === "sending" ? (
          <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sending…</>
        ) : (
          "Get my last quote rebuilt free"
        )}
      </button>
      <p className="text-center text-xs text-muted-foreground">
        We only use this to set up your demo on WhatsApp. No spam, no lead resale —
        SendQuote is software for studios, not a marketplace.
      </p>
    </form>
  );
}
