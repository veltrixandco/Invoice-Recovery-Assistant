import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { detectEmailProvider } from "@/lib/email-provider";
import { getPlanDefinition } from "@/lib/plans";
import { hasPermission } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import {
  isEmailProviderConfigured,
  isSmtpConfigured,
  runRemindersForOrganization,
} from "@/lib/reminders";
import { jsonError } from "@/lib/api-utils";

async function runAllOrganizationsCron() {
  const orgs = await prisma.organization.findMany({ select: { id: true } });
  const summary = { processed: 0, sent: 0, failed: 0, skipped: 0 };
  for (const org of orgs) {
    const res = await runRemindersForOrganization(org.id);
    summary.processed += res.processed;
    summary.sent += res.sent;
    summary.failed += res.failed;
    summary.skipped += res.skipped;
  }
  const emailProvider = detectEmailProvider();
  return NextResponse.json({
    scope: "ALL_ORGANIZATIONS",
    emailProvider,
    emailConfigured: isEmailProviderConfigured(),
    smtpConfigured: isSmtpConfigured(),
    ...summary,
  });
}

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return jsonError("Reminder cron job is not configured", 503);
  }
  if (request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return jsonError("Unauthorized", 401);
  }
  return runAllOrganizationsCron();
}

export async function POST(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return runAllOrganizationsCron();
  }

  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);
  if (!hasPermission(ctx.role, "reminders:run")) {
    return jsonError("Permission denied: cannot run automated reminders", 403);
  }

  const plan = getPlanDefinition(ctx.organization.planTier);
  if (!plan.limits.automatedReminders) {
    return jsonError(
      "Automated reminder runs require Starter, Growth, or Team plan.",
      403
    );
  }

  const result = await runRemindersForOrganization(ctx.organization.id);
  const emailProvider = detectEmailProvider();
  return NextResponse.json({
    scope: "ORGANIZATION",
    emailProvider,
    emailConfigured: isEmailProviderConfigured(),
    smtpConfigured: isSmtpConfigured(),
    ...result,
  });
}
