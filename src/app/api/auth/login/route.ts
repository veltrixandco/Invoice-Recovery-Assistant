import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { setSessionCookie, verifyPassword } from "@/lib/auth";
import { verifyTotpCode } from "@/lib/totp";
import { recordAuditLog } from "@/lib/audit";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { handleApiError, jsonError } from "@/lib/api-utils";

const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
  organizationId: z.string().optional(),
  mfaCode: z.string().trim().optional(),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`login:${ip}`, 20, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please try again shortly." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }
    const body = await request.json();
    const data = loginSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { email: data.email },
      include: {
        memberships: {
          include: { organization: true },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!user) {
      return jsonError("Invalid email or password", 401);
    }

    const valid = await verifyPassword(data.password, user.passwordHash);
    if (!valid) {
      return jsonError("Invalid email or password", 401);
    }

    if (user.mfaEnabled && user.mfaSecret) {
      if (!data.mfaCode) {
        return NextResponse.json({ mfaRequired: true }, { status: 200 });
      }
      if (!verifyTotpCode(user.mfaSecret, data.mfaCode)) {
        return jsonError("Invalid 6-digit MFA code", 401);
      }
    }

    if (user.memberships.length === 0) {
      return jsonError("No organization membership found for this user", 403);
    }

    const selected = data.organizationId
      ? user.memberships.find((m) => m.organizationId === data.organizationId)
      : user.memberships[0];

    if (!selected) {
      return jsonError("Organization access denied", 403);
    }

    await setSessionCookie({
      userId: user.id,
      organizationId: selected.organizationId,
      role: selected.role,
      sessionVersion: user.sessionVersion,
    });

    await recordAuditLog({
      actorUserId: user.id,
      organizationId: selected.organizationId,
      action: "AUTH_LOGIN",
    });

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
      organization: {
        id: selected.organization.id,
        name: selected.organization.name,
        slug: selected.organization.slug,
        baseCurrency: selected.organization.baseCurrency,
        planTier: selected.organization.planTier,
      },
      role: selected.role,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
