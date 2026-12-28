"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { formatMoney } from "@/lib/currencies";

interface PaymentRow {
  id: string;
  amountCents: number;
  currency: string;
  paymentMethod: string;
  reference: string | null;
  paidAt: string;
  invoice: {
    id: string;
    invoiceNumber: string;
    client: { companyName: string };
  };
}

export default function PaymentsPage() {
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/payments")
      .then((res) => (res.ok ? res.json() : { payments: [] }))
      .then((data) => setPayments(data.payments || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Payments Ledger</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            All partial and full invoice payments recorded across your
            organization.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading payments...
            </div>
          ) : payments.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No payments recorded yet. Open any invoice to record a partial or
              full payment.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3 font-medium">Date</th>
                    <th className="px-5 py-3 font-medium">Invoice</th>
                    <th className="px-5 py-3 font-medium">Client</th>
                    <th className="px-5 py-3 font-medium">Method</th>
                    <th className="px-5 py-3 font-medium">Reference</th>
                    <th className="px-5 py-3 font-medium text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {payments.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3 text-slate-600">
                        {p.paidAt.slice(0, 10)}
                      </td>
                      <td className="px-5 py-3 font-medium">
                        <Link
                          href={`/invoices/${p.invoice.id}`}
                          className="text-indigo-600 hover:underline"
                        >
                          {p.invoice.invoiceNumber}
                        </Link>
                      </td>
                      <td className="px-5 py-3 text-slate-700">
                        {p.invoice.client.companyName}
                      </td>
                      <td className="px-5 py-3 text-slate-600">
                        {p.paymentMethod.replace(/_/g, " ")}
                      </td>
                      <td className="px-5 py-3 text-slate-500 font-mono text-xs">
                        {p.reference || "—"}
                      </td>
                      <td className="px-5 py-3 text-right font-mono font-semibold text-emerald-700">
                        {formatMoney(p.amountCents, p.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
