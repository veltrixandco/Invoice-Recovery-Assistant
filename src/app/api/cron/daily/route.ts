import { NextResponse } from "next/server";
import { jsonError } from "@/lib/api-utils";
import { sendWeeklyDigestsForAllOrganizations } from "@/lib/digest";
import { prisma } from "@/lib/prisma";
import { runRemindersForOrganization } from "@/lib/reminders";
import { runTrialLifecycle } from "@/lib/trial-lifecycle";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return jsonError("Daily cron job is not configured", 503);
  }
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return jsonError("Unauthorized", 401);
  }

  const now = new Date();
  const trialLifecycle = await runTrialLifecycle(now);

  const orgs = await prisma.organization.findMany({ select: { id: true } });
  const reminders = { processed: 0, sent: 0, failed: 0, skipped: 0 };
  for (const org of orgs) {
    const res = await runRemindersForOrganization(org.id, now);
    reminders.processed += res.processed;
    reminders.sent += res.sent;
    reminders.failed += res.failed;
    reminders.skipped += res.skipped;
  }

  const digest =
    now.getUTCDay() === 1
      ? await sendWeeklyDigestsForAllOrganizations(now)
      : { skipped: true, reason: "Not Monday" };

  return NextResponse.json({
    ok: true,
    ranAt: now.toISOString(),
    trialLifecycle,
    reminders,
    digest,
  });
}
