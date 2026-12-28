import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonError } from "@/lib/api-utils";

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);

  const notifications = await prisma.notification.findMany({
    where: {
      organizationId: ctx.organization.id,
      OR: [{ userId: null }, { userId: ctx.user.id }],
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return NextResponse.json({ notifications });
}

const markSchema = z.object({
  id: z.string().optional(),
  markAll: z.boolean().optional(),
});

export async function PATCH(request: Request) {
  try {
    const ctx = await getSessionContext();
    if (!ctx) return jsonError("Unauthorized", 401);

    const body = await request.json();
    const data = markSchema.parse(body);

    if (data.markAll) {
      await prisma.notification.updateMany({
        where: {
          organizationId: ctx.organization.id,
          OR: [{ userId: null }, { userId: ctx.user.id }],
        },
        data: { isRead: true },
      });
    } else if (data.id) {
      await prisma.notification.updateMany({
        where: { id: data.id, organizationId: ctx.organization.id },
        data: { isRead: true },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
