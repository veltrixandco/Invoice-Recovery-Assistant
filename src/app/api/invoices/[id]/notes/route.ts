import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth";
import { hasPermission, invoiceAccessWhere } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonError } from "@/lib/api-utils";

const noteSchema = z.object({
  message: z.string().trim().min(1, "Note cannot be empty").max(2000),
  promisedDate: z.string().optional().nullable(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await getSessionContext();
    if (!ctx) return jsonError("Unauthorized", 401);
    if (!hasPermission(ctx.role, "notes:add")) {
      return jsonError("Permission denied: cannot add follow-up notes", 403);
    }

    const { id } = await context.params;
    const invoice = await prisma.invoice.findFirst({
      where: {
        id,
        ...invoiceAccessWhere(ctx.organization.id, ctx.user.id, ctx.role),
      },
    });
    if (!invoice) return jsonError("Invoice not found", 404);

    const body = await request.json();
    const data = noteSchema.parse(body);

    const promisedDate = data.promisedDate ? new Date(data.promisedDate) : null;

    const note = await prisma.$transaction(async (tx) => {
      const created = await tx.customerResponse.create({
        data: {
          organizationId: ctx.organization.id,
          invoiceId: invoice.id,
          authorType: "TEAM",
          authorName: ctx.user.name,
          responseType: "INTERNAL_NOTE",
          message: data.message,
          promisedDate,
          isResolved: true,
        },
      });

      if (promisedDate) {
        await tx.invoice.update({
          where: { id: invoice.id },
          data: { promisedPaymentDate: promisedDate },
        });
      }

      return created;
    });

    return NextResponse.json({ response: note }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
