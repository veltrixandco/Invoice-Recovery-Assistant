import { NextResponse } from "next/server";
import { z } from "zod";
import { clearSessionCookie, getSessionContext, setSessionCookie } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { isSupportedCurrency } from "@/lib/currencies";
import { getPlanDefinition } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonError } from "@/lib/api-utils";

const updateOrgSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  baseCurrency: z.string().trim().toUpperCase().optional(),
  timezone: z.string().trim().min(2).max(60).optional(),
  senderName: z.string().trim().max(100).nullable().optional(),
  senderEmail: z.string().trim().email().nullable().or(z.literal("")).optional(),
  replyToEmail: z.string().trim().email().nullable().or(z.literal("")).optional(),
  businessSignature: z.string().trim().max(500).nullable().optional(),
});

export async function PATCH(request: Request) {
  try {
    const ctx = await getSessionContext();
    if (!ctx) return jsonError("Unauthorized", 401);
    if (!hasPermission(ctx.role, "org:manage_settings")) {
      return jsonError("Permission denied: cannot manage organization settings", 403);
    }

    const body = await request.json();
    const data = updateOrgSchema.parse(body);

    if (data.baseCurrency && !isSupportedCurrency(data.baseCurrency)) {
      return jsonError("Unsupported currency", 400);
    }

    const plan = getPlanDefinition(ctx.organization.planTier);
    if (
      (data.senderEmail !== undefined || data.senderName !== undefined) &&
      !plan.limits.customSenderIdentity
    ) {
      // Allow updating org name/currency, but gate custom sender email on Growth/Team
      if (data.senderEmail && data.senderEmail.length > 0) {
        return jsonError(
          "Custom sender email requires the Growth or Team plan",
          403
        );
      }
    }

    const updated = await prisma.organization.update({
      where: { id: ctx.organization.id },
      data: {
        ...(data.name ? { name: data.name } : {}),
        ...(data.baseCurrency ? { baseCurrency: data.baseCurrency } : {}),
        ...(data.timezone ? { timezone: data.timezone } : {}),
        ...(data.senderName !== undefined
          ? { senderName: data.senderName || null }
          : {}),
        ...(data.senderEmail !== undefined
          ? { senderEmail: data.senderEmail || null }
          : {}),
        ...(data.replyToEmail !== undefined
          ? { replyToEmail: data.replyToEmail || null }
          : {}),
        ...(data.businessSignature !== undefined ? { businessSignature: data.businessSignature || null } : {}),
      },
      select: {
        id: true,
        name: true,
        slug: true,
        website: true,
        businessType: true,
        country: true,
        address: true,
        billingEmail: true,
        logoUrl: true,
        phone: true,
        baseCurrency: true,
        timezone: true,
        defaultPaymentTermsDays: true,
        preferredReminderLang: true,
        businessSignature: true,
        senderName: true,
        senderEmail: true,
        replyToEmail: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ organization: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE() {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);
  if (!hasPermission(ctx.role, "org:delete")) {
    return jsonError("Only the Organisation Owner can delete the organisation", 403);
  }

  await prisma.organization.delete({
    where: { id: ctx.organization.id },
  });

  const nextMembership = await prisma.membership.findFirst({
    where: { userId: ctx.user.id },
    orderBy: { createdAt: "asc" },
  });

  if (nextMembership) {
    await setSessionCookie({
      userId: ctx.user.id,
      organizationId: nextMembership.organizationId,
      role: nextMembership.role,
    });
  } else {
    await clearSessionCookie();
  }

  return NextResponse.json({ ok: true });
}
