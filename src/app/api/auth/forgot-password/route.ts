import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { detectEmailProvider, dispatchViaProvider } from "@/lib/email-provider";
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

      // Never disclose a reset token through the API in production.
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
      const delivery = await dispatchViaProvider({
        to: user.email,
        orgName: "Invoice Recovery Assistant",
        subject: "Reset your Invoice Recovery Assistant password",
        text: `Use this link to reset your password. It expires in one hour:\n${appUrl}/reset-password?token=${token}\n\nIf you did not request a password reset, you can ignore this email.`,
      });
      if (delivery.status === "FAILED") {
        console.error("Password reset email delivery failed", delivery.error);
      }
      return NextResponse.json({
        ok: true,
        message: "If an account exists and email delivery is configured, a password reset link will be sent.",
        ...(process.env.NODE_ENV !== "production" && detectEmailProvider() === "LOCAL_OUTBOX"
          ? { devResetUrl: `${appUrl}/reset-password?token=${token}` }
          : {}),
      });
    }

    return NextResponse.json({
      ok: true,
      message: "If an account exists and email delivery is configured, a password reset link will be sent.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
