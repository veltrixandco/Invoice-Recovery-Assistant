import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth";
import { computeBalanceCents, computeEffectiveStatus } from "@/lib/ar";
import { hasPermission, invoiceAccessWhere } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonError } from "@/lib/api-utils";

const updateInvoiceSchema = z.object({
  action: z
    .enum([
      "ARCHIVE",
      "UNARCHIVE",
      "VOID",
      "WRITE_OFF",
      "MARK_DISPUTED",
      "SEND",
      "DUPLICATE",
      "CREATE_NEXT_CYCLE",
    ])
    .optional(),
  cycleDays: z.coerce.number().int().min(7).max(365).optional(),
  title: z.string().trim().max(150).nullable().optional(),
  status: z
    .enum(["DRAFT", "OPEN", "SENT", "DISPUTED", "VOID", "WRITTEN_OFF", "OVERDUE"])
    .optional(),
  remindersPaused: z.boolean().optional(),
  dueDate: z.string().optional(),
  promisedPaymentDate: z.string().nullable().optional(),
  paymentTerms: z.string().trim().max(120).nullable().optional(),
  paymentInstructions: z.string().trim().max(1000).nullable().optional(),
  paymentLink: z
    .string()
    .trim()
    .max(300)
    .refine(
      (val) => !val || /^https?:\/\//i.test(val),
      "Payment link must start with http:// or https://"
    )
    .nullable()
    .optional(),
  description: z.string().trim().max(500).nullable().optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);

  const { id } = await context.params;
  const invoice = await prisma.invoice.findFirst({
    where: {
      id,
      ...invoiceAccessWhere(ctx.organization.id, ctx.user.id, ctx.role),
    },
    include: {
      client: true,
      lineItems: { orderBy: { sortOrder: "asc" } },
      payments: { orderBy: { paidAt: "desc" } },
      reminderLogs: {
        include: { rule: { select: { name: true } } },
        orderBy: { sentAt: "desc" },
      },
      whatsappLogs: { include: { rule: { select: { name: true } } }, orderBy: { createdAt: "desc" } },
      customerResponses: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!invoice) return jsonError("Invoice not found", 404);

  const auditLogs = await prisma.auditLog.findMany({
    where: {
      organizationId: ctx.organization.id,
      targetType: "Invoice",
      targetId: invoice.id,
    },
    orderBy: { createdAt: "desc" },
    take: 30,
  });

  return NextResponse.json({
    invoice: {
      ...invoice,
      effectiveStatus: computeEffectiveStatus(invoice),
      balanceCents: computeBalanceCents(invoice),
    },
    auditLogs,
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await getSessionContext();
    if (!ctx) return jsonError("Unauthorized", 401);
    if (!hasPermission(ctx.role, "invoices:write")) {
      return jsonError("Permission denied: cannot modify invoice", 403);
    }

    const { id } = await context.params;
    const existing = await prisma.invoice.findFirst({
      where: { id, organizationId: ctx.organization.id },
      include: { lineItems: true },
    });
    if (!existing) return jsonError("Invoice not found", 404);

    const body = await request.json();
    const data = updateInvoiceSchema.parse(body);

    if (data.action === "CREATE_NEXT_CYCLE") {
      const cycleDays = data.cycleDays ?? 30;
      const nextIssueDate = new Date(
        existing.issueDate.getTime() + cycleDays * 86_400_000
      );
      const nextDueDate = new Date(
        existing.dueDate.getTime() + cycleDays * 86_400_000
      );
      const cycleTag = nextIssueDate.toISOString().slice(0, 7).replace("-", "");
      const candidateNumber = `${existing.invoiceNumber}-${cycleTag}`;
      const existingConflict = await prisma.invoice.findUnique({
        where: {
          organizationId_invoiceNumber: {
            organizationId: existing.organizationId,
            invoiceNumber: candidateNumber,
          },
        },
        select: { id: true },
      });
      const nextInvoiceNumber = existingConflict
        ? `${candidateNumber}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`
        : candidateNumber;

      const recurring = await prisma.invoice.create({
        data: {
          organizationId: existing.organizationId,
          clientId: existing.clientId,
          invoiceNumber: nextInvoiceNumber,
          title: existing.title,
          currency: existing.currency,
          subtotalCents: existing.subtotalCents,
          discountCents: existing.discountCents,
          taxLabel: existing.taxLabel,
          taxCents: existing.taxCents,
          totalCents: existing.totalCents,
          paidCents: 0,
          issueDate: nextIssueDate,
          dueDate: nextDueDate,
          status: "DRAFT",
          portalToken: crypto.randomBytes(18).toString("hex"),
          paymentTerms: existing.paymentTerms,
          paymentInstructions: existing.paymentInstructions,
          paymentLink: existing.paymentLink,
          description: existing.description,
          lineItems: {
            create: existing.lineItems.map((li) => ({
              description: li.description,
              quantity: li.quantity,
              unitPriceCents: li.unitPriceCents,
              lineTotalCents: li.lineTotalCents,
              sortOrder: li.sortOrder,
            })),
          },
        },
      });
      await recordAuditLog({
        actorUserId: ctx.user.id,
        organizationId: ctx.organization.id,
        action: "INVOICE_RECURRING_CREATED",
        targetType: "Invoice",
        targetId: recurring.id,
        metadata: { sourceInvoiceId: existing.id, cycleDays },
      });
      return NextResponse.json({ invoice: recurring }, { status: 201 });
    }

    if (data.action === "DUPLICATE") {
      const copyNum = `${existing.invoiceNumber}-COPY-${Math.random()
        .toString(36)
        .slice(2, 5)
        .toUpperCase()}`;
      const duplicated = await prisma.invoice.create({
        data: {
          organizationId: existing.organizationId,
          clientId: existing.clientId,
          invoiceNumber: copyNum,
          title: existing.title,
          currency: existing.currency,
          subtotalCents: existing.subtotalCents,
          discountCents: existing.discountCents,
          taxLabel: existing.taxLabel,
          taxCents: existing.taxCents,
          totalCents: existing.totalCents,
          paidCents: 0,
          issueDate: new Date(),
          dueDate: new Date(Date.now() + 14 * 86_400_000),
          status: "DRAFT",
          portalToken: crypto.randomBytes(18).toString("hex"),
          paymentTerms: existing.paymentTerms,
          paymentInstructions: existing.paymentInstructions,
          paymentLink: existing.paymentLink,
          description: existing.description,
          lineItems: {
            create: existing.lineItems.map((li) => ({
              description: li.description,
              quantity: li.quantity,
              unitPriceCents: li.unitPriceCents,
              lineTotalCents: li.lineTotalCents,
              sortOrder: li.sortOrder,
            })),
          },
        },
      });
      await recordAuditLog({
        actorUserId: ctx.user.id,
        organizationId: ctx.organization.id,
        action: "INVOICE_DUPLICATED",
        targetType: "Invoice",
        targetId: duplicated.id,
        metadata: { sourceInvoiceId: existing.id },
      });
      return NextResponse.json({ invoice: duplicated }, { status: 201 });
    }

    const actionPatch: Record<string, unknown> = {};
    if (data.action === "ARCHIVE") actionPatch.archivedAt = new Date();
    if (data.action === "UNARCHIVE") actionPatch.archivedAt = null;
    if (data.action === "VOID") {
      actionPatch.status = "VOID";
      actionPatch.voidedAt = new Date();
      actionPatch.remindersPaused = true;
    }
    if (data.action === "WRITE_OFF") {
      actionPatch.status = "WRITTEN_OFF";
      actionPatch.remindersPaused = true;
    }
    if (data.action === "MARK_DISPUTED") {
      actionPatch.status = "DISPUTED";
      actionPatch.remindersPaused = true;
    }
    if (data.action === "SEND") {
      actionPatch.status =
        existing.dueDate.getTime() < Date.now() ? "OVERDUE" : "OPEN";
    }

    const updated = await prisma.invoice.update({
      where: { id: existing.id },
      data: {
        ...actionPatch,
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.status ? { status: data.status } : {}),
        ...(data.remindersPaused !== undefined
          ? { remindersPaused: data.remindersPaused }
          : {}),
        ...(data.dueDate ? { dueDate: new Date(data.dueDate) } : {}),
        ...(data.promisedPaymentDate !== undefined
          ? {
              promisedPaymentDate: data.promisedPaymentDate
                ? new Date(data.promisedPaymentDate)
                : null,
            }
          : {}),
        ...(data.paymentTerms !== undefined
          ? { paymentTerms: data.paymentTerms }
          : {}),
        ...(data.paymentInstructions !== undefined
          ? { paymentInstructions: data.paymentInstructions }
          : {}),
        ...(data.paymentLink !== undefined
          ? { paymentLink: data.paymentLink }
          : {}),
        ...(data.description !== undefined
          ? { description: data.description }
          : {}),
      },
    });

    await recordAuditLog({
      actorUserId: ctx.user.id,
      organizationId: ctx.organization.id,
      action: data.action ? `INVOICE_${data.action}` : "INVOICE_UPDATED",
      targetType: "Invoice",
      targetId: updated.id,
      metadata: { status: updated.status },
    });

    return NextResponse.json({
      invoice: {
        ...updated,
        effectiveStatus: computeEffectiveStatus(updated),
        balanceCents: computeBalanceCents(updated),
      },
    });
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
  if (!hasPermission(ctx.role, "invoices:delete")) {
    return jsonError("Permission denied: cannot delete invoice", 403);
  }

  const { id } = await context.params;
  const existing = await prisma.invoice.findFirst({
    where: { id, organizationId: ctx.organization.id },
  });
  if (!existing) return jsonError("Invoice not found", 404);

  if (existing.status !== "DRAFT") {
    return jsonError(
      "Only DRAFT invoices can be permanently deleted. Use Void or Archive for issued invoices to preserve audit history.",
      403
    );
  }

  await prisma.invoice.delete({ where: { id: existing.id } });
  await recordAuditLog({
    actorUserId: ctx.user.id,
    organizationId: ctx.organization.id,
    action: "INVOICE_DRAFT_DELETED",
    targetType: "Invoice",
    targetId: existing.id,
    metadata: { invoiceNumber: existing.invoiceNumber },
  });

  return NextResponse.json({ ok: true });
}
