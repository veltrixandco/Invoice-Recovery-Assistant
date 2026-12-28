import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, setSessionCookie } from "@/lib/auth";
import { isSupportedCurrency } from "@/lib/currencies";
import { seedDefaultReminderRules } from "@/lib/defaults";
import { recordAuditLog } from "@/lib/audit";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { dispatchViaProvider } from "@/lib/email-provider";
import { getPlanDefinition, PAID_TRIAL_DAYS } from "@/lib/plans";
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
  planTier: z.enum(["FREE", "STARTER", "GROWTH", "TEAM"]).default("FREE"),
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
    const rateLimit = checkRateLimit(`register:${getClientIp(request)}`, 5, 60_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Too many registration attempts. Please try again shortly." },
        { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } }
      );
    }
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
    const trialStartedAt = new Date();
    const isPaidPlan = data.planTier !== "FREE";
    const trialEndsAt = isPaidPlan
      ? new Date(trialStartedAt.getTime() + PAID_TRIAL_DAYS * 86_400_000)
      : null;
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: data.name,
          email: data.email,
          passwordHash,
          emailVerificationToken,
          ...(isPaidPlan ? { trialUsedAt: trialStartedAt } : {}),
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
          planTier: data.planTier,
          subscriptionStatus: isPaidPlan ? "TRIALING" : "ACTIVE",
          trialStartedAt: isPaidPlan ? trialStartedAt : null,
          trialEndsAt,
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

    await seedDefaultReminderRules(
      result.organization.id,
      getPlanDefinition(data.planTier).limits.maxReminderRules
    );
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const verificationDelivery = await dispatchViaProvider({
      to: result.user.email,
      orgName: result.organization.name,
      replyTo: result.organization.replyToEmail,
      subject: "Verify your Invoice Recovery Assistant account",
      text: `Hi ${result.user.name},\n\nVerify your email address to complete your account setup:\n${appUrl}/verify-email?token=${emailVerificationToken}\n\nIf you did not create this account, you can ignore this email.`,
    });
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
        emailVerificationDelivery: verificationDelivery.status,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
