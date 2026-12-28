import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { previewDueRemindersForOrganization } from "@/lib/reminders";
import { jsonError } from "@/lib/api-utils";

export async function GET() {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);

  const previews = await previewDueRemindersForOrganization(ctx.organization.id);
  return NextResponse.json({
    automationEnabled: ctx.organization.automationEnabled,
    automationApprovedAt: ctx.organization.automationApprovedAt,
    maxRemindersPerInvoice: ctx.organization.maxRemindersPerInvoice,
    weekendBehavior: ctx.organization.weekendBehavior,
    approvalMode: ctx.organization.approvalMode,
    suppressionList: ctx.organization.suppressionList || "",
    previews,
  });
}
