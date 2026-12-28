import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { getPlanDefinition } from "@/lib/plans";
import { hasPermission } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { isSmtpConfigured, runRemindersForOrganization } from "@/lib/reminders";
import { jsonError } from "@/lib/api-utils";

export async function POST(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    const orgs = await prisma.organization.findMany({ select: { id: true } });
    const summary = { processed: 0, sent: 0, failed: 0, skipped: 0 };
    for (const org of orgs) {
      const res = await runRemindersForOrganization(org.id);
      summary.processed += res.processed;
      summary.sent += res.sent;
      summary.failed += res.failed;
      summary.skipped += res.skipped;
    }
    return NextResponse.json({
      scope: "ALL_ORGANIZATIONS",
      smtpConfigured: isSmtpConfigured(),
      ...summary,
    });
  }

  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);
  if (!hasPermission(ctx.role, "reminders:run")) {
    return jsonError("Permission denied: cannot run automated reminders", 403);
  }

  const plan = getPlanDefinition(ctx.organization.planTier);
  if (
    !plan.limits.automatedReminders &&
    ctx.organization.subscriptionStatus !== "TRIALING"
  ) {
    return jsonError(
      "Automated reminder runs require Starter, Growth, or Team plan.",
      403
    );
  }

  const result = await runRemindersForOrganization(ctx.organization.id);
  return NextResponse.json({
    scope: "ORGANIZATION",
    smtpConfigured: isSmtpConfigured(),
    ...result,
  });
}
