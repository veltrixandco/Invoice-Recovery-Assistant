import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth";
import { computeBalanceCents, computeEffectiveStatus } from "@/lib/ar";
import { hasPermission } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import { createOrgNotification } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonError } from "@/lib/api-utils";

const paymentSchema = z.object({
  entryType: z
    .enum(["PAYMENT", "REVERSAL", "REFUND", "ADJUSTMENT"])
    .default("PAYMENT"),
  amountCents: z.coerce
    .number()
    .int()
    .refine((v) => v !== 0, "Amount cannot be zero"),
  paymentMethod: z
    .enum(["BANK_TRANSFER", "CARD", "UPI", "CASH", "CHEQUE", "PAYPAL", "OTHER"])
    .default("BANK_TRANSFER"),
  reference: z.string().trim().max(120).optional().nullable(),
  paidAt: z.string().optional(),
  notes: z.string().trim().max(500).optional().nullable(),
  attachmentName: z.string().trim().max(160).optional().nullable(),
  attachmentData: z.string().max(1_500_000).optional().nullable(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await getSessionContext();
    if (!ctx) return jsonError("Unauthorized", 401);
    if (!hasPermission(ctx.role, "payments:record")) {
      return jsonError("Permission denied: cannot record payments", 403);
    }

    const { id } = await context.params;
    const invoice = await prisma.invoice.findFirst({
      where: { id, organizationId: ctx.organization.id },
    });
    if (!invoice) return jsonError("Invoice not found", 404);
    if (invoice.status === "VOID") {
      return jsonError("Cannot record payment on a VOID invoice", 400);
    }

    const body = await request.json();
    const data = paymentSchema.parse(body);

    const paidAt = data.paidAt ? new Date(data.paidAt) : new Date();
    if (Number.isNaN(paidAt.getTime())) {
      return jsonError("Invalid payment date", 400);
    }

    if (
      (data.entryType === "REVERSAL" ||
        data.entryType === "REFUND" ||
        data.entryType === "ADJUSTMENT") &&
      (!data.notes || data.notes.trim().length < 3)
    ) {
      return jsonError(
        `A reason in notes is required for ${data.entryType.toLowerCase()} entries`,
        400
      );
    }

    let signedAmountCents = data.amountCents;
    if (data.entryType === "PAYMENT") {
      signedAmountCents = Math.abs(data.amountCents);
    } else if (data.entryType === "REVERSAL" || data.entryType === "REFUND") {
      signedAmountCents = -Math.abs(data.amountCents);
    }

    const result = await prisma.$transaction(async (tx) => {
      const currentInvoice = await tx.invoice.findFirst({
        where: { id: invoice.id, organizationId: ctx.organization.id },
      });
      if (!currentInvoice) {
        return { error: jsonError("Invoice not found", 404) } as const;
      }
      if (currentInvoice.status === "VOID") {
        return {
          error: jsonError("Cannot record payment on a VOID invoice", 400),
        } as const;
      }

      if (data.entryType === "PAYMENT") {
        const normalizedRef = data.reference?.trim() || null;
        if (normalizedRef) {
          const duplicateByRef = await tx.paymentRecord.findFirst({
            where: {
              organizationId: ctx.organization.id,
              invoiceId: currentInvoice.id,
              entryType: "PAYMENT",
              amountCents: signedAmountCents,
              reference: normalizedRef,
            },
            select: { id: true },
          });
          if (duplicateByRef) {
            return {
              error: jsonError(
                `Duplicate payment detected with reference "${normalizedRef}" for the same amount.`,
                409
              ),
            } as const;
          }
        } else {
          const recentCutoff = new Date(Date.now() - 60_000);
          const recentDuplicate = await tx.paymentRecord.findFirst({
            where: {
              organizationId: ctx.organization.id,
              invoiceId: currentInvoice.id,
              entryType: "PAYMENT",
              amountCents: signedAmountCents,
              paymentMethod: data.paymentMethod,
              createdAt: { gte: recentCutoff },
            },
            select: { id: true },
          });
          if (recentDuplicate) {
            return {
              error: jsonError(
                "An identical payment was just recorded. Wait a moment or add a unique reference number.",
                409
              ),
            } as const;
          }
        }
      }

      const newPaidCents = Math.max(0, currentInvoice.paidCents + signedAmountCents);
      const isPaidInFull = newPaidCents >= currentInvoice.totalCents;
      const overpaidCents = Math.max(0, newPaidCents - currentInvoice.totalCents);

      const nextStatus = isPaidInFull
        ? "PAID"
        : newPaidCents > 0
        ? computeEffectiveStatus({
            totalCents: currentInvoice.totalCents,
            paidCents: newPaidCents,
            dueDate: currentInvoice.dueDate,
            status: "PARTIALLY_PAID",
          })
        : computeEffectiveStatus({
            totalCents: currentInvoice.totalCents,
            paidCents: 0,
            dueDate: currentInvoice.dueDate,
            status: "OPEN",
          });

      const payment = await tx.paymentRecord.create({
        data: {
          organizationId: ctx.organization.id,
          invoiceId: currentInvoice.id,
          entryType: data.entryType,
          amountCents: signedAmountCents,
          currency: currentInvoice.currency,
          paymentMethod: data.paymentMethod,
          reference: data.reference?.trim() || null,
          paidAt,
          notes: data.notes || null,
          attachmentName: data.attachmentName || null,
          attachmentData: data.attachmentData || null,
        },
      });

      const updatedInvoice = await tx.invoice.update({
        where: { id: currentInvoice.id },
        data: {
          paidCents: newPaidCents,
          status: nextStatus,
          // Always pause reminders when paid in full; preserve existing pause state otherwise.
          remindersPaused: isPaidInFull ? true : currentInvoice.remindersPaused,
        },
      });

      return { payment, updatedInvoice, newPaidCents, overpaidCents } as const;
    });

    if ("error" in result) {
      return result.error;
    }

    await recordAuditLog({
      actorUserId: ctx.user.id,
      organizationId: ctx.organization.id,
      action: `PAYMENT_${data.entryType}`,
      targetType: "Invoice",
      targetId: invoice.id,
      metadata: {
        paymentId: result.payment.id,
        amountCents: signedAmountCents,
        newPaidCents: result.newPaidCents,
        overpaidCents: result.overpaidCents,
        notes: data.notes ?? null,
      },
    });

    await createOrgNotification({
      organizationId: ctx.organization.id,
      category: "PAYMENT_RECORDED",
      title: `Payment recorded on ${invoice.invoiceNumber}`,
      message: `${data.entryType} of ${(Math.abs(signedAmountCents) / 100).toFixed(2)} ${invoice.currency} recorded.`,
      link: `/invoices/${invoice.id}`,
    });

    return NextResponse.json(
      {
        payment: result.payment,
        overpaidCents: result.overpaidCents,
        invoice: {
          ...result.updatedInvoice,
          effectiveStatus: computeEffectiveStatus(result.updatedInvoice),
          balanceCents: computeBalanceCents(result.updatedInvoice),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
