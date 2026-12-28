import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth";
import { hasPermission, invoiceAccessWhere } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { sendManualInvoiceReminder } from "@/lib/reminders";
import { handleApiError, jsonError } from "@/lib/api-utils";

const manualRemindSchema = z.object({
  subject: z.string().trim().max(200).optional(),
  body: z.string().trim().max(4000).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await getSessionContext();
    if (!ctx) return jsonError("Unauthorized", 401);
    if (!hasPermission(ctx.role, "reminders:send_manual")) {
      return jsonError("Permission denied: cannot send reminders", 403);
    }

    const { id } = await context.params;
    const accessible = await prisma.invoice.findFirst({
      where: {
        id,
        ...invoiceAccessWhere(ctx.organization.id, ctx.user.id, ctx.role),
      },
      select: { id: true },
    });
    if (!accessible) return jsonError("Invoice not found", 404);
    const raw = await request.json().catch(() => ({}));
    const data = manualRemindSchema.parse(raw);

    const log = await sendManualInvoiceReminder({
      organizationId: ctx.organization.id,
      invoiceId: id,
      subject: data.subject,
      body: data.body,
    });

    return NextResponse.json({ log }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
