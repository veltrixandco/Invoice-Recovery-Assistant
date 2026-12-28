import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth";
import { dispatchViaProvider } from "@/lib/email-provider";
import { validateTemplateVariables } from "@/lib/email-templates";
import { renderReminderTemplate } from "@/lib/reminders";
import { handleApiError, jsonError } from "@/lib/api-utils";

const testSchema = z.object({
  subjectTemplate: z.string().min(2).max(200),
  bodyTemplate: z.string().min(5).max(4000),
});

export async function POST(request: Request) {
  try {
    const ctx = await getSessionContext();
    if (!ctx) return jsonError("Unauthorized", 401);

    const body = await request.json();
    const data = testSchema.parse(body);

    const subCheck = validateTemplateVariables(data.subjectTemplate);
    const bodyCheck = validateTemplateVariables(data.bodyTemplate);
    if (!subCheck.valid || !bodyCheck.valid) {
      return jsonError(
        `Unsupported template variables: ${[
          ...subCheck.unknownVariables,
          ...bodyCheck.unknownVariables,
        ].join(", ")}`,
        400
      );
    }

    const sampleCtx = {
      clientName: ctx.user.name,
      companyName: "Sample Customer Ltd",
      invoiceNumber: "INV-TEST-001",
      currency: ctx.organization.baseCurrency,
      amountDue: `1,250.00 ${ctx.organization.baseCurrency}`,
      remainingBalance: `1,250.00 ${ctx.organization.baseCurrency}`,
      dueDate: new Date().toISOString().slice(0, 10),
      daysOverdue: "5",
      portalLink: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/portal/sample`,
      organizationName: ctx.organization.name,
      businessSignature: ctx.organization.businessSignature || ctx.organization.name,
    };

    const subject = `[TEST] ${renderReminderTemplate(data.subjectTemplate, sampleCtx)}`;
    const text = renderReminderTemplate(data.bodyTemplate, sampleCtx);

    const dispatch = await dispatchViaProvider({
      to: ctx.user.email,
      orgName: ctx.organization.senderName || ctx.organization.name,
      replyTo: ctx.organization.replyToEmail,
      subject,
      text,
    });

    return NextResponse.json({
      recipient: ctx.user.email,
      deliveryMode: dispatch.deliveryMode,
      status: dispatch.status,
      subject,
      body: text,
      error: dispatch.error,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
