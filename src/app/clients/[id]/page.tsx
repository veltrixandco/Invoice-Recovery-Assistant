"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { formatMoney } from "@/lib/currencies";
import { ArrowLeft, Archive, Download, RefreshCw } from "lucide-react";

interface CustomerProfilePayload {
  client: {
    id: string;
    companyName: string;
    contactName: string;
    email: string;
    secondaryEmail: string | null;
    phone: string | null;
    country: string | null;
    billingAddress: string | null;
    taxId: string | null;
    preferredCurrency: string;
    preferredLanguage: string;
    paymentTermsDays: number;
    timezone: string;
    notes: string | null;
    status: string;
    preferredChannel: string;
    whatsappNumber: string | null;
    whatsappConsentGiven: boolean;
    whatsappConsentAt: string | null;
    whatsappConsentSource: string | null;
    whatsappOptedOut: boolean;
  };
  stats: {
    invoiceCount: number;
    averagePaymentDelayDays: number | null;
    lastPaymentDate: string | null;
    nextDueDate: string | null;
    byCurrency: Array<{
      currency: string;
      totalInvoicedCents: number;
      totalPaidCents: number;
      outstandingCents: number;
      overdueCents: number;
    }>;
  };
  invoices: Array<{
    id: string;
    invoiceNumber: string;
    currency: string;
    totalCents: number;
    paidCents: number;
    balanceCents: number;
    dueDate: string;
    effectiveStatus: string;
  }>;
  timeline: Array<{
    id: string;
    type: string;
    title: string;
    detail: string;
    timestamp: string;
    invoiceId: string;
    invoiceNumber: string;
  }>;
}

function CustomerProfileContent() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<CustomerProfilePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [notesDraft, setNotesDraft] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [channel, setChannel] = useState("EMAIL");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [consent, setConsent] = useState(false);
  const [optedOut, setOptedOut] = useState(false);
  const [communicationMessage, setCommunicationMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/clients/${params.id}`);
      if (res.ok) {
        const d = await res.json();
        setData(d);
        setNotesDraft(d.client.notes || "");
        setChannel(d.client.preferredChannel || "EMAIL");
        setWhatsappNumber(d.client.whatsappNumber || "");
        setConsent(Boolean(d.client.whatsappConsentGiven));
        setOptedOut(Boolean(d.client.whatsappOptedOut));
      }
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    let active = true;
    fetch(`/api/clients/${params.id}`)
      .then(async (res) => {
        if (!active || !res.ok) return;
        const d = await res.json();
        setData(d);
        setNotesDraft(d.client.notes || "");
        setChannel(d.client.preferredChannel || "EMAIL");
        setWhatsappNumber(d.client.whatsappNumber || "");
        setConsent(Boolean(d.client.whatsappConsentGiven));
        setOptedOut(Boolean(d.client.whatsappOptedOut));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.id]);

  async function toggleArchive() {
    if (!data) return;
    const nextStatus = data.client.status === "ACTIVE" ? "ARCHIVED" : "ACTIVE";
    const res = await fetch(`/api/clients/${data.client.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) await load();
  }

  async function saveNotes(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return;
    setSavingNote(true);
    try {
      await fetch(`/api/clients/${data.client.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: notesDraft }),
      });
      await load();
    } finally {
      setSavingNote(false);
    }
  }

  async function saveCommunicationPreferences() {
    if (!data) return;
    const response = await fetch(`/api/clients/${data.client.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ preferredChannel: channel, whatsappNumber: whatsappNumber || null, whatsappConsentGiven: consent, whatsappConsentSource: consent ? "CUSTOMER_CONSENT_RECORDED_BY_ORGANIZATION" : null, whatsappOptedOut: optedOut }),
    });
    const result = await response.json();
    setCommunicationMessage(response.ok ? "Communication preferences saved." : result.error || "Could not save preferences.");
    if (response.ok) await load();
  }

  return (
    <AppShell>
      {loading || !data ? (
        <div className="p-8 bg-white rounded-xl border border-slate-200 text-center text-sm text-slate-500">
          Loading customer profile...
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <Link
                href="/clients"
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 mb-2"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to customers
              </Link>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold text-slate-900">
                  {data.client.companyName}
                </h1>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-medium border ${
                    data.client.status === "ACTIVE"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-slate-100 text-slate-600 border-slate-200"
                  }`}
                >
                  {data.client.status}
                </span>
              </div>
              <p className="text-sm text-slate-600 mt-0.5">
                {data.client.contactName} • {data.client.email}
                {data.client.secondaryEmail && ` / ${data.client.secondaryEmail}`}
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <a
                href={`/api/clients/${data.client.id}/export`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" /> Export History
              </a>
              <button
                onClick={toggleArchive}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                {data.client.status === "ACTIVE" ? (
                  <>
                    <Archive className="h-3.5 w-3.5" /> Archive
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-3.5 w-3.5" /> Reactivate
                  </>
                )}
              </button>
            </div>
          </div>

          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="font-semibold text-slate-900">Communication preferences</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="text-xs font-medium text-slate-700">Reminder channel
                <select value={channel} onChange={e => setChannel(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"><option value="EMAIL">Email</option><option value="WHATSAPP">WhatsApp</option><option value="BOTH">Email and WhatsApp</option></select>
              </label>
              <label className="text-xs font-medium text-slate-700">WhatsApp number
                <input value={whatsappNumber} onChange={e => setWhatsappNumber(e.target.value)} placeholder="+15550142" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </label>
              <label className="flex items-center gap-2 pt-5 text-xs text-slate-700"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> Explicit WhatsApp consent recorded</label>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700"><input type="checkbox" checked={optedOut} onChange={e => setOptedOut(e.target.checked)} /> Customer opted out of WhatsApp</label>
            <button onClick={saveCommunicationPreferences} className="rounded-lg bg-slate-900 px-3 py-2 text-sm text-white">Save preferences</button>
            {communicationMessage && <span role="status" className="ml-3 text-xs text-slate-600">{communicationMessage}</span>}
            {data.client.whatsappConsentAt && <p className="text-xs text-slate-500">Consent recorded {new Date(data.client.whatsappConsentAt).toLocaleString()} · {data.client.whatsappConsentSource}</p>}
          </section>

          {/* Per-Currency Financial Summary */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Invoices</div>
              <div className="mt-1 text-xl font-bold text-slate-900">
                {data.stats.invoiceCount}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Terms: Net {data.client.paymentTermsDays}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Avg Payment Delay</div>
              <div className="mt-1 text-xl font-bold text-slate-900">
                {data.stats.averagePaymentDelayDays !== null
                  ? `${data.stats.averagePaymentDelayDays} day(s)`
                  : "N/A"}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Last Payment</div>
              <div className="mt-1 text-lg font-semibold text-slate-900">
                {data.stats.lastPaymentDate
                  ? data.stats.lastPaymentDate.slice(0, 10)
                  : "None"}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Next Due Date</div>
              <div className="mt-1 text-lg font-semibold text-slate-900">
                {data.stats.nextDueDate
                  ? data.stats.nextDueDate.slice(0, 10)
                  : "None"}
              </div>
            </div>
          </div>

          {data.stats.byCurrency.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-200 text-sm font-semibold text-slate-900">
                Balances by Currency
              </div>
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-2.5">Currency</th>
                    <th className="px-5 py-2.5 text-right">Total Invoiced</th>
                    <th className="px-5 py-2.5 text-right">Total Paid</th>
                    <th className="px-5 py-2.5 text-right">Outstanding</th>
                    <th className="px-5 py-2.5 text-right">Overdue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {data.stats.byCurrency.map((row) => (
                    <tr key={row.currency}>
                      <td className="px-5 py-2.5 font-mono font-semibold">
                        {row.currency}
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono">
                        {formatMoney(row.totalInvoicedCents, row.currency)}
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono text-emerald-700">
                        {formatMoney(row.totalPaidCents, row.currency)}
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono font-semibold">
                        {formatMoney(row.outstandingCents, row.currency)}
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono text-rose-600">
                        {formatMoney(row.overdueCents, row.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Customer Details & Notes */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <h2 className="font-semibold text-slate-900">Customer Details</h2>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-500">Phone:</span>{" "}
                  <span className="text-slate-900">{data.client.phone || "—"}</span>
                </div>
                <div>
                  <span className="text-slate-500">Country:</span>{" "}
                  <span className="text-slate-900">{data.client.country || "—"}</span>
                </div>
                <div>
                  <span className="text-slate-500">Tax ID:</span>{" "}
                  <span className="text-slate-900">{data.client.taxId || "—"}</span>
                </div>
                <div>
                  <span className="text-slate-500">Time Zone:</span>{" "}
                  <span className="text-slate-900">{data.client.timezone}</span>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-500">Billing Address:</span>{" "}
                  <span className="text-slate-900">
                    {data.client.billingAddress || "—"}
                  </span>
                </div>
              </div>
              <form onSubmit={saveNotes} className="space-y-2 pt-2 border-t border-slate-200">
                <label className="block text-xs font-medium text-slate-700">
                  Internal Notes
                </label>
                <textarea
                  rows={3}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={savingNote}
                  className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white"
                >
                  {savingNote ? "Saving..." : "Save Note"}
                </button>
              </form>
            </div>

            {/* Chronological Timeline */}
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="font-semibold text-slate-900 mb-3">
                Chronological Customer Timeline
              </h2>
              {data.timeline.length === 0 ? (
                <div className="text-sm text-slate-500 py-4">
                  No activity recorded yet.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-96 overflow-y-auto">
                  {data.timeline.map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-lg border border-slate-200 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          href={`/invoices/${ev.invoiceId}`}
                          className="font-semibold text-indigo-600 hover:underline"
                        >
                          {ev.title}
                        </Link>
                        <StatusBadge status={ev.type} />
                      </div>
                      <p className="mt-1 text-slate-700">{ev.detail}</p>
                      <div className="mt-1 text-[11px] text-slate-400">
                        {new Date(ev.timestamp).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

export default function CustomerProfilePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <CustomerProfileContent />
    </Suspense>
  );
}
