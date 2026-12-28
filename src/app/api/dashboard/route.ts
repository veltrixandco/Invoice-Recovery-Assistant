import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import {
  computeBalanceCents,
  computeCurrencySummaries,
  computeDashboardMetrics,
  computeEffectiveStatus,
} from "@/lib/ar";
import { hasPermission, invoiceAccessWhere } from "@/lib/rbac";
import { isSmtpConfigured } from "@/lib/reminders";
import { prisma } from "@/lib/prisma";
import { jsonError } from "@/lib/api-utils";

function resolveDateRange(
  preset: string,
  customStart: string | null,
  customEnd: string | null,
  now: Date
): { start: Date; end: Date } {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();

  if (preset === "PREVIOUS_MONTH") {
    const start = new Date(Date.UTC(y, m - 1, 1));
    const end = new Date(Date.UTC(y, m, 0, 23, 59, 59, 999));
    return { start, end };
  }
  if (preset === "LAST_30_DAYS") {
    return {
      start: new Date(now.getTime() - 30 * 86_400_000),
      end: now,
    };
  }
  if (preset === "LAST_90_DAYS") {
    return {
      start: new Date(now.getTime() - 90 * 86_400_000),
      end: now,
    };
  }
  if (preset === "CUSTOM" && customStart && customEnd) {
    const s = new Date(customStart);
    const e = new Date(customEnd);
    if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime())) {
      e.setUTCHours(23, 59, 59, 999);
      return { start: s, end: e };
    }
  }
  // Default: CURRENT_MONTH
  return {
    start: new Date(Date.UTC(y, m, 1)),
    end: now,
  };
}

export async function GET(request: Request) {
  const ctx = await getSessionContext();
  if (!ctx) return jsonError("Unauthorized", 401);

  const { searchParams } = new URL(request.url);
  const currencyFilter = searchParams.get("currency")?.toUpperCase() || "ALL";
  const rangePreset = searchParams.get("range") || "CURRENT_MONTH";
  const customStart = searchParams.get("startDate");
  const customEnd = searchParams.get("endDate");

  const now = new Date();
  const { start: rangeStart, end: rangeEnd } = resolveDateRange(
    rangePreset,
    customStart,
    customEnd,
    now
  );

  const invWhere = invoiceAccessWhere(
    ctx.organization.id,
    ctx.user.id,
    ctx.role
  );

  const [
    allInvoices,
    allPayments,
    clientsCount,
    recentLogs,
    failedLogs,
    unresolvedResponses,
    promises,
    reminderCounts,
  ] = await Promise.all([
    prisma.invoice.findMany({
      where: invWhere,
      include: {
        client: {
          select: { id: true, companyName: true, contactName: true, email: true },
        },
      },
      orderBy: { dueDate: "asc" },
    }),
    prisma.paymentRecord.findMany({
      where: {
        organizationId: ctx.organization.id,
        ...(hasPermission(ctx.role, "invoices:read_all")
          ? {}
          : { invoice: invWhere }),
      },
      include: {
        invoice: {
          select: {
            id: true,
            invoiceNumber: true,
            client: { select: { companyName: true } },
          },
        },
      },
      orderBy: { paidAt: "desc" },
      take: 200,
    }),
    prisma.client.count({
      where: { organizationId: ctx.organization.id, status: "ACTIVE" },
    }),
    prisma.reminderLog.findMany({
      where: { organizationId: ctx.organization.id, status: "SENT" },
      include: {
        invoice: { select: { id: true, invoiceNumber: true } },
        rule: { select: { name: true } },
      },
      orderBy: { sentAt: "desc" },
      take: 8,
    }),
    prisma.reminderLog.findMany({
      where: { organizationId: ctx.organization.id, status: "FAILED" },
      include: {
        invoice: { select: { id: true, invoiceNumber: true } },
      },
      orderBy: { sentAt: "desc" },
      take: 8,
    }),
    prisma.customerResponse.findMany({
      where: {
        organizationId: ctx.organization.id,
        authorType: "CLIENT",
        isResolved: false,
      },
      include: {
        invoice: {
          select: {
            id: true,
            invoiceNumber: true,
            currency: true,
            client: { select: { companyName: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.customerResponse.findMany({
      where: {
        organizationId: ctx.organization.id,
        promisedDate: { not: null },
      },
      include: {
        invoice: {
          select: {
            id: true,
            invoiceNumber: true,
            currency: true,
            client: { select: { companyName: true } },
          },
        },
      },
      orderBy: { promisedDate: "asc" },
      take: 8,
    }),
    prisma.reminderLog.groupBy({
      by: ["status"],
      where: {
        organizationId: ctx.organization.id,
        sentAt: { gte: rangeStart, lte: rangeEnd },
      },
      _count: { _all: true },
    }),
  ]);

  const availableCurrencies = Array.from(
    new Set([
      ctx.organization.baseCurrency,
      ...allInvoices.map((i) => i.currency),
    ])
  );

  const filteredInvoices =
    currencyFilter === "ALL"
      ? allInvoices
      : allInvoices.filter((i) => i.currency === currencyFilter);

  const filteredPayments =
    currencyFilter === "ALL"
      ? allPayments
      : allPayments.filter((p) => p.currency === currencyFilter);

  const currencySummaries = computeCurrencySummaries(
    filteredInvoices,
    filteredPayments,
    rangeStart,
    rangeEnd,
    now
  );

  const metrics = computeDashboardMetrics(
    filteredInvoices,
    currencyFilter === "ALL" ? ctx.organization.baseCurrency : currencyFilter,
    now
  );

  // Outstanding by customer (strictly grouped by customer + currency)
  const customerMap = new Map<
    string,
    { clientId: string; companyName: string; currency: string; outstandingCents: number }
  >();
  for (const inv of filteredInvoices) {
    const st = computeEffectiveStatus(inv, now);
    const bal = computeBalanceCents(inv);
    if (st !== "DRAFT" && st !== "PAID" && st !== "WRITTEN_OFF" && bal > 0) {
      const key = `${inv.clientId}:${inv.currency}`;
      const existing = customerMap.get(key) || {
        clientId: inv.clientId,
        companyName: inv.client.companyName,
        currency: inv.currency,
        outstandingCents: 0,
      };
      existing.outstandingCents += bal;
      customerMap.set(key, existing);
    }
  }
  const outstandingByCustomer = Array.from(customerMap.values())
    .sort((a, b) => b.outstandingCents - a.outstandingCents)
    .slice(0, 6);

  // 6-month trend for the active currency (or baseCurrency when ALL)
  const trendCurrency =
    currencyFilter === "ALL" ? ctx.organization.baseCurrency : currencyFilter;
  const monthlyTrend: Array<{
    month: string;
    invoicedCents: number;
    collectedCents: number;
  }> = [];
  for (let offset = 5; offset >= 0; offset--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
    const mEnd = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0, 23, 59, 59, 999));
    const label = d.toISOString().slice(0, 7);

    const invoicedCents = allInvoices
      .filter(
        (i) =>
          i.currency === trendCurrency &&
          i.status !== "DRAFT" &&
          i.issueDate >= d &&
          i.issueDate <= mEnd
      )
      .reduce((acc, i) => acc + i.totalCents, 0);

    const collectedCents = allPayments
      .filter(
        (p) =>
          p.currency === trendCurrency &&
          p.paidAt >= d &&
          p.paidAt <= mEnd
      )
      .reduce((acc, p) => acc + p.amountCents, 0);

    monthlyTrend.push({ month: label, invoicedCents, collectedCents });
  }

  const enrichedInvoices = filteredInvoices.map((inv) => ({
    id: inv.id,
    invoiceNumber: inv.invoiceNumber,
    currency: inv.currency,
    totalCents: inv.totalCents,
    paidCents: inv.paidCents,
    balanceCents: computeBalanceCents(inv),
    issueDate: inv.issueDate,
    dueDate: inv.dueDate,
    createdAt: inv.createdAt,
    promisedPaymentDate: inv.promisedPaymentDate,
    effectiveStatus: computeEffectiveStatus(inv, now),
    client: inv.client,
  }));

  const overdueInvoices = enrichedInvoices.filter(
    (i) => i.effectiveStatus === "OVERDUE"
  );
  const upcomingDueInvoices = enrichedInvoices
    .filter(
      (i) =>
        (i.effectiveStatus === "SENT" || i.effectiveStatus === "PARTIALLY_PAID") &&
        i.balanceCents > 0
    )
    .slice(0, 8);
  const recentlyCreatedInvoices = [...enrichedInvoices]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 6);

  const reminderActivity = {
    sent: reminderCounts.find((r) => r.status === "SENT")?._count._all ?? 0,
    failed: reminderCounts.find((r) => r.status === "FAILED")?._count._all ?? 0,
    skipped: reminderCounts.find((r) => r.status === "SKIPPED")?._count._all ?? 0,
  };

  return NextResponse.json({
    metrics,
    currencySummaries,
    availableCurrencies,
    trendCurrency,
    monthlyTrend,
    outstandingByCustomer,
    reminderActivity,
    clientsCount,
    priorityInvoices: overdueInvoices.slice(0, 8),
    overdueInvoices: overdueInvoices.slice(0, 8),
    upcomingDueInvoices,
    recentlyCreatedInvoices,
    recentPayments: filteredPayments.slice(0, 8),
    recentLogs,
    failedLogs,
    unresolvedResponses,
    promises,
    smtpConfigured: isSmtpConfigured(),
  });
}
