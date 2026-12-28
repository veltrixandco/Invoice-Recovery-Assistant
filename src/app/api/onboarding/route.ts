import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth";
import { isSupportedCurrency } from "@/lib/currencies";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonError } from "@/lib/api-utils";

const step1Schema = z.object({
  step: z.literal(1),
  fullName: z.string().trim().min(2).max(80),
  country: z.string().trim().min(2).max(80),
  preferredLanguage: z.string().trim().min(2).max(20).default("en"),
  timezone: z.string().trim().min(2).max(60).default("UTC"),
});

const step2Schema = z.object({
  step: z.literal(2),
  name: z.string().trim().min(2).max(100),
  website: z.string().trim().max(200).optional().nullable(),
  businessType: z.string().trim().max(80).optional().nullable(),
  country: z.string().trim().min(2).max(80),
  address: z.string().trim().max(300).optional().nullable(),
  baseCurrency: z.string().trim().toUpperCase(),
  billingEmail: z.string().trim().email(),
  logoUrl: z.string().trim().max(300).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
});

const step3Schema = z.object({
  step: z.literal(3),
  defaultPaymentTermsDays: z.coerce.number().int().min(0).max(365),
  preferredReminderLang: z.string().trim().min(2).max(20).default("en"),
  businessSignature: z.string().trim().max(500).optional().nullable(),
  workingDays: z.string().trim().min(3).max(60),
  sendingHoursStart: z.coerce.number().int().min(0).max(23),
  sendingHoursEnd: z.coerce.number().int().min(1).max(24),
});

const completeSchema = z.object({
  step: z.literal(4),
});

const onboardingSchema = z.discriminatedUnion("step", [
  step1Schema,
  step2Schema,
  step3Schema,
  completeSchema,
]);

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);

  const [clientsCount, invoicesCount, activeRulesCount] = await Promise.all([
    prisma.client.count({ where: { organizationId: ctx.organization.id } }),
    prisma.invoice.count({ where: { organizationId: ctx.organization.id } }),
    prisma.reminderRule.count({
      where: { organizationId: ctx.organization.id, isActive: true },
    }),
  ]);

  return NextResponse.json({
    user: ctx.user,
    organization: ctx.organization,
    checklist: {
      emailVerified: Boolean(ctx.user.emailVerified),
      onboardingCompleted: ctx.organization.onboardingCompleted,
      hasClient: clientsCount > 0,
      hasInvoice: invoicesCount > 0,
      hasActiveRule: activeRulesCount > 0,
    },
  });
}

export async function POST(request: Request) {
  try {
    const ctx = await getSessionContext();
    if (!ctx) return jsonError("Unauthorized", 401);

    const body = await request.json();
    const data = onboardingSchema.parse(body);

    if (data.step === 1) {
      await prisma.$transaction([
        prisma.user.update({
          where: { id: ctx.user.id },
          data: {
            name: data.fullName,
            country: data.country,
            preferredLanguage: data.preferredLanguage,
            timezone: data.timezone,
          },
        }),
        prisma.organization.update({
          where: { id: ctx.organization.id },
          data: {
            timezone: data.timezone,
            onboardingStep: Math.max(ctx.organization.onboardingStep, 2),
          },
        }),
      ]);
      return NextResponse.json({ ok: true, nextStep: 2 });
    }

    if (data.step === 2) {
      if (!isSupportedCurrency(data.baseCurrency)) {
        return jsonError("Unsupported default currency", 400);
      }
      await prisma.organization.update({
        where: { id: ctx.organization.id },
        data: {
          name: data.name,
          website: data.website || null,
          businessType: data.businessType || null,
          country: data.country,
          address: data.address || null,
          baseCurrency: data.baseCurrency,
          billingEmail: data.billingEmail,
          logoUrl: data.logoUrl || null,
          phone: data.phone || null,
          onboardingStep: Math.max(ctx.organization.onboardingStep, 3),
        },
      });
      return NextResponse.json({ ok: true, nextStep: 3 });
    }

    if (data.step === 3) {
      await prisma.organization.update({
        where: { id: ctx.organization.id },
        data: {
          defaultPaymentTermsDays: data.defaultPaymentTermsDays,
          preferredReminderLang: data.preferredReminderLang,
          businessSignature: data.businessSignature || null,
          workingDays: data.workingDays,
          sendingHoursStart: data.sendingHoursStart,
          sendingHoursEnd: data.sendingHoursEnd,
          onboardingStep: Math.max(ctx.organization.onboardingStep, 4),
        },
      });
      return NextResponse.json({ ok: true, nextStep: 4 });
    }

    await prisma.organization.update({
      where: { id: ctx.organization.id },
      data: {
        onboardingCompleted: true,
        onboardingStep: 5,
      },
    });
    return NextResponse.json({ ok: true, onboardingCompleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
