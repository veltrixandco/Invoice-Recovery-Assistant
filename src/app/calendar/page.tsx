"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { formatMoney } from "@/lib/currencies";

interface CalendarInvoice {
  id: string;
  invoiceNumber: string;
  currency: string;
  balanceCents: number;
  dueDate: string;
  promisedPaymentDate: string | null;
  effectiveStatus: string;
  client: { companyName: string };
}

export default function FollowUpCalendarPage() {
  const [invoices, setInvoices] = useState<CalendarInvoice[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/invoices")
      .then((res) => (res.ok ? res.json() : { invoices: [] }))
      .then((data) => {
        const open = (data.invoices || []).filter(
          (inv: CalendarInvoice) =>
            inv.balanceCents > 0 &&
            inv.effectiveStatus !== "DRAFT" &&
            inv.effectiveStatus !== "PAID" &&
            inv.effectiveStatus !== "WRITTEN_OFF"
        );
        setInvoices(open);
      })
      .finally(() => setLoading(false));
  }, []);

  const events = invoices
    .flatMap((inv) => {
      const list: Array<{
        date: string;
        type: "DUE_DATE" | "PROMISED_DATE";
        invoice: CalendarInvoice;
      }> = [
        {
          date: inv.dueDate.slice(0, 10),
          type: "DUE_DATE",
          invoice: inv,
        },
      ];
      if (inv.promisedPaymentDate) {
        list.push({
          date: inv.promisedPaymentDate.slice(0, 10),
          type: "PROMISED_DATE" as const,
          invoice: inv,
        });
      }
      return list;
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Follow-Up Calendar
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Chronological schedule of invoice due dates and customer-promised
            payment dates.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-200">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading schedule...
            </div>
          ) : events.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No upcoming due dates or promised payment dates.
            </div>
          ) : (
            events.map((ev, idx) => (
              <div
                key={`${ev.invoice.id}-${ev.type}-${idx}`}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-4">
                  <div className="w-28 shrink-0 font-mono text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg px-2.5 py-1.5 text-center">
                    {ev.date}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/invoices/${ev.invoice.id}`}
                        className="font-semibold text-sm text-indigo-600 hover:underline"
                      >
                        {ev.invoice.invoiceNumber}
                      </Link>
                      <span className="text-sm text-slate-700">
                        • {ev.invoice.client.companyName}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {ev.type === "PROMISED_DATE"
                        ? "Customer Promised Payment Date"
                        : "Invoice Due Date"}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={ev.invoice.effectiveStatus} />
                  <span className="font-mono text-sm font-semibold text-slate-900">
                    {formatMoney(ev.invoice.balanceCents, ev.invoice.currency)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
