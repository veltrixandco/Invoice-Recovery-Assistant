import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { jsonError } from "@/lib/api-utils";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token");
  if (!token) return jsonError("Verification token is required", 400);

  const user = await prisma.user.findUnique({
    where: { emailVerificationToken: token },
  });
  if (!user) {
    return jsonError("Invalid or already used verification token", 400);
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      emailVerified: new Date(),
      emailVerificationToken: null,
    },
  });

  await recordAuditLog({
    actorUserId: user.id,
    action: "AUTH_EMAIL_VERIFIED",
    targetType: "User",
    targetId: user.id,
  });

  return NextResponse.json({ ok: true, email: user.email });
}
