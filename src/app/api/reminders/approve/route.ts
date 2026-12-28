import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth";
import { getPlanDefinition } from "@/lib/plans";
import { hasPermission } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonError } from "@/lib/api-utils";

const approveSchema = z.object({
  automationEnabled: z.boolean(),
  maxRemindersPerInvoice: z.coerce.number().int().min(1).max(30).optional(),
  weekendBehavior: z.enum(["SKIP", "SEND"]).optional(),
  approvalMode: z.enum(["AUTO", "MANUAL_APPROVAL"]).optional(),
  suppressionList: z.string().max(4000).optional().nullable(),
});

export async function POST(request: Request) {
  try {
    const ctx = await getSessionContext();
    if (!ctx) return jsonError("Unauthorized", 401);
    if (!hasPermission(ctx.role, "reminders:configure")) {
      return jsonError("Permission denied: cannot configure reminder automation", 403);
    }

    const body = await request.json();
    const data = approveSchema.parse(body);

    const plan = getPlanDefinition(ctx.organization.planTier);
    if (
      data.automationEnabled &&
      !plan.limits.automatedReminders &&
      ctx.organization.subscriptionStatus !== "TRIALING"
    ) {
      return jsonError(
        `Automated reminder workflows require Starter, Growth, or Team plan (or an active trial).`,
        403
      );
    }

    const updated = await prisma.organization.update({
      where: { id: ctx.organization.id },
      data: {
        automationEnabled: data.automationEnabled,
        ...(data.automationEnabled ? { automationApprovedAt: new Date() } : {}),
        ...(data.maxRemindersPerInvoice !== undefined
          ? { maxRemindersPerInvoice: data.maxRemindersPerInvoice }
          : {}),
        ...(data.weekendBehavior ? { weekendBehavior: data.weekendBehavior } : {}),
        ...(data.approvalMode ? { approvalMode: data.approvalMode } : {}),
        ...(data.suppressionList !== undefined
          ? { suppressionList: data.suppressionList || null }
          : {}),
      },
      select: {
        automationEnabled: true,
        automationApprovedAt: true,
        maxRemindersPerInvoice: true,
        weekendBehavior: true,
        approvalMode: true,
        suppressionList: true,
      },
    });

    await recordAuditLog({
      actorUserId: ctx.user.id,
      organizationId: ctx.organization.id,
      action: data.automationEnabled
        ? "REMINDER_AUTOMATION_APPROVED"
        : "REMINDER_AUTOMATION_PAUSED",
      targetType: "Organization",
      targetId: ctx.organization.id,
    });

    return NextResponse.json({ settings: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
