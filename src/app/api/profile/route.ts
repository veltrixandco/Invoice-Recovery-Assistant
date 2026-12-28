import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext, hashPassword, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonError } from "@/lib/api-utils";

const profileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  country: z.string().trim().max(80).nullable().optional(),
  preferredLanguage: z.string().trim().max(20).optional(),
  timezone: z.string().trim().max(60).optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8).max(100).optional(),
});

export async function PATCH(request: Request) {
  try {
    const ctx = await getSessionContext();
    if (!ctx) return jsonError("Unauthorized", 401);

    const body = await request.json();
    const data = profileSchema.parse(body);

    let passwordHash: string | undefined;
    if (data.newPassword) {
      const userRecord = await prisma.user.findUnique({
        where: { id: ctx.user.id },
      });
      if (!userRecord || !data.currentPassword) {
        return jsonError("Current password is required to set a new password", 400);
      }
      const valid = await verifyPassword(
        data.currentPassword,
        userRecord.passwordHash
      );
      if (!valid) {
        return jsonError("Current password is incorrect", 400);
      }
      passwordHash = await hashPassword(data.newPassword);
    }

    const updated = await prisma.user.update({
      where: { id: ctx.user.id },
      data: {
        ...(data.name ? { name: data.name } : {}),
        ...(data.country !== undefined ? { country: data.country } : {}),
        ...(data.preferredLanguage
          ? { preferredLanguage: data.preferredLanguage }
          : {}),
        ...(data.timezone ? { timezone: data.timezone } : {}),
        ...(passwordHash ? { passwordHash } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        country: true,
        preferredLanguage: true,
        timezone: true,
      },
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
