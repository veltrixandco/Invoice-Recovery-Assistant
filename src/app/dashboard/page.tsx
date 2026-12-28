"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { formatMoney } from "@/lib/currencies";
import { Play, Plus, RefreshCw, CheckCircle2, Upload, UserPlus, DollarSign, AlertTriangle } from "lucide-react";

interface CurrencySummary {
  currency: string;
  totalOutstandingCents: number;
  overdueCents: number;
  dueThisWeekCents: number;
  collectedInRangeCents: number;
  collectedThisMonthCents: number;
  openInvoicesCount: number;
  overdueInvoicesCount: number;
  customersWithPendingCount: number;
  aging: Record<
    "CURRENT" | "DAYS_1_30" | "DAYS_31_60" | "DAYS_61_90" | "DAYS_90_PLUS",
    { count: number; amountCents: number }
  >;
}

interface DashboardData {
  currencySummaries: CurrencySummary[];
  availableCurrencies: string[];
  trendCurrency: string;
  monthlyTrend: Array<{
    month: string;
    invoicedCents: number;
    collectedCents: number;
  }>;
  outstandingByCustomer: Array<{
    clientId: string;
    companyName: string;
    currency: string;
    outstandingCents: number;
  }>;
  reminderActivity: { sent: number; failed: number; skipped: number };
  overdueInvoices: Array<{
    id: string;
    invoiceNumber: string;
    currency: string;
    balanceCents: number;
    dueDate: string;
    effectiveStatus: string;
    client: { companyName: string };
  }>;
  upcomingDueInvoices: Array<{
    id: string;
    invoiceNumber: string;
    currency: string;
    balanceCents: number;
    dueDate: string;
    client: { companyName: string };
  }>;
  recentlyCreatedInvoices: Array<{
    id: string;
    invoiceNumber: string;
    currency: string;
    totalCents: number;
    createdAt: string;
    client: { companyName: string };
  }>;
  recentPayments: Array<{
    id: string;
    amountCents: number;
    currency: string;
    paymentMethod: string;
    paidAt: string;
    invoice: { id: string; invoiceNumber: string; client: { companyName: string } };
  }>;
  recentLogs: Array<{
    id: string;
    recipientEmail: string;
    subject: string;
    deliveryMode: string;
    sentAt: string;
    invoice: { id: string; invoiceNumber: string };
  }>;
  failedLogs: Array<{
    id: string;
    recipientEmail: string;
    errorMessage: string | null;
    sentAt: string;
    invoice: { id: string; invoiceNumber: string };
  }>;
  promises: Array<{
    id: string;
    authorName: string;
    promisedDate: string;
    message: string;
    invoice: { id: string; invoiceNumber: string; client: { companyName: string } };
  }>;
  smtpConfigured: boolean;
}

const AGING_LABELS: Array<{
  key: "CURRENT" | "DAYS_1_30" | "DAYS_31_60" | "DAYS_61_90" | "DAYS_90_PLUS";
  label: string;
  barColor: string;
}> = [
  { key: "CURRENT", label: "Current (Not Due)", barColor: "bg-blue-500" },
  { key: "DAYS_1_30", label: "1–30 Days Overdue", barColor: "bg-amber-500" },
  { key: "DAYS_31_60", label: "31–60 Days Overdue", barColor: "bg-orange-500" },
  { key: "DAYS_61_90", label: "61–90 Days Overdue", barColor: "bg-rose-500" },
  { key: "DAYS_90_PLUS", label: "90+ Days Overdue", barColor: "bg-rose-700" },
];

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [checklist, setChecklist] = useState<{
    emailVerified: boolean;
    onboardingCompleted: boolean;
    hasClient: boolean;
    hasInvoice: boolean;
    hasActiveRule: boolean;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [runningReminders, setRunningReminders] = useState(false);
  const [runBanner, setRunBanner] = useState<string | null>(null);

  // Filters
  const [range, setRange] = useState("CURRENT_MONTH");
  const [currency, setCurrency] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("range", range);
      params.set("currency", currency);
      if (range === "CUSTOM" && startDate && endDate) {
        params.set("startDate", startDate);
        params.set("endDate", endDate);
      }
      const [res, obRes] = await Promise.all([
        fetch(`/api/dashboard?${params.toString()}`),
        fetch("/api/onboarding"),
      ]);
      if (res.ok) setData(await res.json());
      if (obRes.ok) {
        const ob = await obRes.json();
        setChecklist(ob.checklist);
      }
    } finally {
      setLoading(false);
    }
  }, [range, currency, startDate, endDate]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    params.set("range", range);
    params.set("currency", currency);
    if (range === "CUSTOM" && startDate && endDate) {
      params.set("startDate", startDate);
      params.set("endDate", endDate);
    }
    Promise.all([
      fetch(`/api/dashboard?${params.toString()}`),
      fetch("/api/onboarding"),
    ])
      .then(async ([res, obRes]) => {
        if (!active) return;
        if (res.ok) setData(await res.json());
        if (obRes.ok) setChecklist((await obRes.json()).checklist);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [range, currency, startDate, endDate]);

  async function handleRunReminders() {
    setRunningReminders(true);
    setRunBanner(null);
    try {
      const res = await fetch("/api/reminders/run", { method: "POST" });
      const result = await res.json();
      if (res.ok) {
        setRunBanner(
          `Automation run complete: ${result.sent} sent, ${result.skipped} skipped, ${result.failed} failed (${
            result.smtpConfigured ? "SMTP" : "Local Outbox"
          }).`
        );
        await loadDashboard();
      } else {
        setRunBanner(result.error || "Failed to run reminders");
      }
    } finally {
      setRunningReminders(false);
    }
  }

  const maxTrendCents = Math.max(
    1,
    ...(data?.monthlyTrend.flatMap((m) => [m.invoicedCents, m.collectedCents]) || [1])
  );

  return (
    <AppShell>
      <div className="space-y-7">
        {/* Header & Quick Actions */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="mb-2 text-[10px] font-semibold uppercase tracking-[.16em] text-[#24815a]">Workspace overview</div>
            <h1 className="page-heading text-3xl sm:text-[2.1rem] font-semibold text-slate-900">
              Good to see you again.
            </h1>
            <p className="text-sm text-slate-600 mt-2">
              Here&apos;s the latest across your receivables and follow-ups.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/invoices"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 shadow-sm"
            >
              <Plus className="h-3.5 w-3.5" /> Create Invoice
            </Link>
            <Link
              href="/invoices"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Upload className="h-3.5 w-3.5" /> Import CSV
            </Link>
            <Link
              href="/clients"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <UserPlus className="h-3.5 w-3.5" /> Add Customer
            </Link>
            <Link
              href="/payments"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <DollarSign className="h-3.5 w-3.5" /> Payments
            </Link>
            <button
              onClick={handleRunReminders}
              disabled={runningReminders}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {runningReminders ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5 text-indigo-600" />
              )}
              Send Due Reminders
            </button>
          </div>
        </div>

        {/* Filters Bar */}
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 text-xs shadow-sm">
          <div className="flex items-center gap-2">
            <span className="font-medium text-slate-600">Period:</span>
            <select
              value={range}
              onChange={(e) => setRange(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
            >
              <option value="CURRENT_MONTH">Current Month</option>
              <option value="PREVIOUS_MONTH">Previous Month</option>
              <option value="LAST_30_DAYS">Last 30 Days</option>
              <option value="LAST_90_DAYS">Last 90 Days</option>
              <option value="CUSTOM">Custom Range</option>
            </select>
          </div>

          {range === "CUSTOM" && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-lg border border-slate-300 px-2 py-1"
              />
              <span>to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-lg border border-slate-300 px-2 py-1"
              />
            </div>
          )}

          <div className="flex items-center gap-2">
            <span className="font-medium text-slate-600">Currency:</span>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
            >
              <option value="ALL">All Currencies (Separate)</option>
              {data?.availableCurrencies.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {runBanner && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-900 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-indigo-600 shrink-0" />
            <span>{runBanner}</span>
          </div>
        )}

        {checklist &&
          (!checklist.onboardingCompleted ||
            !checklist.hasClient ||
            !checklist.hasInvoice) && (
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h2 className="text-sm font-semibold text-slate-900">
                  Getting Started Checklist
                </h2>
                {!checklist.onboardingCompleted && (
                  <Link
                    href="/onboarding"
                    className="text-xs font-medium text-indigo-600 hover:underline"
                  >
                    Resume onboarding wizard
                  </Link>
                )}
              </div>
              <div className="grid gap-2 sm:grid-cols-4 text-xs">
                <Link
                  href="/profile"
                  className={`rounded-lg border px-3 py-2 ${
                    checklist.emailVerified
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-slate-200 text-slate-700"
                  }`}
                >
                  {checklist.emailVerified ? "✓ " : "1. "}Verify email
                </Link>
                <Link
                  href="/clients"
                  className={`rounded-lg border px-3 py-2 ${
                    checklist.hasClient
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-slate-200 text-slate-700"
                  }`}
                >
                  {checklist.hasClient ? "✓ " : "2. "}Add first customer
                </Link>
                <Link
                  href="/invoices"
                  className={`rounded-lg border px-3 py-2 ${
                    checklist.hasInvoice
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-slate-200 text-slate-700"
                  }`}
                >
                  {checklist.hasInvoice ? "✓ " : "3. "}Create or import invoice
                </Link>
                <Link
                  href="/automation"
                  className={`rounded-lg border px-3 py-2 ${
                    checklist.hasActiveRule
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-slate-200 text-slate-700"
                  }`}
                >
                  {checklist.hasActiveRule ? "✓ " : "4. "}Active reminder rule
                </Link>
              </div>
            </div>
          )}

        {loading || !data ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading receivables metrics...
          </div>
        ) : (
          <>
            {/* Per-Currency Summary Cards (Never mixing currencies!) */}
            {data.currencySummaries.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                No invoices recorded yet. Create or import an invoice to view
                accounts receivable metrics.
              </div>
            ) : (
              <div className="space-y-4">
                {data.currencySummaries.map((cs) => (
                  <div key={cs.currency} className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        {cs.currency} Receivables Summary
                      </h2>
                      <span className="text-xs text-slate-500">
                        {cs.openInvoicesCount} open • {cs.overdueInvoicesCount}{" "}
                        overdue • {cs.customersWithPendingCount} customer(s)
                        with pending payments
                      </span>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                      <div className="rounded-xl border border-slate-200 bg-white p-4">
                        <div className="text-xs text-slate-500">
                          Total Outstanding ({cs.currency})
                        </div>
                        <div className="mt-1 text-xl font-bold font-mono text-slate-900">
                          {formatMoney(cs.totalOutstandingCents, cs.currency)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-white p-4">
                        <div className="text-xs text-rose-600">
                          Total Overdue ({cs.currency})
                        </div>
                        <div className="mt-1 text-xl font-bold font-mono text-rose-600">
                          {formatMoney(cs.overdueCents, cs.currency)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-white p-4">
                        <div className="text-xs text-amber-700">
                          Due This Week ({cs.currency})
                        </div>
                        <div className="mt-1 text-xl font-bold font-mono text-slate-900">
                          {formatMoney(cs.dueThisWeekCents, cs.currency)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-white p-4">
                        <div className="text-xs text-emerald-700">
                          Collected This Month ({cs.currency})
                        </div>
                        <div className="mt-1 text-xl font-bold font-mono text-emerald-700">
                          {formatMoney(cs.collectedThisMonthCents, cs.currency)}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Charts Row */}
            <div className="grid gap-6 lg:grid-cols-2">
              {/* 6-Month Invoiced vs Collected Trend */}
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Monthly Invoiced vs Collected ({data.trendCurrency})
                  </h2>
                  <div className="flex gap-3 text-[11px] text-slate-500">
                    <span className="flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-sm bg-indigo-500 inline-block" />{" "}
                      Invoiced
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500 inline-block" />{" "}
                      Collected
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-6 gap-2 items-end h-36 pt-4">
                  {data.monthlyTrend.map((m) => (
                    <div
                      key={m.month}
                      className="flex flex-col items-center h-full justify-end gap-1"
                    >
                      <div className="flex items-end gap-1 h-24 w-full justify-center">
                        <div
                          className="w-3 bg-indigo-500 rounded-t"
                          style={{
                            height: `${Math.max(
                              4,
                              Math.round((m.invoicedCents / maxTrendCents) * 100)
                            )}%`,
                          }}
                          title={`Invoiced: ${formatMoney(
                            m.invoicedCents,
                            data.trendCurrency
                          )}`}
                        />
                        <div
                          className="w-3 bg-emerald-500 rounded-t"
                          style={{
                            height: `${Math.max(
                              4,
                              Math.round((m.collectedCents / maxTrendCents) * 100)
                            )}%`,
                          }}
                          title={`Collected: ${formatMoney(
                            m.collectedCents,
                            data.trendCurrency
                          )}`}
                        />
                      </div>
                      <span className="text-[10px] font-mono text-slate-500">
                        {m.month.slice(2)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Overdue Aging & Reminder Activity */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
                {data.currencySummaries[0] && (
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 mb-3">
                      Overdue Invoice Ageing ({data.currencySummaries[0].currency})
                    </h2>
                    <div className="space-y-2.5">
                      {AGING_LABELS.map((b) => {
                        const cs = data.currencySummaries[0];
                        const entry = cs.aging[b.key];
                        const pct =
                          cs.totalOutstandingCents > 0
                            ? Math.round(
                                (entry.amountCents / cs.totalOutstandingCents) *
                                  100
                              )
                            : 0;
                        return (
                          <div key={b.key}>
                            <div className="flex justify-between text-xs mb-1">
                              <span className="text-slate-700">
                                {b.label} ({entry.count})
                              </span>
                              <span className="font-mono text-slate-900">
                                {formatMoney(entry.amountCents, cs.currency)}
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${b.barColor}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="border-t border-slate-200 pt-3 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">
                    Reminder Activity (Selected Period):
                  </span>
                  <div className="flex gap-3 font-mono">
                    <span className="text-emerald-700">
                      {data.reminderActivity.sent} sent
                    </span>
                    <span className="text-rose-600">
                      {data.reminderActivity.failed} failed
                    </span>
                    <span className="text-slate-500">
                      {data.reminderActivity.skipped} skipped
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Outstanding by Customer + Promises */}
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="text-sm font-semibold text-slate-900 mb-3">
                  Outstanding Amount by Customer
                </h2>
                {data.outstandingByCustomer.length === 0 ? (
                  <div className="text-xs text-slate-500">
                    No outstanding customer balances.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {data.outstandingByCustomer.map((c) => (
                      <Link
                        key={`${c.clientId}-${c.currency}`}
                        href={`/clients/${c.clientId}`}
                        className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs hover:bg-slate-50"
                      >
                        <span className="font-medium text-slate-800">
                          {c.companyName}
                        </span>
                        <span className="font-mono font-semibold text-slate-900">
                          {formatMoney(c.outstandingCents, c.currency)}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="text-sm font-semibold text-slate-900 mb-3">
                  Customer Payment Promises &amp; Failed Deliveries
                </h2>
                <div className="space-y-2.5 text-xs">
                  {data.failedLogs.map((fl) => (
                    <Link
                      key={fl.id}
                      href={`/invoices/${fl.invoice.id}`}
                      className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-800"
                    >
                      <span className="flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Failed email to {fl.recipientEmail} ({fl.invoice.invoiceNumber})
                      </span>
                      <span>{fl.sentAt.slice(0, 10)}</span>
                    </Link>
                  ))}
                  {data.promises.length === 0 && data.failedLogs.length === 0 ? (
                    <div className="text-slate-500">
                      No payment promises or failed deliveries recorded.
                    </div>
                  ) : (
                    data.promises.map((p) => (
                      <Link
                        key={p.id}
                        href={`/invoices/${p.invoice.id}`}
                        className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 hover:bg-slate-50"
                      >
                        <span>
                          <strong className="text-slate-900">
                            {p.invoice.client.companyName}
                          </strong>{" "}
                          ({p.invoice.invoiceNumber})
                        </span>
                        <span className="font-mono text-emerald-700">
                          Promised {p.promisedDate.slice(0, 10)}
                        </span>
                      </Link>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Overdue & Recent Activity */}
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
                <h2 className="text-sm font-semibold text-slate-900">
                  Overdue Invoices
                </h2>
                <Link
                  href="/invoices?status=OVERDUE"
                  className="text-xs font-medium text-indigo-600 hover:underline"
                >
                  View all overdue
                </Link>
              </div>
              {data.overdueInvoices.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No overdue invoices right now.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                      <tr>
                        <th className="px-5 py-2.5">Invoice</th>
                        <th className="px-5 py-2.5">Customer</th>
                        <th className="px-5 py-2.5">Due Date</th>
                        <th className="px-5 py-2.5">Status</th>
                        <th className="px-5 py-2.5 text-right">Balance Due</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {data.overdueInvoices.map((inv) => (
                        <tr key={inv.id} className="hover:bg-slate-50">
                          <td className="px-5 py-2.5 font-medium">
                            <Link
                              href={`/invoices/${inv.id}`}
                              className="text-indigo-600 hover:underline"
                            >
                              {inv.invoiceNumber}
                            </Link>
                          </td>
                          <td className="px-5 py-2.5">{inv.client.companyName}</td>
                          <td className="px-5 py-2.5">{inv.dueDate.slice(0, 10)}</td>
                          <td className="px-5 py-2.5">
                            <StatusBadge status={inv.effectiveStatus} />
                          </td>
                          <td className="px-5 py-2.5 text-right font-mono font-semibold text-rose-600">
                            {formatMoney(inv.balanceCents, inv.currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
