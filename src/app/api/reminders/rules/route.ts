import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { getPlanDefinition } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonError } from "@/lib/api-utils";
import { validateReminderTemplate } from "@/lib/reminders";

const ruleSchema = z.object({
  name: z.string().trim().min(2).max(100),
  triggerType: z.enum(["BEFORE_DUE", "ON_DUE", "AFTER_DUE"]),
  offsetDays: z.coerce.number().int().min(0).max(365).default(0),
  subjectTemplate: z.string().trim().min(3).max(200),
  bodyTemplate: z.string().trim().min(10).max(4000),
  isActive: z.boolean().default(true),
  channel: z.enum(["EMAIL", "WHATSAPP", "BOTH"]).default("EMAIL"),
  whatsappTemplateName: z.string().trim().max(512).optional().nullable(),
  whatsappLanguageCode: z.string().trim().max(20).default("en_US"),
});

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);

  const rules = await prisma.reminderRule.findMany({
    where: { organizationId: ctx.organization.id },
    include: {
      _count: { select: { reminderLogs: true } },
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  return NextResponse.json({ rules });
}

export async function POST(request: Request) {
  try {
    const ctx = await getSessionContext();
    if (!ctx) return jsonError("Unauthorized", 401);
    if (!hasPermission(ctx.role, "reminders:configure")) {
      return jsonError("Permission denied: cannot configure reminder rules", 403);
    }

    const plan = getPlanDefinition(ctx.organization.planTier);
    const currentCount = await prisma.reminderRule.count({
      where: { organizationId: ctx.organization.id },
    });

    if (currentCount >= plan.limits.maxReminderRules) {
      return jsonError(
        `Your ${plan.name} plan allows up to ${plan.limits.maxReminderRules} reminder rules. Upgrade to add more.`,
        403
      );
    }

    const body = await request.json();
    const data = ruleSchema.parse(body);
    if (!validateReminderTemplate(data.subjectTemplate) || !validateReminderTemplate(data.bodyTemplate)) return jsonError("Template contains an unsupported variable", 400);

    const rule = await prisma.reminderRule.create({
      data: {
        organizationId: ctx.organization.id,
        name: data.name,
        triggerType: data.triggerType,
        offsetDays: data.triggerType === "ON_DUE" ? 0 : data.offsetDays,
        channel: data.channel,
        whatsappTemplateName: data.whatsappTemplateName || null,
        whatsappLanguageCode: data.whatsappLanguageCode,
        subjectTemplate: data.subjectTemplate,
        bodyTemplate: data.bodyTemplate,
        isActive: data.isActive,
        sortOrder: currentCount + 1,
      },
    });

    return NextResponse.json({ rule }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
