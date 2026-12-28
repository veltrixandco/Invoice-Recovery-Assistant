import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth";
import { isSupportedCurrency } from "@/lib/currencies";
import { getPlanDefinition } from "@/lib/plans";
import {
  calculateInvoiceTotals,
  computeBalanceCents,
  computeEffectiveStatus,
} from "@/lib/ar";
import { hasPermission, invoiceAccessWhere } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonError } from "@/lib/api-utils";

const lineItemSchema = z.object({
  description: z.string().trim().min(1).max(200),
  quantity: z.coerce.number().positive(),
  unitPriceCents: z.coerce.number().int().min(0),
});

const createInvoiceSchema = z.object({
  clientId: z.string().min(1),
  invoiceNumber: z.string().trim().min(1).max(60),
  title: z.string().trim().max(150).optional().nullable(),
  currency: z.string().trim().toUpperCase().default("USD"),
  lineItems: z.array(lineItemSchema).optional(),
  subtotalCents: z.coerce.number().int().min(0).optional(),
  discountCents: z.coerce.number().int().min(0).default(0),
  taxLabel: z.string().trim().max(60).optional().nullable(),
  taxCents: z.coerce.number().int().min(0).default(0),
  issueDate: z.string().min(1),
  dueDate: z.string().min(1),
  status: z.enum(["DRAFT", "OPEN", "SENT"]).default("OPEN"),
  paymentTerms: z.string().trim().max(120).optional().nullable(),
  paymentInstructions: z.string().trim().max(1000).optional().nullable(),
  paymentLink: z
    .string()
    .trim()
    .max(300)
    .refine(
      (val) => !val || /^https?:\/\//i.test(val),
      "Payment link must start with http:// or https://"
    )
    .optional()
    .nullable(),
  attachmentName: z.string().trim().max(160).optional().nullable(),
  attachmentData: z.string().max(1_500_000).optional().nullable(),
  description: z.string().trim().max(500).optional().nullable(),
  externalRef: z.string().trim().max(120).optional().nullable(),
});

export async function GET(request: Request) {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);

  const { searchParams } = new URL(request.url);
  const statusFilter = searchParams.get("status")?.toUpperCase();
  const clientId = searchParams.get("clientId");
  const includeArchived = searchParams.get("archived") === "true";
  const q = searchParams.get("q")?.trim().toLowerCase();

  const invoices = await prisma.invoice.findMany({
    where: {
      ...invoiceAccessWhere(ctx.organization.id, ctx.user.id, ctx.role),
      ...(clientId ? { clientId } : {}),
      ...(!includeArchived ? { archivedAt: null } : {}),
    },
    include: {
      client: {
        select: { id: true, companyName: true, contactName: true, email: true },
      },
      _count: {
        select: {
          reminderLogs: true,
          customerResponses: true,
          payments: true,
          lineItems: true,
        },
      },
    },
    orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
  });

  const now = new Date();
  let enriched = invoices.map((inv) => {
    const effectiveStatus = computeEffectiveStatus(inv, now);
    const balanceCents = computeBalanceCents(inv);
    return {
      ...inv,
      effectiveStatus,
      balanceCents,
    };
  });

  if (statusFilter && statusFilter !== "ALL") {
    enriched = enriched.filter((inv) => inv.effectiveStatus === statusFilter);
  }

  if (q) {
    enriched = enriched.filter(
      (inv) =>
        inv.invoiceNumber.toLowerCase().includes(q) ||
        (inv.title && inv.title.toLowerCase().includes(q)) ||
        inv.client.companyName.toLowerCase().includes(q) ||
        inv.client.contactName.toLowerCase().includes(q) ||
        inv.client.email.toLowerCase().includes(q)
    );
  }

  return NextResponse.json({ invoices: enriched });
}

export async function POST(request: Request) {
  try {
    const ctx = await getSessionContext();
    if (!ctx) return jsonError("Unauthorized", 401);
    if (!hasPermission(ctx.role, "invoices:write")) {
      return jsonError("Permission denied: cannot create invoices", 403);
    }

    const plan = getPlanDefinition(ctx.organization.planTier);
    const activeCount = await prisma.invoice.count({
      where: {
        organizationId: ctx.organization.id,
        archivedAt: null,
        status: {
          in: ["DRAFT", "OPEN", "SENT", "PARTIALLY_PAID", "OVERDUE", "DISPUTED"],
        },
      },
    });

    if (activeCount >= plan.limits.maxActiveInvoices) {
      return jsonError(
        `Your ${plan.name} plan supports up to ${plan.limits.maxActiveInvoices} active invoices. Upgrade to add more.`,
        403
      );
    }

    const body = await request.json();
    const data = createInvoiceSchema.parse(body);

    if (!isSupportedCurrency(data.currency)) {
      return jsonError("Unsupported invoice currency", 400);
    }

    const client = await prisma.client.findFirst({
      where: { id: data.clientId, organizationId: ctx.organization.id },
    });
    if (!client) {
      return jsonError("Client not found in this organization", 404);
    }

    const existingNumber = await prisma.invoice.findUnique({
      where: {
        organizationId_invoiceNumber: {
          organizationId: ctx.organization.id,
          invoiceNumber: data.invoiceNumber,
        },
      },
    });
    if (existingNumber) {
      return jsonError(
        `Invoice number ${data.invoiceNumber} already exists`,
        409
      );
    }

    const issueDate = new Date(data.issueDate);
    const dueDate = new Date(data.dueDate);
    if (Number.isNaN(issueDate.getTime()) || Number.isNaN(dueDate.getTime())) {
      return jsonError("Invalid issueDate or dueDate", 400);
    }

    let subtotalCents = data.subtotalCents ?? 0;
    let discountCents = data.discountCents;
    let taxCents = data.taxCents;
    let totalCents = Math.max(0, subtotalCents - discountCents) + taxCents;
    let computedItems: Array<{
      description: string;
      quantity: number;
      unitPriceCents: number;
      lineTotalCents: number;
      sortOrder: number;
    }> = [];

    if (data.lineItems && data.lineItems.length > 0) {
      const calc = calculateInvoiceTotals(
        data.lineItems,
        data.discountCents,
        data.taxCents
      );
      subtotalCents = calc.subtotalCents;
      discountCents = calc.discountCents;
      taxCents = calc.taxCents;
      totalCents = calc.totalCents;
      computedItems = calc.lineItems;
    }

    if (totalCents <= 0) {
      return jsonError("Invoice total must be greater than zero", 400);
    }

    const portalToken = crypto.randomBytes(18).toString("hex");
    const initialStatus =
      data.status !== "DRAFT" && dueDate.getTime() < Date.now()
        ? "OVERDUE"
        : data.status;

    const invoice = await prisma.invoice.create({
      data: {
        organizationId: ctx.organization.id,
        clientId: client.id,
        invoiceNumber: data.invoiceNumber,
        title: data.title || null,
        currency: data.currency,
        subtotalCents,
        discountCents,
        taxLabel: data.taxLabel || null,
        taxCents,
        totalCents,
        paidCents: 0,
        issueDate,
        dueDate,
        status: initialStatus,
        portalToken,
        paymentTerms: data.paymentTerms || null,
        paymentInstructions: data.paymentInstructions || null,
        paymentLink: data.paymentLink || null,
        attachmentName: data.attachmentName || null,
        attachmentData: data.attachmentData || null,
        description: data.description || null,
        externalRef: data.externalRef || null,
        ...(computedItems.length > 0
          ? { lineItems: { create: computedItems } }
          : {}),
      },
      include: {
        client: {
          select: { id: true, companyName: true, contactName: true, email: true },
        },
        lineItems: true,
      },
    });

    await recordAuditLog({
      actorUserId: ctx.user.id,
      organizationId: ctx.organization.id,
      action: "INVOICE_CREATED",
      targetType: "Invoice",
      targetId: invoice.id,
      metadata: { invoiceNumber: invoice.invoiceNumber, totalCents, currency: invoice.currency },
    });

    return NextResponse.json(
      {
        invoice: {
          ...invoice,
          effectiveStatus: computeEffectiveStatus(invoice),
          balanceCents: computeBalanceCents(invoice),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
