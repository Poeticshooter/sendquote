const BASE = process.env.NEXT_PUBLIC_APP_URL || "https://sendquote.in";

export function getWhatsAppShareUrl(quoteUrl: string, quoteNumber: string, clientName: string) {
  const text = `*Quote ${quoteNumber}* from SendQuote\n\nHi ${clientName}, I've sent you a quote. View & sign here:\n${quoteUrl}\n\nPowered by SendQuote`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function getEmailShareUrl(quoteUrl: string, quoteNumber: string) {
  const subject = `Quote ${quoteNumber} from SendQuote`;
  const body = `View your quote here: ${quoteUrl}`;
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function getQuoteUrl(publicToken: string | null) {
  if (!publicToken) throw new Error("Cannot generate URL: no public token");
  return `${BASE}/q/${publicToken}`;
}

/**
 * WhatsApp message templates with Indian SMB context.
 * These generate a pre-filled wa.me URL with professional copy.
 */
export function getWhatsAppQuoteMessage(params: {
  clientName: string;
  businessName: string;
  subject?: string;
  quoteNumber: string;
  quoteUrl: string;
  total: number;
  validUntil?: string;
}) {
  const subject = params.subject ? ` for ${params.subject}` : "";
  const validDate = params.validUntil ? ` — Valid until ${params.validUntil}` : "";
  const total = `₹${Math.round(params.total).toLocaleString("en-IN")}`;
  const text =
    `Dear ${params.clientName},` +
    `\n\nPlease find your quotation${subject} from ${params.businessName}:` +
    `\n📄 *${params.quoteNumber}* — ${total}${validDate}` +
    `\n\nView & respond here: ${params.quoteUrl}` +
    `\n\nRegards,\n${params.businessName}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function getWhatsAppInvoiceMessage(params: {
  clientName: string;
  businessName: string;
  invoiceNumber: string;
  invoiceUrl: string;
  amount: number;
  dueDate?: string;
}) {
  const due = params.dueDate ? ` — Due by ${params.dueDate}` : "";
  const amount = `₹${Math.round(params.amount).toLocaleString("en-IN")}`;
  const text =
    `Dear ${params.clientName},` +
    `\n\nInvoice *${params.invoiceNumber}* from ${params.businessName} — ${amount}${due}` +
    `\n\nKindly arrange payment at your earliest convenience. Click to view & pay: ${params.invoiceUrl}` +
    `\n\nRegards,\n${params.businessName}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function getWhatsAppPaymentReminder(params: {
  clientName: string;
  businessName: string;
  invoiceNumber: string;
  invoiceUrl: string;
  amount: number;
  daysOverdue: number;
}) {
  const amount = `₹${Math.round(params.amount).toLocaleString("en-IN")}`;
  const text =
    `*Friendly Reminder*` +
    `\n\nDear ${params.clientName},` +
    `\n\nThis is a reminder that Invoice *${params.invoiceNumber}* for ${amount} is ${params.daysOverdue} days overdue.` +
    `\n\nPlease arrange payment at your earliest convenience: ${params.invoiceUrl}` +
    `\n\nIf you've already paid, please ignore this message.\n\nRegards,\n${params.businessName}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/**
 * WhatsApp follow-up templates (day 1 / 3 / 7) + view-alert copy.
 *
 * These are wa.me deep links the studio taps to send from their own
 * WhatsApp Business number — no API, no per-message cost, no ban risk.
 * Automated sending lives in src/lib/whatsapp/api.ts and stays off
 * until the owner configures the WhatsApp Business API (see
 * docs/whatsapp-business-api-setup.md).
 */
export type FollowUpDay = 1 | 3 | 7;

export function getWhatsAppFollowUpMessage(params: {
  day: FollowUpDay;
  clientName: string;
  businessName: string;
  quoteNumber: string;
  quoteUrl: string;
  total?: number;
  /** Client phone in any Indian format; omit to let the sender pick the chat. */
  clientPhone?: string;
}) {
  const total = params.total
    ? ` (${`₹${Math.round(params.total).toLocaleString("en-IN")}`})`
    : "";
  const lines: Record<FollowUpDay, string> = {
    1:
      `Hi ${params.clientName}, just checking you could open your interior quote *${params.quoteNumber}*${total} from ${params.businessName}.\n\n` +
      `You can view it room by room, toggle the optional items, and sign + pay the booking advance on the same link:\n${params.quoteUrl}\n\n` +
      `Any questions on materials or rates, reply here — happy to walk you through it.`,
    3:
      `Hi ${params.clientName}, a quick follow-up on quote *${params.quoteNumber}*${total} from ${params.businessName}.\n\n` +
      `If any room or finish needs changing, tell us here and we will send a revised quote on the same link — no need to start over:\n${params.quoteUrl}\n\n` +
      `We can also adjust scope to fit your budget. What would you like changed?`,
    7:
      `Hi ${params.clientName}, last follow-up from ${params.businessName} on quote *${params.quoteNumber}*${total}.\n\n` +
      `Material rates and our installation slots are held only while the quote is valid. If you are ready, you can sign and pay the booking advance here:\n${params.quoteUrl}\n\n` +
      `If the timing is not right, just reply and we will close this politely — no more reminders.`,
  };
  const phone = normalizeIndianPhone(params.clientPhone);
  const base = phone ? `https://wa.me/${phone}` : "https://wa.me/";
  return `${base}?text=${encodeURIComponent(lines[params.day])}`;
}

/** "Client viewed your quote" alert copy (for the studio, not the client). */
export function getQuoteViewAlertCopy(params: {
  clientName: string;
  quoteNumber: string;
  viewCount: number;
  quoteUrl: string;
}) {
  return (
    `👀 ${params.clientName} just viewed quote ${params.quoteNumber}` +
    (params.viewCount > 1 ? ` (${params.viewCount} views so far)` : "") +
    `. This is the warm moment — send the day-1 follow-up now:\n${params.quoteUrl}`
  );
}

/** Normalize an Indian mobile to wa.me format (91XXXXXXXXXX), else null. */
export function normalizeIndianPhone(phone?: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10 && /^[6-9]/.test(digits)) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return digits;
  if (digits.length === 11 && digits.startsWith("0")) return `91${digits.slice(1)}`;
  return null;
}

/** Direct-to-client wa.me link for the quote itself (phone known). */
export function getWhatsAppQuoteLink(params: {
  clientName: string;
  businessName: string;
  quoteNumber: string;
  quoteUrl: string;
  total: number;
  clientPhone?: string;
  validUntil?: string;
}) {
  const phone = normalizeIndianPhone(params.clientPhone);
  const shareUrl = getWhatsAppQuoteMessage({
    clientName: params.clientName,
    businessName: params.businessName,
    quoteNumber: params.quoteNumber,
    quoteUrl: params.quoteUrl,
    total: params.total,
    validUntil: params.validUntil,
  });
  return phone ? shareUrl.replace("https://wa.me/?", `https://wa.me/${phone}?`) : shareUrl;
}
