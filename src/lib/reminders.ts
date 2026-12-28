import { prisma } from "./prisma";
import { formatMoney } from "./currencies";
import { computeBalanceCents, computeEffectiveStatus, diffDaysUtc } from "./ar";
import { createOrgNotification } from "./notifications";
import { sendWhatsAppTemplate } from "./whatsapp";
import { getPlanDefinition } from "./plans";
import {
  detectEmailProvider,
  dispatchViaProvider,
  EmailAttachment,
  EmailProviderMode,
} from "./email-provider";
import { generateInvoicePdfBuffer } from "./invoice-pdf";

export interface TemplateContext {
  clientName: string;
  companyName: string;
  invoiceNumber: string;
  amountDue: string;
  dueDate: string;
  portalLink: string;
  organizationName: string;
  remainingBalance?: string;
  currency?: string;
  daysOverdue?: string;
  businessSignature?: string;
}

const TEMPLATE_VARIABLES = new Set([
  "customer_name", "company_name", "invoice_number", "invoice_amount",
  "currency", "remaining_balance", "due_date", "days_overdue",
  "payment_link", "business_signature", "client_name", "amount_due",
  "portal_link", "organization_name",
]);

export function validateReminderTemplate(template: string) {
  const variables = [...template.matchAll(/{{\s*([a-z_]+)\s*}}/gi)].map((m) => m[1].toLowerCase());
  const remainder = template.replace(/{{\s*[a-z_]+\s*}}/gi, "");
  return variables.every((v) => TEMPLATE_VARIABLES.has(v)) && !remainder.includes("{{") && !remainder.includes("}}");
}

export function renderReminderTemplate(
  template: string,
  ctx: TemplateContext
): string {
  if (!validateReminderTemplate(template)) throw new Error("Template contains an unsupported variable");
  const values: Record<string, string> = {
    customer_name: ctx.clientName, client_name: ctx.clientName,
    company_name: ctx.companyName, invoice_number: ctx.invoiceNumber,
    invoice_amount: ctx.amountDue, amount_due: ctx.amountDue,
    currency: ctx.currency || "", remaining_balance: ctx.remainingBalance || ctx.amountDue,
    due_date: ctx.dueDate, days_overdue: ctx.daysOverdue || "0",
    payment_link: ctx.portalLink, portal_link: ctx.portalLink,
    business_signature: ctx.businessSignature || ctx.organizationName,
    organization_name: ctx.organizationName,
  };
  return template.replace(/{{\s*([a-z_]+)\s*}}/gi, (_match, key: string) =>
    (values[key.toLowerCase()] || "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!)
  );
}

export function isRuleDueForInvoice(
  rule: { triggerType: string; offsetDays: number },
  dueDate: Date,
  now: Date = new Date()
): boolean {
  // daysRelativeToDue > 0 means past due; < 0 means before due; 0 means on due date
  const daysRelativeToDue = diffDaysUtc(now, dueDate);

  if (rule.triggerType === "BEFORE_DUE") {
    const targetDay = -Math.abs(rule.offsetDays);
    return daysRelativeToDue >= targetDay && daysRelativeToDue <= 0;
  }
  if (rule.triggerType === "ON_DUE") {
    return daysRelativeToDue >= 0;
  }
  if (rule.triggerType === "AFTER_DUE") {
    return daysRelativeToDue >= Math.abs(rule.offsetDays);
  }
  return false;
}

export function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
  );
}

export function isResendConfigured() { return Boolean(process.env.RESEND_API_KEY); }

async function dispatchEmail(params: {
  to: string;
  fromName: string;
  fromEmail: string;
  replyTo?: string | null;
  subject: string;
  text: string;
  attachments?: EmailAttachment[];
}): Promise<{
  deliveryMode: EmailProviderMode;
  status: "SENT" | "FAILED";
  providerMessageId?: string;
  error?: string;
}> {
  return dispatchViaProvider({
    to: params.to,
    orgName: params.fromName,
    replyTo: params.replyTo,
    subject: params.subject,
    text: params.text,
    attachments: params.attachments,
  });
}

export function isEmailProviderConfigured(): boolean {
  return detectEmailProvider() !== "LOCAL_OUTBOX";
}

export async function sendEmail(params: {
  to: string; fromName: string; replyTo?: string | null; subject: string; text: string;
}) {
  return dispatchEmail({
    ...params,
    fromEmail: process.env.PLATFORM_SENDER_EMAIL || process.env.SMTP_FROM || "billing@invoicerecovery.local",
  });
}

export function isSuppressedEmail(
  email: string,
  suppressionList: string | null | undefined
): boolean {
  if (!suppressionList) return false;
  const target = email.trim().toLowerCase();
  const entries = suppressionList
    .split(/[\n,;]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return entries.includes(target);
}

export function buildReminderIdempotencyKey(
  invoiceId: string,
  ruleId: string
): string {
  return `rem:${invoiceId}:${ruleId}`;
}

export async function previewDueRemindersForOrganization(
  organizationId: string,
  now: Date = new Date()
) {
  const org = await prisma.organization.findUnique({
    where: { id: organizationId },
    include: {
      reminderRules: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      },
      invoices: {
        where: {
          remindersPaused: false,
          archivedAt: null,
          status: { in: ["OPEN", "SENT", "PARTIALLY_PAID", "OVERDUE"] },
        },
        include: {
          client: true,
          reminderLogs: { select: { ruleId: true, status: true } },
        },
      },
    },
  });

  if (!org) return [];

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const fromName = org.senderName || org.name;
  const fromEmail =
    org.senderEmail || process.env.SMTP_FROM || "billing@invoicerecovery.local";

  const previews: Array<{
    invoiceId: string;
    invoiceNumber: string;
    ruleId: string;
    ruleName: string;
    recipientEmail: string;
    remainingBalance: string;
    scheduledDate: string;
    sendingIdentity: string;
    subject: string;
    body: string;
  }> = [];

  for (const invoice of org.invoices) {
    const balance = computeBalanceCents(invoice);
    const effectiveStatus = computeEffectiveStatus(invoice, now);
    if (
      balance <= 0 ||
      effectiveStatus === "PAID" ||
      effectiveStatus === "DISPUTED" ||
      effectiveStatus === "VOID" ||
      effectiveStatus === "WRITTEN_OFF" ||
      invoice.client.doNotContact ||
      isSuppressedEmail(invoice.client.email, org.suppressionList)
    ) {
      continue;
    }

    const sentCount = invoice.reminderLogs.filter((l) => l.status === "SENT").length;
    if (sentCount >= org.maxRemindersPerInvoice) continue;

    for (const rule of org.reminderRules) {
      const alreadySent = invoice.reminderLogs.some(
        (l) => l.ruleId === rule.id && l.status === "SENT"
      );
      if (alreadySent || !isRuleDueForInvoice(rule, invoice.dueDate, now)) {
        continue;
      }

      const ctx: TemplateContext = {
        clientName: invoice.client.contactName,
        companyName: invoice.client.companyName,
        invoiceNumber: invoice.invoiceNumber,
        amountDue: formatMoney(balance, invoice.currency),
        dueDate: invoice.dueDate.toISOString().slice(0, 10),
        portalLink: `${appUrl}/portal/${invoice.portalToken}`,
        organizationName: org.name,
        businessSignature: org.businessSignature || org.name,
        remainingBalance: formatMoney(balance, invoice.currency),
        currency: invoice.currency,
        daysOverdue: String(Math.max(0, diffDaysUtc(now, invoice.dueDate))),
      };

      previews.push({
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        ruleId: rule.id,
        ruleName: rule.name,
        recipientEmail: invoice.client.email,
        remainingBalance: ctx.amountDue,
        scheduledDate: now.toISOString().slice(0, 10),
        sendingIdentity: `${fromName} <${fromEmail}>`,
        subject: renderReminderTemplate(rule.subjectTemplate, ctx),
        body: renderReminderTemplate(rule.bodyTemplate, ctx),
      });
    }
  }

  return previews;
}

export async function runRemindersForOrganization(
  organizationId: string,
  now: Date = new Date()
) {
  const org = await prisma.organization.findUnique({
    where: { id: organizationId },
    include: {
      reminderRules: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      },
      invoices: {
        where: {
          remindersPaused: false,
          archivedAt: null,
          status: { in: ["OPEN", "SENT", "PARTIALLY_PAID", "OVERDUE"] },
        },
        include: {
          client: true,
          lineItems: { orderBy: { sortOrder: "asc" } },
          reminderLogs: {
            select: { ruleId: true, status: true, idempotencyKey: true },
          },
        },
      },
    },
  });

  if (!org) {
    return { processed: 0, sent: 0, failed: 0, skipped: 0 };
  }

  let effectivePlanTier = org.planTier;
  if (org.subscriptionStatus === "TRIALING") {
    if (!org.trialEndsAt || org.trialEndsAt <= now) {
      const expired = await prisma.organization.updateMany({
        where: {
          id: org.id,
          subscriptionStatus: "TRIALING",
          OR: [{ trialEndsAt: null }, { trialEndsAt: { lte: now } }],
        },
        data: { planTier: "FREE", subscriptionStatus: "EXPIRED", currentPeriodEnd: null },
      });
      if (expired.count) {
        effectivePlanTier = "FREE";
      } else {
        effectivePlanTier = (await prisma.organization.findUniqueOrThrow({ where: { id: org.id } })).planTier;
      }
    }
  }

  if (!getPlanDefinition(effectivePlanTier).limits.automatedReminders) {
    return { processed: 0, sent: 0, failed: 0, skipped: 0, planRestricted: true };
  }

  if (!org.automationEnabled) {
    return {
      processed: 0,
      sent: 0,
      failed: 0,
      skipped: 0,
      approvalRequired: true,
    };
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const fromName = org.senderName || org.name;
  const fromEmail =
    org.senderEmail || process.env.SMTP_FROM || "billing@invoicerecovery.local";

  let processed = 0;
  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const invoice of org.invoices) {
    const effectiveStatus = computeEffectiveStatus(invoice, now);
    const balance = computeBalanceCents(invoice);

    if (effectiveStatus === "OVERDUE" && invoice.status !== "OVERDUE") {
      await prisma.invoice.update({
        where: { id: invoice.id },
        data: { status: "OVERDUE" },
      });
    }

    if (
      balance <= 0 ||
      effectiveStatus === "PAID" ||
      effectiveStatus === "DISPUTED" ||
      effectiveStatus === "VOID" ||
      effectiveStatus === "WRITTEN_OFF" ||
      invoice.client.doNotContact ||
      isSuppressedEmail(invoice.client.email, org.suppressionList)
    ) {
      continue;
    }

    let sentForInvoice = invoice.reminderLogs.filter(
      (l) => l.status === "SENT"
    ).length;

    for (const rule of org.reminderRules) {
      processed += 1;

      if (sentForInvoice >= org.maxRemindersPerInvoice) {
        skipped += 1;
        continue;
      }

      const idempotencyKey = buildReminderIdempotencyKey(invoice.id, rule.id);
      const alreadySent = invoice.reminderLogs.some(
        (log) =>
          (log.idempotencyKey === idempotencyKey || log.ruleId === rule.id) &&
          log.status === "SENT"
      );
      if (alreadySent) {
        skipped += 1;
        continue;
      }

      if (!isRuleDueForInvoice(rule, invoice.dueDate, now)) {
        skipped += 1;
        continue;
      }

      const ctx: TemplateContext = {
        clientName: invoice.client.contactName,
        companyName: invoice.client.companyName,
        invoiceNumber: invoice.invoiceNumber,
        amountDue: formatMoney(balance, invoice.currency),
        dueDate: invoice.dueDate.toISOString().slice(0, 10),
        portalLink: `${appUrl}/portal/${invoice.portalToken}`,
        organizationName: org.name,
        businessSignature: org.businessSignature || org.name,
        remainingBalance: formatMoney(balance, invoice.currency),
        currency: invoice.currency,
        daysOverdue: String(Math.max(0, diffDaysUtc(now, invoice.dueDate))),
      };

      const subject = renderReminderTemplate(rule.subjectTemplate, ctx);
      const body = renderReminderTemplate(rule.bodyTemplate, ctx);
      const wantsEmail = (rule.channel === "EMAIL" || rule.channel === "BOTH") && (invoice.client.preferredChannel === "EMAIL" || invoice.client.preferredChannel === "BOTH");
      const wantsWhatsApp = (rule.channel === "WHATSAPP" || rule.channel === "BOTH") && (invoice.client.preferredChannel === "WHATSAPP" || invoice.client.preferredChannel === "BOTH");
      let whatsappOk = false;
      let whatsappFailed = wantsWhatsApp;
      if (wantsWhatsApp && org.whatsappEnabled && rule.whatsappTemplateName) {
        const wa = await sendWhatsAppTemplate({
          organizationId: org.id, clientId: invoice.client.id, invoiceId: invoice.id, ruleId: rule.id,
          to: invoice.client.whatsappNumber || "", templateName: rule.whatsappTemplateName,
          languageCode: rule.whatsappLanguageCode,
          parameters: [invoice.client.contactName, invoice.invoiceNumber, formatMoney(balance, invoice.currency), invoice.dueDate.toISOString().slice(0, 10), ctx.portalLink],
          body, idempotencyKey: `wa:${idempotencyKey}`,
        });
        whatsappOk = wa.ok;
        whatsappFailed = !wa.ok;
      }
      const doEmail = wantsEmail || (wantsWhatsApp && whatsappFailed && org.whatsappFallbackToEmail);
      let emailLogId: string | null = null;
      if (doEmail) {
        const existingLog = await prisma.reminderLog.findUnique({
          where: { idempotencyKey },
          select: { id: true },
        });
        if (existingLog) {
          const claim = await prisma.reminderLog.updateMany({
            where: { id: existingLog.id, status: "FAILED" },
            data: {
              status: "QUEUED",
              errorMessage: null,
              sentAt: now,
            },
          });
          if (claim.count === 0) {
            skipped += 1;
            continue;
          }
          emailLogId = existingLog.id;
        } else {
          try {
            const claimedLog = await prisma.reminderLog.create({
              data: {
                organizationId: org.id,
                invoiceId: invoice.id,
                ruleId: rule.id,
                idempotencyKey,
                recipientEmail: invoice.client.email,
                subject,
                body,
                deliveryMode: "LOCAL_OUTBOX",
                status: "QUEUED",
                sentAt: now,
              },
              select: { id: true },
            });
            emailLogId = claimedLog.id;
          } catch (error) {
            if (
              error &&
              typeof error === "object" &&
              "code" in error &&
              error.code === "P2002"
            ) {
              skipped += 1;
              continue;
            }
            throw error;
          }
        }
      }
      const dispatch = doEmail ? await (async () => {
        let attachments: EmailAttachment[] | undefined;
        try {
          const pdf = await generateInvoicePdfBuffer({
            ...invoice,
            organization: org,
            client: invoice.client,
          });
          attachments = [
            {
              filename: `invoice-${invoice.invoiceNumber}.pdf`,
              content: pdf,
              contentType: "application/pdf",
            },
          ];
        } catch (err) {
          console.error("Failed to generate reminder PDF attachment", err);
        }
        return dispatchEmail({
          to: invoice.client.email,
          fromName,
          fromEmail,
          replyTo: org.replyToEmail,
          subject,
          text: body,
          attachments,
        });
      })() : { deliveryMode: "LOCAL_OUTBOX" as const, status: whatsappOk ? "SENT" as const : "FAILED" as const, error: wantsWhatsApp ? "WhatsApp reminder could not be delivered." : "No eligible communication channel." };

      if (emailLogId) await prisma.reminderLog.update({
        where: { id: emailLogId },
        data: {
          status: dispatch.status,
          deliveryMode: dispatch.deliveryMode,
          providerMessageId:
            "providerMessageId" in dispatch ? dispatch.providerMessageId ?? null : null,
          errorMessage: dispatch.error ?? null,
          sentAt: now,
        },
      });

      if (dispatch.status === "SENT" || whatsappOk) {
        sent += 1;
        sentForInvoice += 1;
        await createOrgNotification({
          organizationId: org.id,
          category: "REMINDER_SENT",
          title: `Reminder sent for ${invoice.invoiceNumber}`,
          message: `Dispatched to ${invoice.client.email} (${dispatch.deliveryMode}).`,
          link: `/invoices/${invoice.id}`,
        });
      } else {
        failed += 1;
        await createOrgNotification({
          organizationId: org.id,
          category: "EMAIL_FAILED",
          title: `Reminder email failed for ${invoice.invoiceNumber}`,
          message: dispatch.error || `Failed delivery to ${invoice.client.email}.`,
          link: `/invoices/${invoice.id}`,
        });
      }
    }
  }

  return { processed, sent, failed, skipped };
}

export async function sendManualInvoiceReminder(params: {
  organizationId: string;
  invoiceId: string;
  subject?: string;
  body?: string;
}) {
  const invoice = await prisma.invoice.findFirst({
    where: {
      id: params.invoiceId,
      organizationId: params.organizationId,
    },
    include: {
      client: true,
      organization: true,
      lineItems: { orderBy: { sortOrder: "asc" } },
    },
  });

  if (!invoice) {
    throw new Error("Invoice not found");
  }

  const balance = computeBalanceCents(invoice);
  if (balance <= 0) {
    throw new Error("Invoice is already paid in full");
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const ctx: TemplateContext = {
    clientName: invoice.client.contactName,
    companyName: invoice.client.companyName,
    invoiceNumber: invoice.invoiceNumber,
    amountDue: formatMoney(balance, invoice.currency),
    dueDate: invoice.dueDate.toISOString().slice(0, 10),
    portalLink: `${appUrl}/portal/${invoice.portalToken}`,
    organizationName: invoice.organization.name,
    businessSignature: invoice.organization.businessSignature || invoice.organization.name,
    remainingBalance: formatMoney(balance, invoice.currency),
    currency: invoice.currency,
    daysOverdue: String(Math.max(0, diffDaysUtc(new Date(), invoice.dueDate))),
  };

  const defaultSubject = `Payment reminder: Invoice ${ctx.invoiceNumber} (${ctx.amountDue})`;
  const defaultBody = `Hi ${ctx.clientName},\n\nThis is a friendly follow-up regarding invoice ${ctx.invoiceNumber} for ${ctx.amountDue}, due on ${ctx.dueDate}.\n\nYou can view the invoice, confirm a payment date, or reply directly via our secure client portal:\n${ctx.portalLink}\n\nThank you,\n${ctx.organizationName}`;

  const subject = params.subject
    ? renderReminderTemplate(params.subject, ctx)
    : defaultSubject;
  const body = params.body
    ? renderReminderTemplate(params.body, ctx)
    : defaultBody;

  let attachments: EmailAttachment[] | undefined;
  try {
    const pdf = await generateInvoicePdfBuffer(invoice);
    attachments = [
      {
        filename: `invoice-${invoice.invoiceNumber}.pdf`,
        content: pdf,
        contentType: "application/pdf",
      },
    ];
  } catch (err) {
    console.error("Failed to generate manual reminder PDF attachment", err);
  }

  const dispatch = await dispatchEmail({
    to: invoice.client.email,
    fromName: invoice.organization.senderName || invoice.organization.name,
    fromEmail:
      invoice.organization.senderEmail ||
      process.env.SMTP_FROM ||
      "billing@invoicerecovery.local",
    replyTo: invoice.organization.replyToEmail,
    subject,
    text: body,
    attachments,
  });

  const log = await prisma.reminderLog.create({
    data: {
      organizationId: invoice.organizationId,
      invoiceId: invoice.id,
      ruleId: null,
      recipientEmail: invoice.client.email,
      subject,
      body,
      deliveryMode: dispatch.deliveryMode,
      providerMessageId: dispatch.providerMessageId ?? null,
      status: dispatch.status,
      errorMessage: dispatch.error ?? null,
    },
  });

  return log;
}
