import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { jsonError } from "@/lib/api-utils";

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);
  if (!hasPermission(ctx.role, "org:manage_settings")) {
    return jsonError("Admin or Owner access required to export organization data", 403);
  }

  const [organization, clients, invoices, payments, reminderRules, reminderLogs, responses] =
    await Promise.all([
      prisma.organization.findUnique({
        where: { id: ctx.organization.id },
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
          workingDays: true,
          sendingHoursStart: true,
          sendingHoursEnd: true,
          automationEnabled: true,
          automationApprovedAt: true,
          maxRemindersPerInvoice: true,
          weekendBehavior: true,
          approvalMode: true,
          suppressionList: true,
          whatsappEnabled: true,
          whatsappBusinessAccountId: true,
          whatsappPhoneNumberId: true,
          whatsappDisplayPhone: true,
          whatsappFallbackToEmail: true,
          whatsappMonthlyLimit: true,
          onboardingCompleted: true,
          onboardingStep: true,
          senderName: true,
          senderEmail: true,
          replyToEmail: true,
          planTier: true,
          billingInterval: true,
          subscriptionStatus: true,
          trialEndsAt: true,
          currentPeriodEnd: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      prisma.client.findMany({ where: { organizationId: ctx.organization.id } }),
      prisma.invoice.findMany({
        where: { organizationId: ctx.organization.id },
        include: { lineItems: true },
      }),
      prisma.paymentRecord.findMany({ where: { organizationId: ctx.organization.id } }),
      prisma.reminderRule.findMany({ where: { organizationId: ctx.organization.id } }),
      prisma.reminderLog.findMany({ where: { organizationId: ctx.organization.id } }),
      prisma.customerResponse.findMany({ where: { organizationId: ctx.organization.id } }),
    ]);

  await recordAuditLog({
    actorUserId: ctx.user.id,
    organizationId: ctx.organization.id,
    action: "ORG_DATA_EXPORTED",
  });

  const payload = {
    exportedAt: new Date().toISOString(),
    organization,
    clients,
    invoices,
    payments,
    reminderRules,
    reminderLogs,
    responses,
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="org-export-${ctx.organization.slug}.json"`,
    },
  });
}
