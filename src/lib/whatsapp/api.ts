import "server-only";
import { normalizeIndianPhone, type FollowUpDay } from "@/lib/share";

/**
 * WhatsApp Business API (Meta Cloud API) — integration-ready, env-gated.
 *
 * This module is OFF until the owner completes Meta/BSP signup and sets:
 *   WHATSAPP_TOKEN            (permanent access token, server-only)
 *   WHATSAPP_PHONE_NUMBER_ID  (the sending number's ID from Meta)
 * Optional:
 *   WHATSAPP_API_VERSION      (default "v21.0")
 *
 * When env is missing every send is a no-op that logs and returns
 * { sent: false, reason: "not_configured" } — callers must keep the
 * wa.me / email fallback. Nothing here signs up for anything; setup
 * steps and costs are in docs/whatsapp-business-api-setup.md.
 *
 * Only pre-approved UTILITY templates are sent (quote sent, follow-up
 * reminder, payment receipt). Marketing templates are deliberately not
 * supported: they cost ~7.5× more and need explicit opt-in.
 */

export interface WhatsAppSendResult {
  sent: boolean;
  reason?: "not_configured" | "invalid_phone" | "api_error";
  messageId?: string;
  error?: string;
}

export function isWhatsAppApiConfigured(): boolean {
  return Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
}

/** Template names to create in Meta WhatsApp Manager (utility category). */
export const WHATSAPP_TEMPLATES = {
  quoteSent: "sendquote_quote_sent",
  followUpDay1: "sendquote_followup_day1",
  followUpDay3: "sendquote_followup_day3",
  followUpDay7: "sendquote_followup_day7",
  paymentReceipt: "sendquote_payment_receipt",
} as const;

export function followUpTemplateName(day: FollowUpDay): string {
  return day === 1
    ? WHATSAPP_TEMPLATES.followUpDay1
    : day === 3
      ? WHATSAPP_TEMPLATES.followUpDay3
      : WHATSAPP_TEMPLATES.followUpDay7;
}

async function sendTemplateMessage(args: {
  toPhone: string;
  templateName: string;
  /** Positional {{1}}, {{2}}, … body parameters, in template order. */
  bodyParams: string[];
  languageCode?: string;
}): Promise<WhatsAppSendResult> {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneNumberId) {
    console.warn(
      `[whatsapp] API not configured (WHATSAPP_TOKEN/WHATSAPP_PHONE_NUMBER_ID unset) — skipping ${args.templateName}; use wa.me fallback.`
    );
    return { sent: false, reason: "not_configured" };
  }

  const to = normalizeIndianPhone(args.toPhone);
  if (!to) return { sent: false, reason: "invalid_phone" };

  const version = process.env.WHATSAPP_API_VERSION || "v21.0";
  try {
    const res = await fetch(
      `https://graph.facebook.com/${version}/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to,
          type: "template",
          template: {
            name: args.templateName,
            language: { code: args.languageCode || "en" },
            components: [
              {
                type: "body",
                parameters: args.bodyParams.map((text) => ({ type: "text", text })),
              },
            ],
          },
        }),
      }
    );
    const data = (await res.json().catch(() => ({}))) as {
      messages?: { id: string }[];
      error?: { message?: string };
    };
    if (!res.ok) {
      console.error(`[whatsapp] send failed (${res.status}):`, data.error?.message || "unknown");
      return { sent: false, reason: "api_error", error: data.error?.message || `HTTP ${res.status}` };
    }
    return { sent: true, messageId: data.messages?.[0]?.id };
  } catch (e) {
    console.error("[whatsapp] send threw:", e);
    return { sent: false, reason: "api_error", error: e instanceof Error ? e.message : "unknown" };
  }
}

/** Utility template: "Your quote {{2}} from {{1}} is ready: {{3}}" */
export function sendQuoteSentTemplate(args: {
  toPhone: string;
  businessName: string;
  quoteNumber: string;
  quoteUrl: string;
}): Promise<WhatsAppSendResult> {
  return sendTemplateMessage({
    toPhone: args.toPhone,
    templateName: WHATSAPP_TEMPLATES.quoteSent,
    bodyParams: [args.businessName, args.quoteNumber, args.quoteUrl],
  });
}

/** Utility template: day 1/3/7 follow-up reminder for an unsigned quote. */
export function sendFollowUpTemplate(args: {
  toPhone: string;
  day: FollowUpDay;
  clientName: string;
  businessName: string;
  quoteNumber: string;
  quoteUrl: string;
}): Promise<WhatsAppSendResult> {
  return sendTemplateMessage({
    toPhone: args.toPhone,
    templateName: followUpTemplateName(args.day),
    bodyParams: [args.clientName, args.businessName, args.quoteNumber, args.quoteUrl],
  });
}

/** Utility template: advance/payment receipt. */
export function sendPaymentReceiptTemplate(args: {
  toPhone: string;
  businessName: string;
  amountInr: number;
  quoteNumber: string;
}): Promise<WhatsAppSendResult> {
  return sendTemplateMessage({
    toPhone: args.toPhone,
    templateName: WHATSAPP_TEMPLATES.paymentReceipt,
    bodyParams: [
      args.businessName,
      `₹${Math.round(args.amountInr).toLocaleString("en-IN")}`,
      args.quoteNumber,
    ],
  });
}
