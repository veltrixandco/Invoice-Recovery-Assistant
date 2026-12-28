import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  buildOtpAuthUri,
  generateBase32Secret,
  verifyTotpCode,
} from "@/lib/totp";
import { recordAuditLog } from "@/lib/audit";
import { handleApiError, jsonError } from "@/lib/api-utils";

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("SETUP") }),
  z.object({ action: z.literal("ENABLE"), code: z.string().length(6) }),
  z.object({ action: z.literal("DISABLE"), code: z.string().length(6) }),
]);

export async function POST(request: Request) {
  try {
    const ctx = await getSessionContext();
    if (!ctx) return jsonError("Unauthorized", 401);

    const body = await request.json();
    const data = actionSchema.parse(body);

    const user = await prisma.user.findUnique({ where: { id: ctx.user.id } });
    if (!user) return jsonError("User not found", 404);

    if (data.action === "SETUP") {
      if (user.mfaEnabled) {
        return jsonError(
          "Enter a valid current authenticator code to disable MFA before setting it up again",
          409
        );
      }
      const secret = generateBase32Secret();
      await prisma.user.update({
        where: { id: user.id },
        data: { mfaSecret: secret, mfaEnabled: false },
      });
      return NextResponse.json({
        secret,
        otpAuthUri: buildOtpAuthUri({ email: user.email, secret }),
      });
    }

    if (!user.mfaSecret) {
      return jsonError("MFA setup has not been initiated", 400);
    }

    if (!verifyTotpCode(user.mfaSecret, data.code)) {
      return jsonError("Invalid 6-digit authenticator code", 400);
    }

    if (data.action === "ENABLE") {
      await prisma.user.update({
        where: { id: user.id },
        data: { mfaEnabled: true },
      });
      await recordAuditLog({
        actorUserId: user.id,
        organizationId: ctx.organization.id,
        action: "AUTH_MFA_ENABLED",
      });
      return NextResponse.json({ ok: true, mfaEnabled: true });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { mfaEnabled: false, mfaSecret: null },
    });
    await recordAuditLog({
      actorUserId: user.id,
      organizationId: ctx.organization.id,
      action: "AUTH_MFA_DISABLED",
    });
    return NextResponse.json({ ok: true, mfaEnabled: false });
  } catch (err) {
    return handleApiError(err);
  }
}
