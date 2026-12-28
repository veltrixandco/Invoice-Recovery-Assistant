import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isSmtpConfigured } from "@/lib/reminders";
import { recordAuditLog } from "@/lib/audit";
import { handleApiError, jsonError } from "@/lib/api-utils";

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);
  if (!ctx.user.isPlatformAdmin) {
    return jsonError("Platform administrator access required", 403);
  }

  const [
    organizations,
    users,
    sentEmails,
    failedEmails,
    skippedEmails,
    failedJobs,
    supportRequests,
    auditLogs,
  ] = await Promise.all([
    prisma.organization.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        planTier: true,
        subscriptionStatus: true,
        trialEndsAt: true,
        onboardingCompleted: true,
        createdAt: true,
        _count: {
          select: {
            memberships: true,
            invoices: true,
            clients: true,
            reminderLogs: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        mfaEnabled: true,
        isPlatformAdmin: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.reminderLog.count({ where: { status: "SENT" } }),
    prisma.reminderLog.count({ where: { status: "FAILED" } }),
    prisma.reminderLog.count({ where: { status: "SKIPPED" } }),
    prisma.reminderLog.findMany({
      where: { status: "FAILED" },
      select: {
        id: true,
        organizationId: true,
        deliveryMode: true,
        errorMessage: true,
        sentAt: true,
      },
      orderBy: { sentAt: "desc" },
      take: 25,
    }),
    prisma.supportRequest.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  return NextResponse.json({
    organizations,
    users,
    emailStats: {
      sent: sentEmails,
      failed: failedEmails,
      skipped: skippedEmails,
    },
    failedJobs,
    supportRequests,
    auditLogs,
    systemHealth: {
      database: "OK",
      smtpConfigured: isSmtpConfigured(),
      stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
      uptimeSeconds: Math.floor(process.uptime()),
    },
  });
}

const adminActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("UPDATE_ORG_SUBSCRIPTION"),
    organizationId: z.string().min(1),
    planTier: z.enum(["FREE", "STARTER", "GROWTH", "TEAM"]),
    subscriptionStatus: z.enum(["ACTIVE", "TRIALING", "PAST_DUE", "CANCELED", "EXPIRED"]),
    extendTrialDays: z.coerce.number().int().min(0).max(90).optional(),
  }),
  z.object({
    action: z.literal("UPDATE_SUPPORT_REQUEST"),
    supportRequestId: z.string().min(1),
    status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED"]),
    grantSupportAccessHours: z.coerce.number().int().min(0).max(24).optional(),
  }),
]);

export async function PATCH(request: Request) {
  try {
    const ctx = await getSessionContext();
    if (!ctx) return jsonError("Unauthorized", 401);
    if (!ctx.user.isPlatformAdmin) {
      return jsonError("Platform administrator access required", 403);
    }

    const body = await request.json();
    const data = adminActionSchema.parse(body);

    if (data.action === "UPDATE_ORG_SUBSCRIPTION") {
      const now = new Date();
      const updated = await prisma.organization.update({
        where: { id: data.organizationId },
        data: {
          planTier: data.planTier,
          subscriptionStatus: data.subscriptionStatus,
          ...(data.subscriptionStatus === "TRIALING"
            ? {
                trialStartedAt: now,
                trialEndsAt: new Date(
                  now.getTime() + (data.extendTrialDays || 14) * 86_400_000
                ),
              }
            : {}),
        },
        select: { id: true, planTier: true, subscriptionStatus: true, trialStartedAt: true, trialEndsAt: true },
      });

      if (data.subscriptionStatus === "TRIALING") {
        const ownerMembership = await prisma.membership.findFirst({
          where: { organizationId: data.organizationId, role: "OWNER" },
          orderBy: { createdAt: "asc" },
          select: { userId: true },
        });
        if (ownerMembership) {
          await prisma.user.updateMany({
            where: { id: ownerMembership.userId, trialUsedAt: null },
            data: { trialUsedAt: now },
          });
        }
      }

      await recordAuditLog({
        actorUserId: ctx.user.id,
        organizationId: data.organizationId,
        action: "ADMIN_UPDATED_SUBSCRIPTION",
        targetType: "Organization",
        targetId: data.organizationId,
        metadata: {
          planTier: data.planTier,
          subscriptionStatus: data.subscriptionStatus,
          extendTrialDays: data.extendTrialDays ?? 0,
        },
      });

      return NextResponse.json({ organization: updated });
    }

    const accessUntil =
      data.grantSupportAccessHours && data.grantSupportAccessHours > 0
        ? new Date(Date.now() + data.grantSupportAccessHours * 3_600_000)
        : undefined;

    const updatedTicket = await prisma.supportRequest.update({
      where: { id: data.supportRequestId },
      data: {
        status: data.status,
        ...(accessUntil ? { supportAccessGrantedUntil: accessUntil } : {}),
      },
    });

    await recordAuditLog({
      actorUserId: ctx.user.id,
      organizationId: updatedTicket.organizationId,
      action: "ADMIN_UPDATED_SUPPORT_REQUEST",
      targetType: "SupportRequest",
      targetId: updatedTicket.id,
      metadata: {
        status: data.status,
        supportAccessGrantedUntil: accessUntil?.toISOString() ?? null,
      },
    });

    return NextResponse.json({ supportRequest: updatedTicket });
  } catch (err) {
    return handleApiError(err);
  }
}
