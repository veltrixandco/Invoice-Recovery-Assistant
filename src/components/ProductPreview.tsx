import { StatusBadge } from "@/components/StatusBadge";

const PREVIEW_AGING = [
  { label: "Current (Not Due)", count: 6, amount: "$24,150.00", pct: 56, color: "bg-blue-500" },
  { label: "1–30 Days Overdue", count: 5, amount: "$11,200.00", pct: 26, color: "bg-amber-500" },
  { label: "31–60 Days Overdue", count: 2, amount: "$5,100.00", pct: 12, color: "bg-orange-500" },
  { label: "61–90 Days Overdue", count: 1, amount: "$2,400.00", pct: 6, color: "bg-rose-500" },
];

const PREVIEW_UPCOMING = [
  { number: "INV-2026-104", client: "Northstar Labs", due: "Due in 2 days", status: "OPEN", amount: "$6,500.00" },
  { number: "INV-2026-098", client: "Veridian Media", due: "12 days overdue", status: "OVERDUE", amount: "$4,200.00" },
  { number: "INV-2026-095", client: "Kestrel Consulting", due: "Due in 5 days", status: "PARTIALLY_PAID", amount: "$3,150.00" },
];

const PREVIEW_ACTIVITY = [
  { title: "Northstar Labs • Promise to Pay", detail: "Committed to pay $6,500.00 on Jan 4 via client portal", badge: "PROMISE_TO_PAY" },
  { title: "Kestrel Consulting • Partial Payment", detail: "Recorded $1,850.00 Bank Transfer (Ref: ACH-4821)", badge: "PARTIALLY_PAID" },
];

const PREVIEW_REMINDERS = [
  { invoice: "INV-2026-098", recipient: "ap@veridianmedia.com", rule: "7 Days Overdue", status: "DELIVERED" },
  { invoice: "INV-2026-104", recipient: "billing@northstarlabs.io", rule: "3 Days Before Due", status: "SENT" },
];

export function ProductPreview() {
  return (
    <section className="border-t border-slate-200 bg-slate-50 py-14 sm:py-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
          <div>
            <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
              Illustrative Product Preview
            </span>
            <h2 className="mt-2 text-2xl font-bold text-slate-900">
              Your accounts receivable command centre
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            Sample USD workspace data shown for illustration.
          </p>
        </div>

        {/* App Frame matching AppShell + Dashboard */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="flex flex-col lg:flex-row">
            {/* Compact Sidebar Preview */}
            <div className="hidden lg:flex w-48 shrink-0 flex-col justify-between bg-slate-900 text-slate-200 p-4 text-xs">
              <div className="space-y-4">
                <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
                  <div className="h-6 w-6 rounded bg-indigo-500 text-white font-bold text-[11px] flex items-center justify-center">
                    IR
                  </div>
                  <span className="font-semibold text-white truncate">
                    Acme Studio
                  </span>
                </div>
                <div className="space-y-1">
                  {["Overview", "Invoices", "Customers", "Payments", "Reminders", "Reports"].map(
                    (item, idx) => (
                      <div
                        key={item}
                        className={`rounded-md px-2.5 py-1.5 font-medium ${
                          idx === 0
                            ? "bg-indigo-600 text-white"
                            : "text-slate-400"
                        }`}
                      >
                        {item}
                      </div>
                    )
                  )}
                </div>
              </div>
              <div className="rounded-md bg-slate-800 px-2.5 py-2 text-[11px] text-slate-300">
                Growth Plan • USD
              </div>
            </div>

            {/* Dashboard Canvas */}
            <div className="flex-1 bg-slate-50 p-4 sm:p-6 space-y-5">
              {/* Top Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    Accounts Receivable Overview
                  </div>
                  <div className="text-[11px] text-slate-500">
                    USD Receivables Summary • Current Month
                  </div>
                </div>
                <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600">
                  14 open invoices
                </span>
              </div>

              {/* KPI Row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <div className="text-[11px] text-slate-500">
                    Total Outstanding (USD)
                  </div>
                  <div className="mt-1 text-lg font-bold font-mono text-slate-900">
                    $42,850.00
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    14 open invoices
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <div className="text-[11px] text-rose-600 font-medium">
                    Overdue Amount (USD)
                  </div>
                  <div className="mt-1 text-lg font-bold font-mono text-rose-600">
                    $11,400.00
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    4 overdue invoices
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <div className="text-[11px] text-emerald-700 font-medium">
                    Payments Received
                  </div>
                  <div className="mt-1 text-lg font-bold font-mono text-emerald-700">
                    $18,900.00
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Collected this month
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <div className="text-[11px] text-slate-500">
                    Reminder Activity
                  </div>
                  <div className="mt-1 text-lg font-bold font-mono text-slate-900">
                    12 sent
                  </div>
                  <div className="text-[11px] text-emerald-700 mt-0.5">
                    100% delivered • 0 failed
                  </div>
                </div>
              </div>

              {/* Aging + Upcoming Due Invoices */}
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="text-xs font-semibold text-slate-900 mb-3">
                    Invoice Ageing Overview (USD)
                  </div>
                  <div className="space-y-2.5">
                    {PREVIEW_AGING.map((b) => (
                      <div key={b.label}>
                        <div className="flex justify-between text-[11px] mb-1">
                          <span className="text-slate-700">
                            {b.label} ({b.count})
                          </span>
                          <span className="font-mono font-medium text-slate-900">
                            {b.amount}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${b.color}`}
                            style={{ width: `${b.pct}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="text-xs font-semibold text-slate-900 mb-3">
                    Upcoming &amp; Overdue Invoices
                  </div>
                  <div className="divide-y divide-slate-100">
                    {PREVIEW_UPCOMING.map((inv) => (
                      <div
                        key={inv.number}
                        className="py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="font-medium text-slate-900">
                            {inv.number} • {inv.client}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {inv.due}
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <StatusBadge status={inv.status} />
                          <span className="font-mono font-semibold text-slate-900">
                            {inv.amount}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Recent Customer Activity & Reminder Dispatch Log */}
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="text-xs font-semibold text-slate-900 mb-2.5">
                    Recent Customer Activity
                  </div>
                  <div className="space-y-2">
                    {PREVIEW_ACTIVITY.map((act) => (
                      <div
                        key={act.title}
                        className="rounded-lg border border-slate-200 p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-slate-900">
                            {act.title}
                          </span>
                          <StatusBadge status={act.badge} />
                        </div>
                        <p className="mt-1 text-[11px] text-slate-600">
                          {act.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="text-xs font-semibold text-slate-900 mb-2.5">
                    Payment Reminder Activity
                  </div>
                  <div className="space-y-2">
                    {PREVIEW_REMINDERS.map((rem) => (
                      <div
                        key={rem.invoice}
                        className="rounded-lg border border-slate-200 p-2.5 text-xs flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-medium text-slate-900">
                            {rem.invoice} • {rem.rule}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            To: {rem.recipient}
                          </div>
                        </div>
                        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                          {rem.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
