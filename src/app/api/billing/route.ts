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

  return NextResponse.json({
    currentPlan,
    billingInterval: ctx.organization.billingInterval,
    subscriptionStatus: ctx.organization.subscriptionStatus,
    trialEndsAt: ctx.organization.trialEndsAt,
    currentPeriodEnd: ctx.organization.currentPeriodEnd,
    activeProvider,
    stripeConfigured: activeProvider === "STRIPE",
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
