import { computeBalanceCents, computeEffectiveStatus } from "./ar";
import { formatMoney } from "./currencies";
import { dispatchViaProvider } from "./email-provider";
import { prisma } from "./prisma";

export interface WeeklyDigestSummary {
  organizationId: string;
  organizationName: string;
  openCount: number;
  overdueCount: number;
  disputedCount: number;
  promisesDueNext7Days: number;
  overdueByCurrency: Array<{ currency: string; amountCents: number }>;
  collectedLast7DaysByCurrency: Array<{ currency: string; amountCents: number }>;
}

export async function buildWeeklyDigestForOrganization(
  organizationId: string,
  now: Date = new Date()
): Promise<WeeklyDigestSummary | null> {
  const org = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { id: true, name: true },
  });
  if (!org) return null;

  const sevenDaysAgo = new Date(now.getTime() - 7 * 86_400_000);
  const sevenDaysAhead = new Date(now.getTime() + 7 * 86_400_000);

  const [invoices, recentPayments] = await Promise.all([
    prisma.invoice.findMany({
      where: { organizationId, archivedAt: null },
      select: {
        totalCents: true,
        paidCents: true,
        dueDate: true,
        currency: true,
        status: true,
        promisedPaymentDate: true,
      },
    }),
    prisma.paymentRecord.findMany({
      where: {
        organizationId,
        entryType: "PAYMENT",
        paidAt: { gte: sevenDaysAgo, lte: now },
      },
      select: { amountCents: true, currency: true },
    }),
  ]);

  let openCount = 0;
  let overdueCount = 0;
  let disputedCount = 0;
  let promisesDueNext7Days = 0;
  const overdueMap = new Map<string, number>();

  for (const inv of invoices) {
    const status = computeEffectiveStatus(inv, now);
    const balance = computeBalanceCents(inv);

    if (status === "DISPUTED") {
      disputedCount += 1;
      continue;
    }
    if (
      balance <= 0 ||
      status === "DRAFT" ||
      status === "PAID" ||
      status === "VOID" ||
      status === "WRITTEN_OFF"
    ) {
      continue;
    }

    openCount += 1;
    if (status === "OVERDUE") {
      overdueCount += 1;
      overdueMap.set(inv.currency, (overdueMap.get(inv.currency) ?? 0) + balance);
    }
    if (
      inv.promisedPaymentDate &&
      inv.promisedPaymentDate >= now &&
      inv.promisedPaymentDate <= sevenDaysAhead
    ) {
      promisesDueNext7Days += 1;
    }
  }

  const collectedMap = new Map<string, number>();
  for (const p of recentPayments) {
    collectedMap.set(p.currency, (collectedMap.get(p.currency) ?? 0) + p.amountCents);
  }

  return {
    organizationId: org.id,
    organizationName: org.name,
    openCount,
    overdueCount,
    disputedCount,
    promisesDueNext7Days,
    overdueByCurrency: Array.from(overdueMap.entries()).map(
      ([currency, amountCents]) => ({ currency, amountCents })
    ),
    collectedLast7DaysByCurrency: Array.from(collectedMap.entries()).map(
      ([currency, amountCents]) => ({ currency, amountCents })
    ),
  };
}

export function formatWeeklyDigestEmail(summary: WeeklyDigestSummary): {
  subject: string;
  text: string;
} {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const overdueLines =
    summary.overdueByCurrency.length > 0
      ? summary.overdueByCurrency
          .map((c) => `  - ${formatMoney(c.amountCents, c.currency)} (${c.currency})`)
          .join("\n")
      : "  - None 🎉";

  const collectedLines =
    summary.collectedLast7DaysByCurrency.length > 0
      ? summary.collectedLast7DaysByCurrency
          .map((c) => `  - ${formatMoney(c.amountCents, c.currency)} (${c.currency})`)
          .join("\n")
      : "  - No payments recorded in the last 7 days";

  const subject = `Weekly cashflow digest — ${summary.organizationName} (${summary.overdueCount} overdue)`;
  const text = [
    `Hi ${summary.organizationName} team,`,
    "",
    "Here is your weekly accounts receivable snapshot:",
    "",
    `• Open invoices: ${summary.openCount}`,
    `• Overdue invoices: ${summary.overdueCount}`,
    `• Active disputes: ${summary.disputedCount}`,
    `• Payment promises due in next 7 days: ${summary.promisesDueNext7Days}`,
    "",
    "Overdue balances:",
    overdueLines,
    "",
    "Collected in the last 7 days:",
    collectedLines,
    "",
    `Open your dashboard: ${appUrl}/dashboard`,
    `View detailed reports: ${appUrl}/reports`,
    "",
    "— Invoice Recovery Assistant",
  ].join("\n");

  return { subject, text };
}

export async function sendWeeklyDigestsForAllOrganizations(
  now: Date = new Date()
) {
  const orgs = await prisma.organization.findMany({
    select: {
      id: true,
      name: true,
      memberships: {
        where: { role: { in: ["OWNER", "ADMIN"] } },
        select: { user: { select: { email: true } } },
      },
    },
  });

  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const org of orgs) {
    const summary = await buildWeeklyDigestForOrganization(org.id, now);
    if (!summary || (summary.openCount === 0 && summary.collectedLast7DaysByCurrency.length === 0)) {
      skipped += 1;
      continue;
    }

    const recipients = Array.from(
      new Set(org.memberships.map((m) => m.user.email).filter(Boolean))
    );
    if (recipients.length === 0) {
      skipped += 1;
      continue;
    }

    const { subject, text } = formatWeeklyDigestEmail(summary);
    for (const email of recipients) {
      const res = await dispatchViaProvider({
        to: email,
        orgName: org.name,
        subject,
        text,
      });
      if (res.status === "SENT") sent += 1;
      else failed += 1;
    }
  }

  return { organizations: orgs.length, sent, failed, skipped };
}
