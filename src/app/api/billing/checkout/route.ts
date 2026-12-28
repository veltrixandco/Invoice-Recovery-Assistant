import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth";
import {
  createProviderCheckout,
  detectActiveBillingProvider,
  scheduleStripeCancellation,
  updateStripeSubscription,
} from "@/lib/billing-provider";
import { hasPermission } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonError } from "@/lib/api-utils";

const checkoutSchema = z.object({
  action: z.enum(["SWITCH", "START_TRIAL", "CANCEL"]).default("SWITCH"),
  planTier: z.enum(["FREE", "STARTER", "GROWTH", "TEAM"]).optional(),
  billingInterval: z.enum(["MONTHLY", "ANNUAL"]).default("MONTHLY"),
});

const billingOrganizationSelect = {
  id: true,
  name: true,
  planTier: true,
  billingInterval: true,
  subscriptionStatus: true,
  trialStartedAt: true,
  trialEndsAt: true,
  currentPeriodEnd: true,
  cancelAtPeriodEnd: true,
} as const;

export async function POST(request: Request) {
  try {
    const ctx = await getSessionContext();
    if (!ctx) return jsonError("Unauthorized", 401);
    if (!hasPermission(ctx.role, "org:manage_billing")) {
      return jsonError("Only the Organisation Owner can manage billing", 403);
    }

    const body = await request.json();
    const data = checkoutSchema.parse(body);

    if (data.action === "CANCEL" || data.planTier === "FREE") {
      if (ctx.organization.stripeSubscriptionId) {
        const currentPeriodEnd = await scheduleStripeCancellation(ctx.organization.stripeSubscriptionId);
        const updated = await prisma.organization.update({
          where: { id: ctx.organization.id },
          data: { cancelAtPeriodEnd: true, ...(currentPeriodEnd ? { currentPeriodEnd } : {}) },
          select: billingOrganizationSelect,
        });
        await recordAuditLog({
          actorUserId: ctx.user.id,
          organizationId: ctx.organization.id,
          action: "BILLING_SUBSCRIPTION_CANCELED_AT_PERIOD_END",
        });
        return NextResponse.json({ mode: "CANCEL_SCHEDULED", organization: updated });
      }
      const updated = await prisma.organization.update({
        where: { id: ctx.organization.id },
        data: {
          subscriptionStatus: "CANCELED",
          planTier: "FREE",
          cancelAtPeriodEnd: false,
          currentPeriodEnd: null,
        },
        select: billingOrganizationSelect,
      });
      await recordAuditLog({
        actorUserId: ctx.user.id,
        organizationId: ctx.organization.id,
        action: "BILLING_SUBSCRIPTION_CANCELED",
      });
      return NextResponse.json({ mode: "FREE_PLAN", organization: updated });
    }

    const targetTier = data.planTier || "FREE";
    if (data.action === "START_TRIAL") {
      if (targetTier === "FREE") return jsonError("Choose Starter, Growth, or Team to start a paid-plan trial.", 400);
      if (!ctx.user.trialUsedAt && ctx.organization.planTier === "FREE") {
        const startedAt = new Date();
        const endsAt = new Date(startedAt.getTime() + 7 * 86_400_000);
        const organization = await prisma.$transaction(async (tx) => {
          const eligibility = await tx.user.updateMany({
            where: { id: ctx.user.id, trialUsedAt: null },
            data: { trialUsedAt: startedAt },
          });
          if (eligibility.count !== 1) return null;
          return tx.organization.update({
            where: { id: ctx.organization.id },
            data: {
              planTier: targetTier,
              billingInterval: data.billingInterval,
              subscriptionStatus: "TRIALING",
              trialStartedAt: startedAt,
              trialEndsAt: endsAt,
              currentPeriodEnd: null,
              cancelAtPeriodEnd: false,
            },
            select: billingOrganizationSelect,
          });
        });
        if (!organization) return jsonError("Your account has already used its paid-plan trial.", 409);
        await recordAuditLog({
          actorUserId: ctx.user.id,
          organizationId: ctx.organization.id,
          action: "BILLING_TRIAL_STARTED",
          metadata: { planTier: targetTier, trialEndsAt: endsAt.toISOString() },
        });
        return NextResponse.json({ mode: "TRIAL_STARTED", organization });
      }
      return jsonError("Your account has already used its paid-plan trial. Continue with paid checkout instead.", 409);
    }

    const provider = detectActiveBillingProvider();
    if (ctx.organization.stripeSubscriptionId && provider === "STRIPE") {
      const changed = await updateStripeSubscription({
        subscriptionId: ctx.organization.stripeSubscriptionId,
        organizationId: ctx.organization.id,
        planTier: targetTier,
        billingInterval: data.billingInterval,
      });
      const organization = await prisma.organization.update({
        where: { id: ctx.organization.id },
        data: {
          planTier: targetTier,
          billingInterval: data.billingInterval,
          subscriptionStatus: "ACTIVE",
          cancelAtPeriodEnd: false,
          ...(changed.currentPeriodEnd ? { currentPeriodEnd: changed.currentPeriodEnd } : {}),
        },
        select: billingOrganizationSelect,
      });
      await recordAuditLog({
        actorUserId: ctx.user.id,
        organizationId: ctx.organization.id,
        action: "BILLING_PLAN_UPDATED",
        metadata: { provider, planTier: targetTier, billingInterval: data.billingInterval },
      });
      return NextResponse.json({ mode: "STRIPE_SUBSCRIPTION_UPDATED", organization });
    }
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
    return jsonError("Paid checkout is not configured for this plan and billing interval. Your current plan has not changed.", 503);
  } catch (err) {
    return handleApiError(err);
  }
}
