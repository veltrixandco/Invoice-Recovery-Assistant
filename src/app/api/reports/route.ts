import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import {
  computeBalanceCents,
  computeCurrencySummaries,
  computeEffectiveStatus,
  diffDaysUtc,
} from "@/lib/ar";
import { hasPermission, invoiceAccessWhere } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { jsonError } from "@/lib/api-utils";

export async function GET(request: Request) {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);

  const { searchParams } = new URL(request.url);
  const currencyFilter = searchParams.get("currency")?.toUpperCase() || "ALL";
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

  const invWhere = invoiceAccessWhere(
    ctx.organization.id,
    ctx.user.id,
    ctx.role
  );

  const [invoices, payments, reminderLogs, activeRulesCount] = await Promise.all([
    prisma.invoice.findMany({
      where: invWhere,
      include: {
        client: { select: { id: true, companyName: true } },
        payments: { orderBy: { paidAt: "desc" } },
        reminderLogs: {
          where: { status: "SENT" },
          orderBy: { sentAt: "asc" },
          take: 1,
        },
      },
    }),
    prisma.paymentRecord.findMany({
      where: {
        organizationId: ctx.organization.id,
        ...(hasPermission(ctx.role, "invoices:read_all")
          ? {}
          : { invoice: invWhere }),
      },
    }),
    prisma.reminderLog.findMany({
      where: { organizationId: ctx.organization.id },
      orderBy: { sentAt: "desc" },
      take: 500,
    }),
    prisma.reminderRule.count({
      where: { organizationId: ctx.organization.id, isActive: true },
    }),
  ]);

  const availableCurrencies = Array.from(
    new Set([ctx.organization.baseCurrency, ...invoices.map((i) => i.currency)])
  );

  const filteredInvoices =
    currencyFilter === "ALL"
      ? invoices
      : invoices.filter((i) => i.currency === currencyFilter);

  const filteredPayments =
    currencyFilter === "ALL"
      ? payments
      : payments.filter((p) => p.currency === currencyFilter);

  const summaries = computeCurrencySummaries(
    filteredInvoices,
    filteredPayments,
    monthStart,
    now,
    now
  );

  // Per-currency total invoiced, total collected, average days to payment
  const arByCurrency = summaries.map((cs) => {
    const currInvs = filteredInvoices.filter(
      (i) => i.currency === cs.currency && i.status !== "DRAFT" && i.status !== "VOID"
    );
    const totalInvoicedCents = currInvs.reduce((s, i) => s + i.totalCents, 0);
    const totalCollectedCents = currInvs.reduce((s, i) => s + i.paidCents, 0);

    let daysSum = 0;
    let paidCount = 0;
    for (const inv of currInvs) {
      if (inv.paidCents >= inv.totalCents && inv.payments.length > 0) {
        daysSum += Math.max(0, diffDaysUtc(inv.payments[0].paidAt, inv.issueDate));
        paidCount += 1;
      }
    }

    return {
      ...cs,
      totalInvoicedCents,
      totalCollectedCents,
      averageDaysToPayment: paidCount > 0 ? Math.round(daysSum / paidCount) : null,
    };
  });

  // Objective customer payment history
  const customerStats = new Map<
    string,
    {
      clientId: string;
      companyName: string;
      currency: string;
      outstandingCents: number;
      overdueInvoicesCount: number;
      latePaymentsCount: number;
      recentPaymentsCount: number;
    }
  >();

  const thirtyDaysAgo = new Date(now.getTime() - 30 * 86_400_000);
  for (const inv of filteredInvoices) {
    const st = computeEffectiveStatus(inv, now);
    const bal = computeBalanceCents(inv);
    const key = `${inv.clientId}:${inv.currency}`;
    const entry = customerStats.get(key) || {
      clientId: inv.clientId,
      companyName: inv.client.companyName,
      currency: inv.currency,
      outstandingCents: 0,
      overdueInvoicesCount: 0,
      latePaymentsCount: 0,
      recentPaymentsCount: 0,
    };

    if (st !== "DRAFT" && st !== "PAID" && st !== "VOID" && st !== "WRITTEN_OFF") {
      entry.outstandingCents += bal;
      if (st === "OVERDUE") entry.overdueInvoicesCount += 1;
    }

    for (const p of inv.payments) {
      if (p.paidAt >= thirtyDaysAgo && p.amountCents > 0) {
        entry.recentPaymentsCount += 1;
      }
      if (p.amountCents > 0 && diffDaysUtc(p.paidAt, inv.dueDate) > 0) {
        entry.latePaymentsCount += 1;
      }
    }

    customerStats.set(key, entry);
  }

  const customerRows = Array.from(customerStats.values());
  const topCustomersByOutstanding = [...customerRows]
    .filter((c) => c.outstandingCents > 0)
    .sort((a, b) => b.outstandingCents - a.outstandingCents)
    .slice(0, 10);
  const repeatLateCustomers = customerRows
    .filter((c) => c.latePaymentsCount >= 2)
    .sort((a, b) => b.latePaymentsCount - a.latePaymentsCount);
  const overdueCustomers = customerRows.filter((c) => c.overdueInvoicesCount > 0);
  const recentPayingCustomers = customerRows.filter(
    (c) => c.recentPaymentsCount > 0
  );

  // Reminder performance (factual metrics only)
  const sentCount = reminderLogs.filter((l) => l.status === "SENT").length;
  const failedCount = reminderLogs.filter((l) => l.status === "FAILED").length;
  const totalAttempts = sentCount + failedCount;
  const openEligibleCount = filteredInvoices.filter((i) => {
    const st = computeEffectiveStatus(i, now);
    return (
      !i.remindersPaused &&
      (st === "OPEN" || st === "SENT" || st === "PARTIALLY_PAID" || st === "OVERDUE")
    );
  }).length;

  let paymentsAfterFollowUpCount = 0;
  for (const inv of filteredInvoices) {
    const firstSent = inv.reminderLogs[0];
    if (firstSent && inv.payments.some((p) => p.amountCents > 0 && p.paidAt >= firstSent.sentAt)) {
      paymentsAfterFollowUpCount += 1;
    }
  }

  return NextResponse.json({
    availableCurrencies,
    arByCurrency,
    customers: {
      topCustomersByOutstanding,
      repeatLateCustomers,
      overdueCustomers,
      recentPayingCustomers,
    },
    reminderPerformance: {
      scheduledPotential: openEligibleCount * activeRulesCount,
      sentCount,
      failedCount,
      deliveryRatePercent:
        totalAttempts > 0 ? Math.round((sentCount / totalAttempts) * 100) : 0,
      bounceRatePercent:
        totalAttempts > 0 ? Math.round((failedCount / totalAttempts) * 100) : 0,
      paymentsAfterFollowUpCount,
    },
  });
}
