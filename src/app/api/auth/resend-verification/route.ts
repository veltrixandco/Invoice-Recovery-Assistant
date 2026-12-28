import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonError } from "@/lib/api-utils";

export async function POST() {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);

  if (ctx.user.emailVerified) {
    return NextResponse.json({ ok: true, alreadyVerified: true });
  }

  const token = crypto.randomBytes(24).toString("hex");
  await prisma.user.update({
    where: { id: ctx.user.id },
    data: { emailVerificationToken: token },
  });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);

  return NextResponse.json({
    ok: true,
    ...(!smtpConfigured
      ? { devVerifyUrl: `${appUrl}/verify-email?token=${token}` }
      : {}),
  });
}
