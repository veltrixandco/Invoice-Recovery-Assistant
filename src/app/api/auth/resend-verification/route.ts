import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonError } from "@/lib/api-utils";
import { detectEmailProvider, dispatchViaProvider } from "@/lib/email-provider";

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
  const delivery = await dispatchViaProvider({
    to: ctx.user.email,
    orgName: ctx.organization.name,
    replyTo: ctx.organization.replyToEmail,
    subject: "Verify your Invoice Recovery Assistant account",
    text: `Hi ${ctx.user.name},\n\nVerify your email address using this link:\n${appUrl}/verify-email?token=${token}\n\nIf you did not request this email, you can ignore it.`,
  });

  return NextResponse.json({
    ok: true,
    deliveryStatus: delivery.status,
    ...(delivery.error ? { deliveryError: delivery.error } : {}),
    ...(process.env.NODE_ENV !== "production" && detectEmailProvider() === "LOCAL_OUTBOX"
      ? { devVerifyUrl: `${appUrl}/verify-email?token=${token}` }
      : {}),
  });
}
