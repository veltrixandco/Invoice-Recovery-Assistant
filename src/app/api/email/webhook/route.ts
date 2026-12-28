import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyEmailWebhookSignature } from "@/lib/email-provider";
import { createOrgNotification } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonError } from "@/lib/api-utils";

const webhookSchema = z.object({
  externalEventId: z.string().min(1),
  provider: z.string().default("RESEND"),
  eventType: z.enum(["DELIVERED", "BOUNCED", "COMPLAINED", "OPENED", "CLICKED", "FAILED"]),
  recipientEmail: z.string().email().toLowerCase(),
  providerMessageId: z.string().optional(),
  organizationId: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const secret = process.env.EMAIL_WEBHOOK_SECRET;
    const signature = request.headers.get("x-email-signature");

    if (!secret) {
      if (process.env.NODE_ENV === "production") {
        return jsonError("Email webhook secret is not configured", 503);
      }
    } else if (!signature || !verifyEmailWebhookSignature(rawBody, signature, secret)) {
      return jsonError("Invalid email webhook signature", 401);
    }

    const data = webhookSchema.parse(JSON.parse(rawBody));

    const existing = await prisma.emailEvent.findUnique({
      where: { externalEventId: data.externalEventId },
    });
    if (existing) {
      return NextResponse.json({ received: true, duplicate: true });
    }

    const log = data.providerMessageId
      ? await prisma.reminderLog.findFirst({
          where: { providerMessageId: data.providerMessageId },
        })
      : null;

    const orgId = log?.organizationId || data.organizationId;
    if (!orgId) {
      return jsonError("Cannot resolve organization for email event", 400);
    }

    await prisma.emailEvent.create({
      data: {
        organizationId: orgId,
        reminderLogId: log?.id ?? null,
        provider: data.provider,
        externalEventId: data.externalEventId,
        eventType: data.eventType,
        recipientEmail: data.recipientEmail,
      },
    });

    if (log) {
      const nextStatus =
        data.eventType === "DELIVERED"
          ? "DELIVERED"
          : data.eventType === "BOUNCED"
          ? "BOUNCED"
          : data.eventType === "FAILED"
          ? "FAILED"
          : log.status;

      if (nextStatus !== log.status) {
        await prisma.reminderLog.update({
          where: { id: log.id },
          data: { status: nextStatus },
        });
      }
    }

    // Auto-suppress hard bounces and complaints
    if (data.eventType === "BOUNCED" || data.eventType === "COMPLAINED") {
      const org = await prisma.organization.findUnique({
        where: { id: orgId },
        select: { suppressionList: true },
      });
      const current = (org?.suppressionList || "")
        .split(/[\n,;]+/)
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      if (!current.includes(data.recipientEmail)) {
        current.push(data.recipientEmail);
        await prisma.organization.update({
          where: { id: orgId },
          data: { suppressionList: current.join(", ") },
        });
      }

      await createOrgNotification({
        organizationId: orgId,
        category: "EMAIL_FAILED",
        title: `Email ${data.eventType.toLowerCase()}: ${data.recipientEmail}`,
        message: `${data.recipientEmail} was automatically added to your suppression list.`,
        link: "/automation",
      });
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    return handleApiError(err);
  }
}
