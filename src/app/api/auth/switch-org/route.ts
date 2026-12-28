import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext, setSessionCookie } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonError } from "@/lib/api-utils";

const switchSchema = z.object({
  organizationId: z.string().min(1),
});

export async function POST(request: Request) {
  try {
    const ctx = await getSessionContext();
    if (!ctx) return jsonError("Unauthorized", 401);

    const body = await request.json();
    const { organizationId } = switchSchema.parse(body);

    const membership = await prisma.membership.findUnique({
      where: {
        userId_organizationId: {
          userId: ctx.user.id,
          organizationId,
        },
      },
      include: { organization: true },
    });

    if (!membership) {
      return jsonError("You do not belong to this organization", 403);
    }

    await setSessionCookie({
      userId: ctx.user.id,
      organizationId: membership.organizationId,
      role: membership.role,
    });

    return NextResponse.json({
      organization: membership.organization,
      role: membership.role,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
