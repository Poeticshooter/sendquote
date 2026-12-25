"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Check, Loader2 } from "lucide-react";
import type { RazorpaySuccessResponse } from "@/lib/types/razorpay";
import type { PlanType, Profile } from "@/types";
import { PUBLIC_PLANS, FOUNDING_OFFER, formatInr, annualPerMonthInr, normalizePlanId } from "@/lib/plans";

// Prices/features come from src/lib/plans.ts — never hard-code them here.
const plans = PUBLIC_PLANS;

export function BillingSettings() {
  const supabase = createClient();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("monthly");

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return;
      supabase.from("profiles").select("*").eq("user_id", user.id).single().then(({ data }) => {
        setProfile(data);
        setLoading(false);
      });
    });
  }, [supabase]);

  async function handleUpgrade(planId: PlanType) {
    if (!profile) return;
    // Free is current plan, nothing to do
    if (planId === "free") {
      toast.info("You are on the Free plan. Pick Pro or Studio to upgrade.");
      return;
    }

    setProcessing(true);
    try {
      // Server decides the price from the plan name; the browser never
      // sends an amount and never writes plan/subscription rows itself.
      const res = await fetch("/api/payments/razorpay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ purpose: "plan", plan: planId, billing_cycle: billingCycle, currency: "INR" }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Could not start checkout");
      }

      if (typeof window.Razorpay === "undefined") {
        toast.error("Razorpay SDK not loaded");
        setProcessing(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: data.key,
        amount: data.amount,
        currency: data.currency,
        order_id: data.id,
        handler: async function (this: void, response: RazorpaySuccessResponse) {
          // Server verifies signature + payment with Razorpay, then
          // activates the plan and sets plan_expiry.
          try {
            const verifyRes = await fetch("/api/payments/razorpay/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });
            const verifyData = await verifyRes.json();
            if (!verifyRes.ok || !verifyData.success) {
              throw new Error(verifyData.error || "Payment verification failed");
            }
            setProfile((prev) =>
              prev
                ? {
                    ...prev,
                    plan: verifyData.plan,
                    subscription_status: "active",
                    plan_expiry: verifyData.plan_expiry,
                  }
                : prev
            );
            toast.success(`Upgraded to ${verifyData.plan} plan!`);
          } catch (err: unknown) {
            toast.error(
              err instanceof Error
                ? `${err.message}. If money was deducted, your plan will activate automatically once Razorpay confirms.`
                : "Payment verification failed"
            );
          } finally {
            setProcessing(false);
          }
        },
        modal: { ondismiss: () => setProcessing(false) },
      });
      rzp.open();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Could not start checkout");
      setProcessing(false);
    }
  }

  if (loading) return <div className="h-32 animate-pulse rounded-xl bg-muted/30" />;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Current Plan</CardTitle>
          <CardDescription>
            You&apos;re on the <span className="font-medium text-foreground capitalize">{normalizePlanId(profile?.plan)}</span> plan
            <Badge variant="outline" className="ml-2">
              {profile?.subscription_status === "active" ? "Active" : "Free"}
            </Badge>
          </CardDescription>
        </CardHeader>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex items-center rounded-lg border border-border bg-muted/20 p-1">
          {(["monthly", "annual"] as const).map((cycle) => (
            <button
              key={cycle}
              onClick={() => setBillingCycle(cycle)}
              className={`rounded-md px-4 py-2 text-sm font-medium capitalize transition-colors ${billingCycle === cycle ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              {cycle}{cycle === "annual" ? " (save 20%)" : ""}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Founding Pune studios: Pro {formatInr(FOUNDING_OFFER.monthlyInr)}/mo locked {FOUNDING_OFFER.lockMonths} months is
          applied by us after your demo call — it is not a self-serve checkout price.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((plan) => {
          const isCurrent = normalizePlanId(profile?.plan) === plan.id;
          return (
            <Card key={plan.id} className={`relative ${plan.featured ? "border-[#00D4AA]/30" : ""} ${isCurrent ? "ring-1 ring-[#00D4AA]/50" : ""}`}>
              {plan.featured && !isCurrent && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-10 rounded-full bg-gradient-to-r from-[#00D4AA] to-[#06D6A0] px-3 py-0.5 text-[10px] font-semibold text-black">
                  Popular
                </div>
              )}
              <CardHeader>
                <CardTitle className="text-lg">{plan.name}</CardTitle>
                <CardDescription>{plan.description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-3xl font-bold text-foreground">
                  {plan.monthlyInr === 0 ? "Free" : formatInr(billingCycle === "annual" ? annualPerMonthInr(plan) : plan.monthlyInr)}
                  <span className="text-sm font-normal text-muted-foreground">
                    {plan.monthlyInr === 0 ? "" : billingCycle === "annual" ? `/mo billed annually (${formatInr(plan.annualInr)}/yr)` : "/mo"}
                  </span>
                </p>
                <ul className="space-y-2">
                  {plan.features.slice(0, 8).map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm text-muted-foreground">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                      {f}
                    </li>
                  ))}
                </ul>
                <Button
                  className="w-full"
                  variant={isCurrent ? "outline" : plan.featured ? "default" : "outline"}
                  onClick={() => handleUpgrade(plan.id as PlanType)}
                  disabled={isCurrent || processing}
                >
                  {isCurrent ? "Current Plan" : processing ? <Loader2 className="h-4 w-4 animate-spin" /> : `Upgrade to ${plan.name}`}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
