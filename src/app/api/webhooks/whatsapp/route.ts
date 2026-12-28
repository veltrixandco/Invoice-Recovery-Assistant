import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyMetaWebhook, normalizeWhatsAppNumber } from "@/lib/whatsapp";
import { isSuppressedEmail, sendManualInvoiceReminder, sendEmail } from "@/lib/reminders";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const challenge = url.searchParams.get("hub.challenge");
  if (url.searchParams.get("hub.mode") !== "subscribe" || !challenge || url.searchParams.get("hub.verify_token") !== process.env.META_WEBHOOK_VERIFY_TOKEN) return new Response("Forbidden", { status: 403 });
  return new Response(challenge, { status: 200, headers: { "Content-Type": "text/plain" } });
}

export async function POST(request: Request) {
  const raw = await request.text();
  const secret = process.env.META_APP_SECRET;
  if (!secret || !verifyMetaWebhook(raw, request.headers.get("x-hub-signature-256"), secret)) return new Response("Invalid signature", { status: 401 });
  let payload: { entry?: Array<{ changes?: Array<{ value?: { metadata?: { phone_number_id?: string }; statuses?: Array<{ id: string; status: string; errors?: Array<{ title?: string }> }>; messages?: Array<{ id: string; from: string; timestamp: string; type: string; text?: { body?: string } }> } }> }> };
  try { payload = JSON.parse(raw); } catch { return new Response("Invalid JSON", { status: 400 }); }
  for (const entry of payload.entry || []) for (const change of entry.changes || []) {
    const value = change.value;
    const phoneId = value?.metadata?.phone_number_id;
    if (!phoneId) continue;
    const org = await prisma.organization.findFirst({ where: { whatsappPhoneNumberId: phoneId, whatsappEnabled: true } });
    if (!org) continue;
    for (const status of value.statuses || []) {
      const mapped = ({ sent: "SENT", delivered: "DELIVERED", read: "READ", failed: "FAILED" } as Record<string, string>)[status.status];
      if (!mapped) continue;
      const log = await prisma.whatsAppMessageLog.findUnique({ where: { waMessageId: status.id } });
      if (!log || log.organizationId !== org.id) continue;
      const rank: Record<string, number> = { QUEUED: 0, SENT: 1, DELIVERED: 2, READ: 3, FAILED: 3, REJECTED: 3 };
      if ((rank[mapped] ?? 0) >= (rank[log.status] ?? 0)) await prisma.whatsAppMessageLog.update({ where: { id: log.id }, data: { status: mapped, errorMessage: status.errors?.[0]?.title || null } });
      if (mapped === "FAILED" && org.whatsappFallbackToEmail && !log.fallbackEmailTriggered && log.invoiceId) {
        const claim = await prisma.whatsAppMessageLog.updateMany({ where: { id: log.id, fallbackEmailTriggered: false }, data: { fallbackEmailTriggered: true } });
        if (claim.count) {
          const emailLog = await prisma.reminderLog.findFirst({ where: { invoiceId: log.invoiceId, ruleId: log.ruleId, organizationId: org.id } });
          const client = log.clientId ? await prisma.client.findFirst({ where: { id: log.clientId, organizationId: org.id } }) : null;
          if (client && !client.doNotContact && !isSuppressedEmail(client.email, org.suppressionList)) {
            if (emailLog) await sendManualInvoiceReminder({ organizationId: org.id, invoiceId: log.invoiceId, subject: emailLog.subject, body: emailLog.body });
            else if (log.body) {
              const invoice = await prisma.invoice.findFirst({ where: { id: log.invoiceId, organizationId: org.id } });
              if (invoice) await sendEmail({
                to: client.email, fromName: org.senderName || org.name, replyTo: org.replyToEmail,
                subject: `Payment reminder: invoice ${invoice.invoiceNumber}`,
                text: `${log.body}\n\nWhatsApp delivery failed. We are following up by email instead.\n${org.businessSignature || org.name}`,
              });
            }
          }
        }
      }
    }
    for (const message of value.messages || []) {
      const phone = normalizeWhatsAppNumber(message.from);
      const candidates = await prisma.client.findMany({ where: { organizationId: org.id, whatsappNumber: { not: null } } });
      const matched = candidates.find(client => normalizeWhatsAppNumber(client.whatsappNumber || "") === phone) || null;
      const text = message.text?.body?.trim() || `Customer sent a WhatsApp ${message.type} message.`;
      if (matched && /^(STOP|UNSUBSCRIBE|CANCEL|END|QUIT)$/i.test(text)) await prisma.client.update({ where: { id: matched.id }, data: { whatsappOptedOut: true, whatsappOptedOutAt: new Date() } });
      const invoice = matched ? await prisma.invoice.findFirst({ where: { organizationId: org.id, clientId: matched.id, status: { in: ["OPEN", "SENT", "PARTIALLY_PAID", "OVERDUE"] } }, orderBy: { dueDate: "asc" } }) : null;
      await prisma.whatsAppMessageLog.upsert({
        where: { waMessageId: message.id },
        update: {},
        create: { organizationId: org.id, clientId: matched?.id, invoiceId: invoice?.id, waMessageId: message.id, direction: "INBOUND", recipientPhone: phone, body: text.slice(0, 4000), status: "RECEIVED" },
      });
    }
  }
  return NextResponse.json({ received: true });
}
