import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import {
  buildWeeklyDigestForOrganization,
  formatWeeklyDigestEmail,
  sendWeeklyDigestsForAllOrganizations,
} from "@/lib/digest";
import { dispatchViaProvider } from "@/lib/email-provider";
import { hasPermission } from "@/lib/rbac";
import { jsonError } from "@/lib/api-utils";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return jsonError("Weekly digest cron job is not configured", 503);
  }
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return jsonError("Unauthorized", 401);
  }
  const result = await sendWeeklyDigestsForAllOrganizations();
  return NextResponse.json({ ok: true, ...result });
}

export async function POST() {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);
  if (
    !hasPermission(ctx.role, "reports:export") &&
    !hasPermission(ctx.role, "org:manage_settings")
  ) {
    return jsonError("Permission denied: cannot send weekly digest", 403);
  }

  const summary = await buildWeeklyDigestForOrganization(ctx.organization.id);
  if (!summary) return jsonError("Organization not found", 404);

  const { subject, text } = formatWeeklyDigestEmail(summary);
  const delivery = await dispatchViaProvider({
    to: ctx.user.email,
    orgName: ctx.organization.name,
    subject,
    text,
  });

  return NextResponse.json({
    recipient: ctx.user.email,
    deliveryMode: delivery.deliveryMode,
    status: delivery.status,
    error: delivery.error,
    summary,
  });
}
