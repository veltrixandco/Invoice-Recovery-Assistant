import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { handleApiError } from "@/lib/api-utils";

const schema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`forgot:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please wait before trying again." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }
    const body = await request.json();
    const { email } = schema.parse(body);

    const user = await prisma.user.findUnique({ where: { email } });
    if (user) {
      const token = crypto.randomBytes(24).toString("hex");
      const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

      await prisma.user.update({
        where: { id: user.id },
        data: {
          passwordResetToken: token,
          passwordResetExpires: expires,
        },
      });

      await recordAuditLog({
        actorUserId: user.id,
        action: "AUTH_PASSWORD_RESET_REQUESTED",
        targetType: "User",
        targetId: user.id,
      });

      // Return resetLink in dev/self-hosted mode when SMTP is not configured
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
      const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
      return NextResponse.json({
        ok: true,
        message: "If an account exists for that email, a reset link has been generated.",
        ...(!smtpConfigured ? { devResetUrl: `${appUrl}/reset-password?token=${token}` } : {}),
      });
    }

    return NextResponse.json({
      ok: true,
      message: "If an account exists for that email, a reset link has been generated.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
