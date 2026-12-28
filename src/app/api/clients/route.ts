import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth";
import { isSupportedCurrency } from "@/lib/currencies";
import { computeBalanceCents, computeEffectiveStatus } from "@/lib/ar";
import { getPlanDefinition } from "@/lib/plans";
import { hasPermission } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonError } from "@/lib/api-utils";

const clientSchema = z.object({
  companyName: z.string().trim().min(2).max(120),
  contactName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  secondaryEmail: z.string().trim().email().toLowerCase().optional().nullable().or(z.literal("")),
  phone: z.string().trim().max(40).optional().nullable(),
  country: z.string().trim().max(80).optional().nullable(),
  billingAddress: z.string().trim().max(300).optional().nullable(),
  taxId: z.string().trim().max(80).optional().nullable(),
  preferredCurrency: z.string().trim().toUpperCase().default("USD"),
  preferredLanguage: z.string().trim().max(20).default("en"),
  paymentTermsDays: z.coerce.number().int().min(0).max(365).default(30),
  timezone: z.string().trim().max(60).default("UTC"),
  notes: z.string().trim().max(1000).optional().nullable(),
  preferredChannel: z.enum(["EMAIL", "WHATSAPP", "BOTH"]).default("EMAIL"),
  whatsappNumber: z.string().trim().max(40).optional().nullable(),
  whatsappConsentGiven: z.boolean().default(false),
  whatsappConsentSource: z.string().trim().max(200).optional().nullable(),
  status: z.enum(["ACTIVE", "ARCHIVED"]).default("ACTIVE"),
});

export async function GET(request: Request) {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim();
  const statusFilter = searchParams.get("status")?.toUpperCase() || "ACTIVE";

  const clients = await prisma.client.findMany({
    where: {
      organizationId: ctx.organization.id,
      ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
      ...(q
        ? {
            OR: [
              { companyName: { contains: q } },
              { contactName: { contains: q } },
              { email: { contains: q } },
              { taxId: { contains: q } },
            ],
          }
        : {}),
    },
    include: {
      invoices: {
        select: {
          id: true,
          currency: true,
          totalCents: true,
          paidCents: true,
          dueDate: true,
          status: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const now = new Date();
  const enriched = clients.map((client) => {
    let openBalanceCents = 0;
    let overdueCount = 0;
    for (const inv of client.invoices) {
      const status = computeEffectiveStatus(inv, now);
      if (status !== "DRAFT" && status !== "PAID" && status !== "WRITTEN_OFF") {
        openBalanceCents += computeBalanceCents(inv);
      }
      if (status === "OVERDUE") {
        overdueCount += 1;
      }
    }

    return {
      ...client,
      invoiceCount: client.invoices.length,
      overdueCount,
      openBalanceCents,
    };
  });

  return NextResponse.json({ clients: enriched });
}

export async function POST(request: Request) {
  try {
    const ctx = await getSessionContext();
    if (!ctx) return jsonError("Unauthorized", 401);
    if (!hasPermission(ctx.role, "clients:write")) {
      return jsonError("Permission denied: cannot create customers", 403);
    }

    const plan = getPlanDefinition(ctx.organization.planTier);
    const customerCount = await prisma.client.count({
      where: { organizationId: ctx.organization.id, status: "ACTIVE" },
    });
    if (customerCount >= plan.limits.maxCustomers) {
      return jsonError(
        `Your ${plan.name} plan allows up to ${plan.limits.maxCustomers} active customers. Upgrade to add more.`,
        403
      );
    }

    const body = await request.json();
    const data = clientSchema.parse(body);

    if (!isSupportedCurrency(data.preferredCurrency)) {
      return jsonError("Unsupported preferred currency", 400);
    }

    // Duplicate detection by email or taxId within the organization
    const duplicateByEmail = await prisma.client.findFirst({
      where: {
        organizationId: ctx.organization.id,
        email: data.email,
      },
    });
    if (duplicateByEmail) {
      return jsonError(
        `A customer with email "${data.email}" already exists (${duplicateByEmail.companyName})`,
        409
      );
    }

    if (data.taxId) {
      const duplicateByTax = await prisma.client.findFirst({
        where: {
          organizationId: ctx.organization.id,
          taxId: data.taxId,
        },
      });
      if (duplicateByTax) {
        return jsonError(
          `A customer with Tax ID "${data.taxId}" already exists (${duplicateByTax.companyName})`,
          409
        );
      }
    }

    const client = await prisma.client.create({
      data: {
        organizationId: ctx.organization.id,
        companyName: data.companyName,
        contactName: data.contactName,
        email: data.email,
        secondaryEmail: data.secondaryEmail || null,
        phone: data.phone || null,
        country: data.country || null,
        billingAddress: data.billingAddress || null,
        taxId: data.taxId || null,
        preferredCurrency: data.preferredCurrency,
        preferredLanguage: data.preferredLanguage,
        paymentTermsDays: data.paymentTermsDays,
        timezone: data.timezone,
        notes: data.notes || null,
        preferredChannel: data.preferredChannel,
        whatsappNumber: data.whatsappNumber || null,
        whatsappConsentGiven: data.whatsappConsentGiven,
        whatsappConsentAt: data.whatsappConsentGiven ? new Date() : null,
        whatsappConsentSource: data.whatsappConsentGiven ? (data.whatsappConsentSource || "RECORDED_BY_ORGANIZATION") : null,
        status: data.status,
      },
    });

    return NextResponse.json({ client }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
