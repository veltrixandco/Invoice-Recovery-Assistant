import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonError } from "@/lib/api-utils";
import { validateReminderTemplate } from "@/lib/reminders";

const patchRuleSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  triggerType: z.enum(["BEFORE_DUE", "ON_DUE", "AFTER_DUE"]).optional(),
  offsetDays: z.coerce.number().int().min(0).max(365).optional(),
  subjectTemplate: z.string().trim().min(3).max(200).optional(),
  bodyTemplate: z.string().trim().min(10).max(4000).optional(),
  isActive: z.boolean().optional(),
  channel: z.enum(["EMAIL", "WHATSAPP", "BOTH"]).optional(),
  whatsappTemplateName: z.string().trim().max(512).nullable().optional(),
  whatsappLanguageCode: z.string().trim().max(20).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await getSessionContext();
    if (!ctx) return jsonError("Unauthorized", 401);
    if (!hasPermission(ctx.role, "reminders:configure")) {
      return jsonError("Permission denied: cannot configure reminder rules", 403);
    }

    const { id } = await context.params;
    const existing = await prisma.reminderRule.findFirst({
      where: { id, organizationId: ctx.organization.id },
    });
    if (!existing) return jsonError("Reminder rule not found", 404);

    const body = await request.json();
    const data = patchRuleSchema.parse(body);
    if ((data.subjectTemplate && !validateReminderTemplate(data.subjectTemplate)) || (data.bodyTemplate && !validateReminderTemplate(data.bodyTemplate))) return jsonError("Template contains an unsupported variable", 400);

    const updated = await prisma.reminderRule.update({
      where: { id: existing.id },
      data: {
        ...(data.name ? { name: data.name } : {}),
        ...(data.triggerType ? { triggerType: data.triggerType } : {}),
        ...(data.offsetDays !== undefined
          ? { offsetDays: data.offsetDays }
          : {}),
        ...(data.subjectTemplate
          ? { subjectTemplate: data.subjectTemplate }
          : {}),
        ...(data.bodyTemplate ? { bodyTemplate: data.bodyTemplate } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        ...(data.channel ? { channel: data.channel } : {}),
        ...(data.whatsappTemplateName !== undefined ? { whatsappTemplateName: data.whatsappTemplateName || null } : {}),
        ...(data.whatsappLanguageCode ? { whatsappLanguageCode: data.whatsappLanguageCode } : {}),
      },
    });

    return NextResponse.json({ rule: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);
  if (!hasPermission(ctx.role, "reminders:configure")) {
    return jsonError("Permission denied: cannot delete reminder rules", 403);
  }

  const { id } = await context.params;
  const existing = await prisma.reminderRule.findFirst({
    where: { id, organizationId: ctx.organization.id },
  });
  if (!existing) return jsonError("Reminder rule not found", 404);

  await prisma.reminderRule.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}
