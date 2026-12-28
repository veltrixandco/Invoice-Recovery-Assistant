"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { formatMoney } from "@/lib/currencies";
import { Download, Mail } from "lucide-react";

interface CurrencyReport {
  currency: string;
  totalInvoicedCents: number;
  totalOutstandingCents: number;
  overdueCents: number;
  totalCollectedCents: number;
  averageDaysToPayment: number | null;
  aging: Record<string, { count: number; amountCents: number }>;
}

interface CustomerReportRow {
  clientId: string;
  companyName: string;
  currency: string;
  outstandingCents: number;
  overdueInvoicesCount: number;
  latePaymentsCount: number;
  recentPaymentsCount: number;
}

interface ReportsPayload {
  availableCurrencies: string[];
  arByCurrency: CurrencyReport[];
  customers: {
    topCustomersByOutstanding: CustomerReportRow[];
    repeatLateCustomers: CustomerReportRow[];
    overdueCustomers: CustomerReportRow[];
    recentPayingCustomers: CustomerReportRow[];
  };
  reminderPerformance: {
    scheduledPotential: number;
    sentCount: number;
    failedCount: number;
    deliveryRatePercent: number;
    bounceRatePercent: number;
    paymentsAfterFollowUpCount: number;
  };
}

export default function ReportsPage() {
  const [data, setData] = useState<ReportsPayload | null>(null);
  const [currency, setCurrency] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [digestMessage, setDigestMessage] = useState("");
  const [sendingDigest, setSendingDigest] = useState(false);
  const [canExportPdf, setCanExportPdf] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/reports?currency=${currency}`)
      .then(async (res) => {
        if (active && res.ok) setData(await res.json());
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [currency]);

  useEffect(() => {
    fetch("/api/billing")
      .then(async (res) => {
        if (!res.ok) return;
        const billing = await res.json();
        setCanExportPdf(Boolean(billing.currentPlan?.limits?.advancedReports));
      })
      .catch(() => setCanExportPdf(false));
  }, []);

  async function handleExportCsv() {
    setError("");
    const res = await fetch("/api/invoices/export");
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setError(d.error || "CSV export requires Growth or Team plan");
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ar-aging-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleSendDigest() {
    setError("");
    setDigestMessage("");
    setSendingDigest(true);
    try {
      const res = await fetch("/api/reports/digest", { method: "POST" });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(payload.error || "Could not send weekly digest");
        return;
      }
      if (payload.status === "SENT") {
        setDigestMessage(
          `Weekly cashflow digest sent to ${payload.recipient} (${payload.deliveryMode}).`
        );
      } else {
        setError(
          payload.error ||
            "No email provider is configured. Configure Resend, Postmark, or SMTP to send digest emails."
        );
      }
    } finally {
      setSendingDigest(false);
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Reports &amp; Analytics
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Per-currency AR summary, invoice ageing, objective customer
              payment history, and reminder performance.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
            >
              <option value="ALL">All Currencies (Separate)</option>
              {data?.availableCurrencies.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleSendDigest}
              disabled={sendingDigest}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Mail className="h-3.5 w-3.5" />
              {sendingDigest ? "Sending..." : "Send Weekly Digest"}
            </button>
            <button
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            {canExportPdf ? (
              <a
                href="/api/reports/pdf"
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                Download PDF
              </a>
            ) : (
              <button
                type="button"
                disabled
                title="PDF reports are available on Growth and Team."
                className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg bg-slate-200 px-3.5 py-2 text-xs font-medium text-slate-500"
              >
                <Download className="h-3.5 w-3.5" />
                PDF on Growth/Team
              </button>
            )}
          </div>
        </div>

        {digestMessage && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
            {digestMessage}
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
            {error}
          </div>
        )}

        {loading || !data ? (
          <div className="p-8 bg-white rounded-xl border border-slate-200 text-center text-sm text-slate-500">
            Loading reports...
          </div>
        ) : (
          <>
            {/* Per-Currency AR Summary & Ageing */}
            {data.arByCurrency.map((cs) => (
              <div
                key={cs.currency}
                className="rounded-xl border border-slate-200 bg-white overflow-hidden"
              >
                <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
                  <h2 className="font-semibold text-slate-900 text-sm">
                    {cs.currency} Accounts Receivable Summary &amp; Ageing
                  </h2>
                  <span className="text-xs text-slate-500">
                    Avg days to payment:{" "}
                    {cs.averageDaysToPayment !== null
                      ? `${cs.averageDaysToPayment} days`
                      : "N/A"}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-5 border-b border-slate-200 text-xs">
                  <div>
                    <div className="text-slate-500">Total Invoiced</div>
                    <div className="mt-1 font-mono font-bold text-base text-slate-900">
                      {formatMoney(cs.totalInvoicedCents, cs.currency)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Total Outstanding</div>
                    <div className="mt-1 font-mono font-bold text-base text-slate-900">
                      {formatMoney(cs.totalOutstandingCents, cs.currency)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Total Overdue</div>
                    <div className="mt-1 font-mono font-bold text-base text-rose-600">
                      {formatMoney(cs.overdueCents, cs.currency)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Total Collected</div>
                    <div className="mt-1 font-mono font-bold text-base text-emerald-700">
                      {formatMoney(cs.totalCollectedCents, cs.currency)}
                    </div>
                  </div>
                </div>

                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                    <tr>
                      <th className="px-5 py-2.5">Ageing Bucket</th>
                      <th className="px-5 py-2.5">Open Invoices</th>
                      <th className="px-5 py-2.5 text-right">
                        Amount ({cs.currency})
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {[
                      ["CURRENT", "Not yet due"],
                      ["DAYS_1_30", "1–30 days overdue"],
                      ["DAYS_31_60", "31–60 days overdue"],
                      ["DAYS_61_90", "61–90 days overdue"],
                      ["DAYS_90_PLUS", "90+ days overdue"],
                    ].map(([key, label]) => (
                      <tr key={key}>
                        <td className="px-5 py-2.5 font-medium text-slate-800">
                          {label}
                        </td>
                        <td className="px-5 py-2.5 text-slate-600">
                          {cs.aging[key]?.count ?? 0}
                        </td>
                        <td className="px-5 py-2.5 text-right font-mono font-medium">
                          {formatMoney(cs.aging[key]?.amountCents ?? 0, cs.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}

            {/* Customer Payment History & Reminder Performance */}
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                <h2 className="font-semibold text-slate-900 text-sm">
                  Customer Payment History (Objective Metrics)
                </h2>
                {data.customers.topCustomersByOutstanding.length === 0 ? (
                  <div className="text-xs text-slate-500">
                    No outstanding customer balances.
                  </div>
                ) : (
                  <div className="space-y-2 text-xs">
                    {data.customers.topCustomersByOutstanding.map((c) => (
                      <Link
                        key={`${c.clientId}-${c.currency}`}
                        href={`/clients/${c.clientId}`}
                        className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 hover:bg-slate-50"
                      >
                        <div>
                          <div className="font-medium text-slate-900">
                            {c.companyName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {c.overdueInvoicesCount} overdue •{" "}
                            {c.latePaymentsCount} past-due payment(s) •{" "}
                            {c.recentPaymentsCount} recent payment(s)
                          </div>
                        </div>
                        <span className="font-mono font-semibold text-slate-900">
                          {formatMoney(c.outstandingCents, c.currency)}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                <h2 className="font-semibold text-slate-900 text-sm">
                  Reminder Delivery &amp; Follow-Up Activity
                </h2>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                    <div className="text-slate-500">Scheduled Potential</div>
                    <div className="mt-1 font-bold text-base text-slate-900">
                      {data.reminderPerformance.scheduledPotential}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                    <div className="text-slate-500">Reminders Sent</div>
                    <div className="mt-1 font-bold text-base text-slate-900">
                      {data.reminderPerformance.sentCount}
                    </div>
                  </div>
                  <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3">
                    <div className="text-emerald-700">Delivery Rate</div>
                    <div className="mt-1 font-bold text-base text-emerald-800">
                      {data.reminderPerformance.deliveryRatePercent}%
                    </div>
                  </div>
                  <div className="rounded-lg bg-rose-50 border border-rose-200 p-3">
                    <div className="text-rose-700">Bounce / Fail Rate</div>
                    <div className="mt-1 font-bold text-base text-rose-800">
                      {data.reminderPerformance.bounceRatePercent}%
                    </div>
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 p-3 text-xs text-slate-700">
                  Invoices with payments recorded chronologically after a
                  follow-up:{" "}
                  <strong>
                    {data.reminderPerformance.paymentsAfterFollowUpCount}
                  </strong>{" "}
                  <span className="text-slate-500">
                    (chronological sequence only)
                  </span>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
