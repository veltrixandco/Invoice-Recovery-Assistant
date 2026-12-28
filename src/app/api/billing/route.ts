import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { detectActiveBillingProvider } from "@/lib/billing-provider";
import { getPlanDefinition, PLANS } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { jsonError } from "@/lib/api-utils";

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);

  const [
    activeInvoicesCount,
    customersCount,
    reminderRulesCount,
    teamMembersCount,
    subscriptionInvoices,
  ] = await Promise.all([
    prisma.invoice.count({
      where: {
        organizationId: ctx.organization.id,
        archivedAt: null,
        status: {
          in: ["DRAFT", "OPEN", "SENT", "PARTIALLY_PAID", "OVERDUE", "DISPUTED"],
        },
      },
    }),
    prisma.client.count({
      where: { organizationId: ctx.organization.id, status: "ACTIVE" },
    }),
    prisma.reminderRule.count({
      where: { organizationId: ctx.organization.id },
    }),
    prisma.membership.count({
      where: { organizationId: ctx.organization.id },
    }),
    prisma.subscriptionInvoice.findMany({
      where: { organizationId: ctx.organization.id },
      orderBy: { issuedAt: "desc" },
      take: 24,
    }),
  ]);

  const currentPlan = getPlanDefinition(ctx.organization.planTier);
  const activeProvider = detectActiveBillingProvider();
  const trialEndsAt = ctx.organization.trialEndsAt;
  const trialRemainingDays =
    ctx.organization.subscriptionStatus === "TRIALING" && trialEndsAt
      ? Math.max(0, Math.ceil((trialEndsAt.getTime() - Date.now()) / 86_400_000))
      : 0;

  return NextResponse.json({
    currentPlan,
    billingInterval: ctx.organization.billingInterval,
    subscriptionStatus: ctx.organization.subscriptionStatus,
    cancelAtPeriodEnd: ctx.organization.cancelAtPeriodEnd,
    trialStartedAt: ctx.organization.trialStartedAt,
    trialEndsAt: ctx.organization.trialEndsAt,
    trialRemainingDays,
    trialEligible: !ctx.user.trialUsedAt,
    currentPeriodEnd: ctx.organization.currentPeriodEnd,
    activeProvider,
    stripeConfigured: activeProvider === "STRIPE",
    hasStripeSubscription: Boolean(ctx.organization.stripeSubscriptionId),
    annualBillingAvailable: activeProvider === "STRIPE" && Boolean(
      process.env.STRIPE_PRICE_STARTER_ANNUAL &&
      process.env.STRIPE_PRICE_GROWTH_ANNUAL &&
      process.env.STRIPE_PRICE_TEAM_ANNUAL
    ),
    usage: {
      activeInvoices: activeInvoicesCount,
      customers: customersCount,
      reminderRules: reminderRulesCount,
      teamMembers: teamMembersCount,
    },
    subscriptionInvoices,
    plans: Object.values(PLANS),
  });
}
