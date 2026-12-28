import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonError } from "@/lib/api-utils";

const patchResponseSchema = z.object({
  isResolved: z.boolean(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await getSessionContext();
    if (!ctx) return jsonError("Unauthorized", 401);
    if (!hasPermission(ctx.role, "responses:resolve")) {
      return jsonError("Permission denied: cannot resolve responses", 403);
    }

    const { id } = await context.params;
    const existing = await prisma.customerResponse.findFirst({
      where: { id, organizationId: ctx.organization.id },
    });
    if (!existing) return jsonError("Response not found", 404);

    const body = await request.json();
    const data = patchResponseSchema.parse(body);

    const updated = await prisma.customerResponse.update({
      where: { id: existing.id },
      data: { isResolved: data.isResolved },
    });

    return NextResponse.json({ response: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
