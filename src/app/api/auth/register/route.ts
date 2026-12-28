import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, setSessionCookie } from "@/lib/auth";
import { isSupportedCurrency } from "@/lib/currencies";
import { seedDefaultReminderRules } from "@/lib/defaults";
import { recordAuditLog } from "@/lib/audit";
import { handleApiError, jsonError } from "@/lib/api-utils";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
  organizationName: z
    .string()
    .trim()
    .min(2, "Organization name must be at least 2 characters")
    .max(100),
  baseCurrency: z.string().trim().toUpperCase().default("USD"),
});

function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base || "org"}-${suffix}`;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const data = registerSchema.parse(body);

    if (!isSupportedCurrency(data.baseCurrency)) {
      return jsonError("Unsupported base currency", 400);
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: data.email },
    });
    if (existingUser) {
      return jsonError("An account with this email already exists", 409);
    }

    const passwordHash = await hashPassword(data.password);
    const slug = slugify(data.organizationName);
    const emailVerificationToken = crypto.randomBytes(24).toString("hex");
    const userCount = await prisma.user.count();
    const isFirstUser = userCount === 0;

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: data.name,
          email: data.email,
          passwordHash,
          emailVerificationToken,
          isPlatformAdmin: isFirstUser,
        },
      });

      const organization = await tx.organization.create({
        data: {
          name: data.organizationName,
          slug,
          baseCurrency: data.baseCurrency,
          billingEmail: data.email,
          senderName: data.organizationName,
          replyToEmail: data.email,
          planTier: "STARTER",
          subscriptionStatus: "TRIALING",
          trialEndsAt: new Date(Date.now() + 14 * 86_400_000),
        },
      });

      await tx.membership.create({
        data: {
          userId: user.id,
          organizationId: organization.id,
          role: "OWNER",
        },
      });

      return { user, organization };
    });

    await seedDefaultReminderRules(result.organization.id);
    await recordAuditLog({
      actorUserId: result.user.id,
      organizationId: result.organization.id,
      action: "ORG_REGISTERED",
      targetType: "Organization",
      targetId: result.organization.id,
    });

    await setSessionCookie({
      userId: result.user.id,
      organizationId: result.organization.id,
      role: "OWNER",
      sessionVersion: result.user.sessionVersion,
    });

    return NextResponse.json(
      {
        user: {
          id: result.user.id,
          name: result.user.name,
          email: result.user.email,
        },
        organization: {
          id: result.organization.id,
          name: result.organization.name,
          slug: result.organization.slug,
          baseCurrency: result.organization.baseCurrency,
          planTier: result.organization.planTier,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
