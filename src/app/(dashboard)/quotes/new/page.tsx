"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Plus, Trash2, ArrowLeft, Sparkles, Loader2, FileText, Upload, Download, Sofa } from "lucide-react";
import Link from "next/link";
import { TemplateSelector } from "@/components/templates/template-selector";
import { INTERIOR_TEMPLATES, templateLineItems } from "@/lib/interior-boq";
import { parseLineItemsCsv, CSV_IMPORT_TEMPLATE } from "@/lib/csv-import";


interface LineItem {
  description: string;
  quantity: number;
  rate: number;
  spec?: string;
}

interface Template {
  id: string; name: string; description: string; industry: string;
  suggested_items: { description: string; quantity: number; rate: number; unit: string }[];
  suggested_terms: string | null; suggested_payment_terms: string | null;
}

export default function NewQuotePage() {
  const router = useRouter();
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [items, setItems] = useState<LineItem[]>([
    { description: "", quantity: 1, rate: 0 },
  ]);
  const [notes, setNotes] = useState("");
  const [terms, setTerms] = useState("");
  const [gstRate, setGstRate] = useState(18);
  const [sending, setSending] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [clientCity, setClientCity] = useState("");
  const [clientPincode, setClientPincode] = useState("");
  const [clientState, setClientState] = useState("");
  const [, setPincodeChecking] = useState(false);

  function handleTemplateSelect(template: Template) {
    setItems(template.suggested_items.map(item => ({
      description: item.description,
      quantity: item.quantity,
      rate: item.rate,
    })));
    setTerms(template.suggested_terms || "");
    if (template.suggested_payment_terms) {
      setNotes(`Payment Terms: ${template.suggested_payment_terms}`);
    }
    setShowTemplates(false);
    toast.success(`"${template.name}" template applied`);
  }

  function applyInteriorTemplate(templateId: string) {
    const template = INTERIOR_TEMPLATES.find((t) => t.id === templateId);
    if (!template) return;
    setItems(templateLineItems(template));
    setNotes(template.notes);
    setTerms(template.terms);
    toast.success(`"${template.name}" loaded — edit rates to your rate card before sending.`);
  }

  async function handleCsvImport(file: File) {
    const text = await file.text();
    const { items: imported, errors } = parseLineItemsCsv(text);
    if (imported.length > 0) {
      setItems(imported);
      toast.success(`Imported ${imported.length} line item${imported.length === 1 ? "" : "s"} from CSV. Review rates before sending.`);
    }
    errors.slice(0, 3).forEach((e) => toast.error(e));
    if (imported.length === 0 && errors.length === 0) toast.error("No line items found in that CSV.");
  }

  function downloadCsvTemplate() {
    const url = URL.createObjectURL(new Blob([CSV_IMPORT_TEMPLATE], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "sendquote-boq-import-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function generateWithAI() {
    if (!aiPrompt.trim()) { toast.error("Describe what you're quoting"); return; }
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: aiPrompt }),
      });
      if (!res.ok) throw new Error("Failed to generate");
      const data = await res.json();
      if (data.items?.length > 0) {
        setItems(data.items);
        setNotes(data.notes || "");
        setTerms(data.terms || "");
        toast.success("AI quote generated! Review and adjust as needed.");
      }
    } catch {
      toast.error("AI generation failed. Try again or build manually.");
    }
    setAiLoading(false);
  }

  const addItem = () => {
    setItems([...items, { description: "", quantity: 1, rate: 0 }]);
  };

  const removeItem = (index: number) => {
    if (items.length > 1) setItems(items.filter((_, i) => i !== index));
  };

  const updateItem = (index: number, field: keyof LineItem, value: string | number) => {
    const newItems = [...items];
    (newItems[index] as unknown as Record<string, string | number>)[field] = value;
    if (field === "quantity" || field === "rate") {
      newItems[index].quantity = Number(newItems[index].quantity) || 0;
      newItems[index].rate = Number(newItems[index].rate) || 0;
    }
    setItems(newItems);
  };

  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.rate, 0);
  const gstAmount = subtotal * (gstRate / 100);
  const total = subtotal + gstAmount;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);

    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { toast.error("Please sign in"); setSending(false); return; }

    // Fetch organization_id for multi-tenant support
    const { data: profile } = await supabase
      .from("profiles")
      .select("organization_id")
      .eq("user_id", user.id)
      .single();

    const res = await fetch("/api/quotes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_name: clientName,
        client_email: clientEmail || "",
        client_phone: clientPhone || "",
        client_address: [clientCity, clientState, clientPincode].filter(Boolean).join(", ") || undefined,
        items: items.map(item => ({
          description: item.description,
          quantity: item.quantity,
          rate: item.rate,
        })),
        notes: notes || "",
        terms: terms || "",
        gst_rate: gstRate,
        organization_id: profile?.organization_id || "",
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: "Failed to create quote" }));
      toast.error(err.error || "Failed to create quote");
      setSending(false);
      return;
    }

    const quote = await res.json();
    toast.success("Quote created!");
    router.push(`/quotes/${quote.id}`);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/quotes" className="text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h2 className="text-2xl font-bold tracking-tight">New Quote</h2>
            <p className="text-muted-foreground">Create a room-wise interior quote for your client.</p>
          </div>
        </div>
        <Button type="button" variant="outline" size="sm" className="border-border gap-2" onClick={() => setShowTemplates(!showTemplates)}>
          <FileText className="h-4 w-4" />
          {showTemplates ? "Hide" : "Templates"}
        </Button>
      </div>

      {showTemplates && (
        <Card className="border-primary/10 bg-primary/[0.02]">
          <CardContent className="pt-4">
            <TemplateSelector onSelect={handleTemplateSelect} />
          </CardContent>
        </Card>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sofa className="h-5 w-5 text-primary" />
              Interior BOQ starter pack
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Room-wise BOQ with indicative Pune rate ranges (midpoint pre-filled).
              Edit every rate to your studio rate card before sending.
              Or import your existing Excel BOQ: in Excel use <em>Save As → CSV</em>, then import it here.
            </p>
            <div className="flex flex-wrap gap-2">
              {INTERIOR_TEMPLATES.map((t) => (
                <Button key={t.id} type="button" variant="secondary" size="sm" onClick={() => applyInteriorTemplate(t.id)}>
                  {t.name.replace(" (Pune)", "")}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 text-sm font-medium hover:bg-muted/30">
                <Upload className="h-4 w-4" /> Import CSV line items
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleCsvImport(file);
                    e.target.value = "";
                  }}
                />
              </label>
              <Button type="button" variant="outline" size="sm" onClick={downloadCsvTemplate} className="gap-2">
                <Download className="h-4 w-4" /> CSV template
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="border-primary/20 bg-primary/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              Generate with AI
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Describe what you&apos;re quoting and AI will generate line items, pricing, and terms.
            </p>
            <div className="flex gap-2">
              <input
                className="flex-1 rounded-md border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                placeholder='e.g. "2BHK interiors in Kharadi — modular kitchen, wardrobes, false ceiling, painting"'
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
              />
              <Button type="button" onClick={generateWithAI} disabled={aiLoading} variant="secondary">
                {aiLoading ? <><Loader2 className="mr-1 h-4 w-4 animate-spin" /> Generating...</> : "Generate"}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Client Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="clientName">Client Name *</Label>
              <Input id="clientName" value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Acme Corp" required />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="clientEmail">Email</Label>
                <Input id="clientEmail" type="email" value={clientEmail} onChange={(e) => setClientEmail(e.target.value)} placeholder="client@acme.com" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="clientPhone">Phone</Label>
                <Input id="clientPhone" value={clientPhone} onChange={(e) => setClientPhone(e.target.value)} placeholder="+91 98765 43210" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="pincode">Pincode</Label>
                <Input id="pincode" placeholder="110001" maxLength={6}
                  value={clientPincode}
                  onChange={(e) => setClientPincode(e.target.value)}
                  onBlur={async (e) => {
                    const pin = e.target.value.trim();
                    if (pin.length !== 6) return;
                    setPincodeChecking(true);
                    try {
                      const res = await fetch(`/api/pincode/lookup?pincode=${pin}`);
                      const data = await res.json();
                      if (data?.success && data?.data?.length) {
                        const first = data.data[0];
                        setClientCity(first.district);
                        setClientState(first.state);
                      }
                    } catch {}
                    setPincodeChecking(false);
                  }}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="clientCity">City</Label>
                <Input id="clientCity" value={clientCity} onChange={(e) => setClientCity(e.target.value)} placeholder="Mumbai" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="clientState">State</Label>
                <Input id="clientState" value={clientState} onChange={(e) => setClientState(e.target.value)} placeholder="Maharashtra" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Line Items</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {items.map((item, index) => (
              <div key={index} className="flex gap-3 items-start">
                <div className="flex-1">
                  <Input placeholder="Description" value={item.description} onChange={(e) => updateItem(index, "description", e.target.value)} required />
                </div>
                <div className="w-20">
                  <Input type="number" placeholder="Qty" value={item.quantity} onChange={(e) => updateItem(index, "quantity", e.target.value)} min={1} required />
                </div>
                <div className="w-28">
                  <Input type="number" placeholder="Rate (₹)" value={item.rate} onChange={(e) => updateItem(index, "rate", e.target.value)} min={0} step="0.01" required />
                </div>
                <div className="w-28 pt-2 text-sm text-right text-muted-foreground">
                  ₹{(item.quantity * item.rate).toLocaleString("en-IN")}
                </div>
                <Button type="button" variant="ghost" size="icon" onClick={() => removeItem(index)} disabled={items.length === 1} aria-label="Remove line item">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}

            <Button type="button" variant="outline" onClick={addItem} className="w-full">
              <Plus className="mr-2 h-4 w-4" /> Add Item
            </Button>

            <div className="border-t pt-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span>Subtotal</span>
                <span>₹{subtotal.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex justify-between text-sm items-center">
                <span>GST</span>
                <div className="flex items-center gap-2">
                  <Input type="number" className="w-20 h-7 text-sm" value={gstRate} onChange={(e) => setGstRate(Number(e.target.value) || 0)} min={0} max={100} />
                  <span>%</span>
                  <span className="w-24 text-right">₹{gstAmount.toLocaleString("en-IN")}</span>
                </div>
              </div>
              <div className="flex justify-between font-semibold text-lg border-t pt-2">
                <span>Total</span>
                <span>₹{total.toLocaleString("en-IN")}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Notes & Terms</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Additional notes for the client..." rows={3} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="terms">Terms & Conditions</Label>
              <Textarea id="terms" value={terms} onChange={(e) => setTerms(e.target.value)} placeholder="Payment terms, delivery timelines, etc." rows={3} />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3">
          <Link href="/quotes" className={buttonVariants({ variant: "outline" })}>Cancel</Link>
          <Button type="submit" disabled={sending}>
            {sending ? "Creating..." : "Create Quote"}
          </Button>
        </div>
      </form>
    </div>
  );
}
