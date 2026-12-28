import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth";
import {
  createProviderCheckout,
  detectActiveBillingProvider,
} from "@/lib/billing-provider";
import { getPlanPriceCents } from "@/lib/plans";
import { hasPermission } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonError } from "@/lib/api-utils";

const checkoutSchema = z.object({
  action: z.enum(["SWITCH", "CANCEL"]).default("SWITCH"),
  planTier: z.enum(["FREE", "STARTER", "GROWTH", "TEAM"]).optional(),
  billingInterval: z.enum(["MONTHLY", "ANNUAL"]).default("MONTHLY"),
});

export async function POST(request: Request) {
  try {
    const ctx = await getSessionContext();
    if (!ctx) return jsonError("Unauthorized", 401);
    if (!hasPermission(ctx.role, "org:manage_billing")) {
      return jsonError("Only the Organisation Owner can manage billing", 403);
    }

    const body = await request.json();
    const data = checkoutSchema.parse(body);

    if (data.action === "CANCEL") {
      const updated = await prisma.organization.update({
        where: { id: ctx.organization.id },
        data: {
          subscriptionStatus: "CANCELED",
          planTier: "FREE",
        },
      });
      await recordAuditLog({
        actorUserId: ctx.user.id,
        organizationId: ctx.organization.id,
        action: "BILLING_SUBSCRIPTION_CANCELED",
      });
      return NextResponse.json({
        mode: "SANDBOX_DIRECT",
        organization: updated,
      });
    }

    const targetTier = data.planTier || "FREE";
    const provider = detectActiveBillingProvider();
    const checkout = await createProviderCheckout({
      provider,
      organizationId: ctx.organization.id,
      userEmail: ctx.user.email,
      planTier: targetTier,
      billingInterval: data.billingInterval,
    });

    if (checkout.mode === "REDIRECT" && checkout.checkoutUrl) {
      return NextResponse.json({
        mode: "STRIPE_CHECKOUT",
        provider: checkout.provider,
        checkoutUrl: checkout.checkoutUrl,
      });
    }

    // Sandbox / pilot billing mode
    const priceCents = getPlanPriceCents(targetTier, data.billingInterval);
    const periodDays = data.billingInterval === "ANNUAL" ? 365 : 30;

    const updated = await prisma.$transaction(async (tx) => {
      const org = await tx.organization.update({
        where: { id: ctx.organization.id },
        data: {
          planTier: targetTier,
          billingInterval: data.billingInterval,
          subscriptionStatus: "ACTIVE",
          currentPeriodEnd:
            targetTier === "FREE"
              ? null
              : new Date(Date.now() + periodDays * 86_400_000),
        },
      });

      if (priceCents > 0) {
        await tx.subscriptionInvoice.create({
          data: {
            organizationId: ctx.organization.id,
            planTier: targetTier,
            billingInterval: data.billingInterval,
            amountCents: priceCents,
            currency: "USD",
            status: "PAID",
          },
        });
      }

      return org;
    });

    await recordAuditLog({
      actorUserId: ctx.user.id,
      organizationId: ctx.organization.id,
      action: "BILLING_PLAN_UPDATED",
      metadata: {
        provider,
        planTier: targetTier,
        billingInterval: data.billingInterval,
      },
    });

    return NextResponse.json({
      mode: "SELF_HOSTED_PLAN_UPDATE",
      provider,
      organization: updated,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
