import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth";
import { isSupportedCurrency } from "@/lib/currencies";
import { computeBalanceCents, computeEffectiveStatus, diffDaysUtc } from "@/lib/ar";
import { hasPermission } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonError } from "@/lib/api-utils";

const updateClientSchema = z.object({
  companyName: z.string().trim().min(2).max(120).optional(),
  contactName: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  secondaryEmail: z.string().trim().email().toLowerCase().nullable().or(z.literal("")).optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  country: z.string().trim().max(80).nullable().optional(),
  billingAddress: z.string().trim().max(300).nullable().optional(),
  taxId: z.string().trim().max(80).nullable().optional(),
  preferredCurrency: z.string().trim().toUpperCase().optional(),
  preferredLanguage: z.string().trim().max(20).optional(),
  paymentTermsDays: z.coerce.number().int().min(0).max(365).optional(),
  timezone: z.string().trim().max(60).optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
  status: z.enum(["ACTIVE", "ARCHIVED"]).optional(),
  preferredChannel: z.enum(["EMAIL", "WHATSAPP", "BOTH"]).optional(),
  whatsappNumber: z.string().trim().max(40).nullable().optional(),
  whatsappConsentGiven: z.boolean().optional(),
  whatsappConsentSource: z.string().trim().max(200).nullable().optional(),
  whatsappOptedOut: z.boolean().optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);

  const { id } = await context.params;
  const client = await prisma.client.findFirst({
    where: { id, organizationId: ctx.organization.id },
    include: {
      invoices: {
        include: {
          payments: true,
          reminderLogs: true,
          customerResponses: true,
          whatsappLogs: { orderBy: { createdAt: "desc" } },
        },
        orderBy: { dueDate: "asc" },
      },
    },
  });

  if (!client) return jsonError("Client not found", 404);

  const now = new Date();
  const byCurrency = new Map<
    string,
    {
      currency: string;
      totalInvoicedCents: number;
      totalPaidCents: number;
      outstandingCents: number;
      overdueCents: number;
    }
  >();

  let delaySum = 0;
  let delayCount = 0;
  let lastPaymentDate: Date | null = null;
  let nextDueDate: Date | null = null;

  interface TimelineEvent {
    id: string;
    type: string;
    title: string;
    detail: string;
    timestamp: string;
    invoiceId: string;
    invoiceNumber: string;
  }

  const timeline: TimelineEvent[] = [];

  for (const inv of client.invoices) {
    const status = computeEffectiveStatus(inv, now);
    const balance = computeBalanceCents(inv);

    const entry = byCurrency.get(inv.currency) || {
      currency: inv.currency,
      totalInvoicedCents: 0,
      totalPaidCents: 0,
      outstandingCents: 0,
      overdueCents: 0,
    };

    if (status !== "DRAFT") {
      entry.totalInvoicedCents += inv.totalCents;
      entry.totalPaidCents += inv.paidCents;
    }
    if (status !== "DRAFT" && status !== "PAID" && status !== "WRITTEN_OFF") {
      entry.outstandingCents += balance;
      if (status === "OVERDUE") entry.overdueCents += balance;
      if (!nextDueDate || inv.dueDate < nextDueDate) {
        nextDueDate = inv.dueDate;
      }
    }
    byCurrency.set(inv.currency, entry);

    timeline.push({
      id: `inv-created-${inv.id}`,
      type: "INVOICE_CREATED",
      title: `Invoice ${inv.invoiceNumber} created`,
      detail: `Due ${inv.dueDate.toISOString().slice(0, 10)} (${status})`,
      timestamp: inv.createdAt.toISOString(),
      invoiceId: inv.id,
      invoiceNumber: inv.invoiceNumber,
    });

    for (const p of inv.payments) {
      if (!lastPaymentDate || p.paidAt > lastPaymentDate) {
        lastPaymentDate = p.paidAt;
      }
      if (inv.paidCents >= inv.totalCents) {
        delaySum += diffDaysUtc(p.paidAt, inv.dueDate);
        delayCount += 1;
      }
      timeline.push({
        id: `pay-${p.id}`,
        type: p.amountCents < inv.totalCents ? "PARTIAL_PAYMENT" : "PAYMENT_RECORDED",
        title: `Payment received on ${inv.invoiceNumber}`,
        detail: `${(p.amountCents / 100).toFixed(2)} ${p.currency} via ${p.paymentMethod}`,
        timestamp: p.paidAt.toISOString(),
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
      });
    }

    for (const r of inv.reminderLogs) {
      timeline.push({
        id: `rem-${r.id}`,
        type: "REMINDER_SENT",
        title: `Reminder (${r.status}) for ${inv.invoiceNumber}`,
        detail: r.subject,
        timestamp: r.sentAt.toISOString(),
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
      });
    }

    for (const resp of inv.customerResponses) {
      timeline.push({
        id: `resp-${resp.id}`,
        type: resp.responseType,
        title: `${resp.authorName} (${resp.responseType.replace(/_/g, " ")})`,
        detail: resp.message,
        timestamp: resp.createdAt.toISOString(),
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
      });
    }
    for (const message of inv.whatsappLogs) timeline.push({
      id: `wa-${message.id}`, type: message.direction === "INBOUND" ? "WHATSAPP_REPLY" : "WHATSAPP_REMINDER",
      title: `WhatsApp ${message.direction === "INBOUND" ? "reply" : message.status.toLowerCase()} for ${inv.invoiceNumber}`,
      detail: message.body, timestamp: message.createdAt.toISOString(), invoiceId: inv.id, invoiceNumber: inv.invoiceNumber,
    });
  }

  timeline.sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  return NextResponse.json({
    client: {
      id: client.id,
      companyName: client.companyName,
      contactName: client.contactName,
      email: client.email,
      secondaryEmail: client.secondaryEmail,
      phone: client.phone,
      country: client.country,
      billingAddress: client.billingAddress,
      taxId: client.taxId,
      preferredCurrency: client.preferredCurrency,
      preferredLanguage: client.preferredLanguage,
      paymentTermsDays: client.paymentTermsDays,
      timezone: client.timezone,
      notes: client.notes,
      status: client.status,
      createdAt: client.createdAt,
    },
    stats: {
      invoiceCount: client.invoices.length,
      averagePaymentDelayDays:
        delayCount > 0 ? Math.round(delaySum / delayCount) : null,
      lastPaymentDate,
      nextDueDate,
      byCurrency: Array.from(byCurrency.values()),
    },
    invoices: client.invoices.map((inv) => ({
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      currency: inv.currency,
      totalCents: inv.totalCents,
      paidCents: inv.paidCents,
      balanceCents: computeBalanceCents(inv),
      dueDate: inv.dueDate,
      effectiveStatus: computeEffectiveStatus(inv, now),
    })),
    timeline,
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await getSessionContext();
    if (!ctx) return jsonError("Unauthorized", 401);
    if (!hasPermission(ctx.role, "clients:write")) {
      return jsonError("Permission denied: cannot edit customers", 403);
    }

    const { id } = await context.params;
    const existing = await prisma.client.findFirst({
      where: { id, organizationId: ctx.organization.id },
    });
    if (!existing) return jsonError("Client not found", 404);

    const body = await request.json();
    const data = updateClientSchema.parse(body);

    if (data.preferredCurrency && !isSupportedCurrency(data.preferredCurrency)) {
      return jsonError("Unsupported preferred currency", 400);
    }

    if (data.email && data.email !== existing.email) {
      const dup = await prisma.client.findFirst({
        where: {
          organizationId: ctx.organization.id,
          email: data.email,
          id: { not: existing.id },
        },
      });
      if (dup) {
        return jsonError(
          `Another customer already uses email "${data.email}"`,
          409
        );
      }
    }

    const updated = await prisma.client.update({
      where: { id: existing.id },
      data: {
        ...(data.companyName ? { companyName: data.companyName } : {}),
        ...(data.contactName ? { contactName: data.contactName } : {}),
        ...(data.email ? { email: data.email } : {}),
        ...(data.secondaryEmail !== undefined
          ? { secondaryEmail: data.secondaryEmail || null }
          : {}),
        ...(data.phone !== undefined ? { phone: data.phone || null } : {}),
        ...(data.country !== undefined ? { country: data.country || null } : {}),
        ...(data.billingAddress !== undefined
          ? { billingAddress: data.billingAddress || null }
          : {}),
        ...(data.taxId !== undefined ? { taxId: data.taxId || null } : {}),
        ...(data.preferredCurrency
          ? { preferredCurrency: data.preferredCurrency }
          : {}),
        ...(data.preferredLanguage
          ? { preferredLanguage: data.preferredLanguage }
          : {}),
        ...(data.paymentTermsDays !== undefined
          ? { paymentTermsDays: data.paymentTermsDays }
          : {}),
        ...(data.timezone ? { timezone: data.timezone } : {}),
        ...(data.notes !== undefined ? { notes: data.notes || null } : {}),
        ...(data.status ? { status: data.status } : {}),
        ...(data.preferredChannel ? { preferredChannel: data.preferredChannel } : {}),
        ...(data.whatsappNumber !== undefined ? { whatsappNumber: data.whatsappNumber || null } : {}),
        ...(data.whatsappConsentGiven !== undefined ? { whatsappConsentGiven: data.whatsappConsentGiven, whatsappConsentAt: data.whatsappConsentGiven ? new Date() : null, whatsappConsentSource: data.whatsappConsentGiven ? (data.whatsappConsentSource || existing.whatsappConsentSource || "RECORDED_BY_ORGANIZATION") : null } : {}),
        ...(data.whatsappOptedOut !== undefined ? { whatsappOptedOut: data.whatsappOptedOut, whatsappOptedOutAt: data.whatsappOptedOut ? new Date() : null } : {}),
      },
    });

    return NextResponse.json({ client: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);
  if (!hasPermission(ctx.role, "clients:delete")) {
    return jsonError("Permission denied: cannot delete customers", 403);
  }

  const { id } = await context.params;
  const existing = await prisma.client.findFirst({
    where: { id, organizationId: ctx.organization.id },
  });
  if (!existing) return jsonError("Client not found", 404);

  const invoiceCount = await prisma.invoice.count({
    where: { clientId: existing.id, organizationId: ctx.organization.id },
  });
  if (invoiceCount > 0) {
    return jsonError(
      `Cannot delete a customer with ${invoiceCount} linked invoice(s). Archive the customer instead to preserve invoice, payment, and audit history.`,
      409
    );
  }

  await prisma.client.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}
