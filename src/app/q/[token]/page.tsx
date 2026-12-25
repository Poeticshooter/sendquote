import { createAdminClient } from "@/lib/supabase/admin";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { DealRoomClient } from "@/components/deal-room/deal-room-client";
import { PublicQuoteView } from "@/components/deal-room/public-quote-view";

interface Props {
  params: Promise<{ token: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params;
  const supabase = createAdminClient();
  const { data: quote } = await supabase
    .from("quotes")
    .select("quote_number, client_name, total, status, is_deleted")
    .eq("public_token", token)
    .single();

  // Token URLs are bearer links to a customer's quote: never indexable.
  const robots = { index: false, follow: false, nocache: true } as const;

  if (!quote || quote.is_deleted || ["draft", "archived", "lost"].includes(quote.status)) {
    return { title: "Quote Not Found", robots };
  }

  return {
    robots,
    title: `Quote ${quote.quote_number} for ${quote.client_name} | SendQuote`,
    description: `View quote ${quote.quote_number} for ₹${Number(quote.total).toLocaleString("en-IN")}`,
    openGraph: {
      title: `Quote ${quote.quote_number} | SendQuote`,
      description: `View your quote from ${quote.client_name}`,
    },
  };
}

export default async function PublicQuotePage({ params }: Props) {
  const { token } = await params;
  const supabase = createAdminClient();
  // Field allowlist ONLY: this payload is serialised to an unauthenticated
  // buyer. Never select("*") here — it leaked internal_notes, client
  // phone/address/email, user_id and tokens into the page payload.
  const { data: quote } = await supabase
    .from("quotes")
    .select(
"id, quote_number, client_name, status, is_deleted, valid_until, subtotal, gst_rate, gst_amount, total, notes, terms, quote_items(id, description, quantity, rate, amount)"
    )
    .eq("public_token", token)
    .single();

  // A public link is revoked when the quote is deleted, archived or lost,
  // and a draft was never sent to the client in the first place.
  if (!quote || quote.is_deleted || ["draft", "archived", "lost"].includes(quote.status)) {
    notFound();
  }

  // Record quote view (non-blocking — fire and forget)
  supabase.rpc("increment_quote_view", { quote_id: quote.id });

  return (
    <div className="min-h-screen bg-gray-50 pb-32">
      <div className="mx-auto max-w-3xl px-4 py-8">
        <PublicQuoteView quote={quote} publicToken={token} />
      </div>
      <DealRoomClient
        quoteId={quote.id}
        publicToken={token}
        quoteNumber={quote.quote_number}
        clientName={quote.client_name}
      />
    </div>
  );
}
