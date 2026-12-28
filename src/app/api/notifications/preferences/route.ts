import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonError } from "@/lib/api-utils";

const prefSchema = z.object({
  invoiceDueSoon: z.boolean().optional(),
  invoiceOverdue: z.boolean().optional(),
  paymentRecorded: z.boolean().optional(),
  reminderSent: z.boolean().optional(),
  emailFailed: z.boolean().optional(),
  paymentPromise: z.boolean().optional(),
  sequencePaused: z.boolean().optional(),
  importCompleted: z.boolean().optional(),
  importFailed: z.boolean().optional(),
  teamInvitation: z.boolean().optional(),
});

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);

  const pref = await prisma.notificationPreference.upsert({
    where: { userId: ctx.user.id },
    update: {},
    create: { userId: ctx.user.id },
  });

  return NextResponse.json({ preferences: pref });
}

export async function PUT(request: Request) {
  try {
    const ctx = await getSessionContext();
    if (!ctx) return jsonError("Unauthorized", 401);

    const body = await request.json();
    const data = prefSchema.parse(body);

    const pref = await prisma.notificationPreference.upsert({
      where: { userId: ctx.user.id },
      update: data,
      create: { userId: ctx.user.id, ...data },
    });

    return NextResponse.json({ preferences: pref });
  } catch (err) {
    return handleApiError(err);
  }
}
