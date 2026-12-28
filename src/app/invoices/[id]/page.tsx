"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { formatMoney } from "@/lib/currencies";
import {
  ArrowLeft,
  Copy,
  Check,
  DollarSign,
  Mail,
  PauseCircle,
  PlayCircle,
  ExternalLink,
  Download,
  CopyPlus,
  Ban,
  Archive,
} from "lucide-react";

interface InvoiceDetail {
  id: string;
  invoiceNumber: string;
  currency: string;
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  paidCents: number;
  balanceCents: number;
  issueDate: string;
  dueDate: string;
  effectiveStatus: string;
  portalToken: string;
  remindersPaused: boolean;
  promisedPaymentDate: string | null;
  description: string | null;
  title: string | null;
  discountCents: number;
  taxLabel: string | null;
  paymentInstructions: string | null;
  paymentLink: string | null;
  lineItems: Array<{
    id: string;
    description: string;
    quantity: number;
    unitPriceCents: number;
    lineTotalCents: number;
  }>;
  client: {
    companyName: string;
    contactName: string;
    email: string;
  };
  payments: Array<{
    id: string;
    amountCents: number;
    currency: string;
    paymentMethod: string;
    reference: string | null;
    paidAt: string;
    notes: string | null;
  }>;
  reminderLogs: Array<{
    id: string;
    recipientEmail: string;
    subject: string;
    body: string;
    deliveryMode: string;
    status: string;
    sentAt: string;
    rule: { name: string } | null;
  }>;
  whatsappLogs: Array<{
    id: string; recipientPhone: string; body: string; status: string; direction: string;
    templateName: string | null; createdAt: string; rule: { name: string } | null;
  }>;
  customerResponses: Array<{
    id: string;
    authorType: string;
    authorName: string;
    responseType: string;
    message: string;
    promisedDate: string | null;
    isResolved: boolean;
    createdAt: string;
  }>;
}

function InvoiceDetailContent() {
  const params = useParams<{ id: string }>();
  const invoiceId = params.id;

  const [invoice, setInvoice] = useState<InvoiceDetail | null>(null);
  const [auditLogs, setAuditLogs] = useState<
    Array<{ id: string; action: string; metadata: string | null; createdAt: string }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [banner, setBanner] = useState("");
  const [error, setError] = useState("");

  // Payment form
  const [payEntryType, setPayEntryType] = useState("PAYMENT");
  const [payAmountMajor, setPayAmountMajor] = useState("");
  const [payMethod, setPayMethod] = useState("BANK_TRANSFER");
  const [payRef, setPayRef] = useState("");
  const [payNotes, setPayNotes] = useState("");
  const [paySubmitting, setPaySubmitting] = useState(false);

  // Internal note form
  const [noteText, setNoteText] = useState("");
  const [notePromisedDate, setNotePromisedDate] = useState("");
  const [noteSubmitting, setNoteSubmitting] = useState(false);

  const [reminding, setReminding] = useState(false);
  const [cycleDays, setCycleDays] = useState(30);

  const loadInvoice = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/invoices/${invoiceId}`);
      if (res.ok) {
        const data = await res.json();
        setInvoice(data.invoice);
        setAuditLogs(data.auditLogs || []);
        setPayAmountMajor((data.invoice.balanceCents / 100).toFixed(2));
      }
    } finally {
      setLoading(false);
    }
  }, [invoiceId]);

  useEffect(() => {
    let active = true;
    fetch(`/api/invoices/${invoiceId}`)
      .then(async (res) => {
        if (!active || !res.ok) return;
        const data = await res.json();
        setInvoice(data.invoice);
        setAuditLogs(data.auditLogs || []);
        setPayAmountMajor((data.invoice.balanceCents / 100).toFixed(2));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [invoiceId]);

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!invoice) return;
    setError("");
    setBanner("");
    const amountCents = Math.round(Number(payAmountMajor) * 100);
    if (!Number.isFinite(amountCents) || amountCents <= 0) {
      setError("Enter a valid positive payment amount");
      return;
    }

    setPaySubmitting(true);
    try {
      const res = await fetch(`/api/invoices/${invoice.id}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entryType: payEntryType,
          amountCents,
          paymentMethod: payMethod,
          reference: payRef || null,
          notes: payNotes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to record payment");
        return;
      }
      setPayRef("");
      setPayNotes("");
      setBanner(
        data.overpaidCents > 0
          ? `Recorded ${payEntryType.toLowerCase()}. Overpayment of ${formatMoney(data.overpaidCents, invoice.currency)} noted.`
          : `${payEntryType} recorded and invoice balance updated.`
      );
      await loadInvoice();
    } finally {
      setPaySubmitting(false);
    }
  }

  async function handleManualRemind() {
    if (!invoice) return;
    setError("");
    setBanner("");
    setReminding(true);
    try {
      const res = await fetch(`/api/invoices/${invoice.id}/remind`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to send reminder");
        return;
      }
      setBanner(
        `Reminder dispatched (${data.log.deliveryMode}) to ${data.log.recipientEmail}.`
      );
      await loadInvoice();
    } finally {
      setReminding(false);
    }
  }

  async function handleTogglePause() {
    if (!invoice) return;
    const res = await fetch(`/api/invoices/${invoice.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ remindersPaused: !invoice.remindersPaused }),
    });
    if (res.ok) {
      await loadInvoice();
    }
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!invoice || !noteText.trim()) return;
    setNoteSubmitting(true);
    try {
      const res = await fetch(`/api/invoices/${invoice.id}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: noteText,
          promisedDate: notePromisedDate || null,
        }),
      });
      if (res.ok) {
        setNoteText("");
        setNotePromisedDate("");
        await loadInvoice();
      }
    } finally {
      setNoteSubmitting(false);
    }
  }

  async function runLifecycleAction(
    action:
      | "ARCHIVE"
      | "VOID"
      | "WRITE_OFF"
      | "MARK_DISPUTED"
      | "DUPLICATE"
      | "CREATE_NEXT_CYCLE",
    extra?: { cycleDays?: number }
  ) {
    if (!invoice) return;
    setError("");
    setBanner("");
    const res = await fetch(`/api/invoices/${invoice.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...extra }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Action failed");
      return;
    }
    if (action === "CREATE_NEXT_CYCLE" && data.invoice?.id) {
      setBanner(
        `Created next recurring draft invoice ${data.invoice.invoiceNumber}.`
      );
      return;
    }
    setBanner(`Action ${action.replace(/_/g, " ")} completed.`);
    await loadInvoice();
  }

  function copyPortalLink() {
    if (!invoice) return;
    const url = `${window.location.origin}/portal/${invoice.portalToken}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <AppShell>
      {loading || !invoice ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading invoice workspace...
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <Link
                href="/invoices"
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 mb-2"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to invoices
              </Link>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold text-slate-900">
                  {invoice.invoiceNumber}
                </h1>
                <StatusBadge status={invoice.effectiveStatus} />
              </div>
              <p className="text-sm text-slate-600 mt-1">
                {invoice.client.companyName} ({invoice.client.contactName} •{" "}
                {invoice.client.email})
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`/api/invoices/${invoice.id}/pdf`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Download PDF
              </a>
              <button
                onClick={() => runLifecycleAction("DUPLICATE")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <CopyPlus className="h-3.5 w-3.5" />
                Duplicate
              </button>
              <div className="inline-flex items-center rounded-lg border border-slate-300 bg-white overflow-hidden">
                <select
                  aria-label="Recurring cycle"
                  value={cycleDays}
                  onChange={(e) => setCycleDays(Number(e.target.value))}
                  className="bg-white px-2 py-2 text-xs text-slate-700 border-r border-slate-200 focus:outline-none"
                >
                  <option value={7}>Weekly</option>
                  <option value={14}>Bi-weekly</option>
                  <option value={30}>Monthly</option>
                  <option value={90}>Quarterly</option>
                  <option value={365}>Yearly</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    runLifecycleAction("CREATE_NEXT_CYCLE", { cycleDays })
                  }
                  className="px-3 py-2 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                >
                  Next Cycle
                </button>
              </div>
              <button
                onClick={() => runLifecycleAction("VOID")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Ban className="h-3.5 w-3.5 text-rose-600" />
                Void
              </button>
              <button
                onClick={() => runLifecycleAction("ARCHIVE")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Archive className="h-3.5 w-3.5" />
                Archive
              </button>
              <button
                onClick={copyPortalLink}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copied ? "Portal Link Copied" : "Copy Client Portal Link"}
              </button>
              <Link
                href={`/portal/${invoice.portalToken}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Preview Portal
              </Link>
              <button
                onClick={handleTogglePause}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                {invoice.remindersPaused ? (
                  <>
                    <PlayCircle className="h-3.5 w-3.5 text-emerald-600" />
                    Resume Reminders
                  </>
                ) : (
                  <>
                    <PauseCircle className="h-3.5 w-3.5 text-amber-600" />
                    Pause Reminders
                  </>
                )}
              </button>
              {invoice.balanceCents > 0 && (
                <button
                  onClick={handleManualRemind}
                  disabled={reminding}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Mail className="h-3.5 w-3.5" />
                  {reminding ? "Sending..." : "Send Reminder Now"}
                </button>
              )}
            </div>
          </div>

          {banner && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
              {banner}
            </div>
          )}
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          {/* Summary Cards */}
          <div className="grid gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Total Billed</div>
              <div className="mt-1 text-xl font-bold font-mono text-slate-900">
                {formatMoney(invoice.totalCents, invoice.currency)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Paid to Date</div>
              <div className="mt-1 text-xl font-bold font-mono text-emerald-600">
                {formatMoney(invoice.paidCents, invoice.currency)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Balance Due</div>
              <div className="mt-1 text-xl font-bold font-mono text-rose-600">
                {formatMoney(invoice.balanceCents, invoice.currency)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Due Date</div>
              <div className="mt-1 text-lg font-semibold text-slate-900">
                {invoice.dueDate.slice(0, 10)}
              </div>
              {invoice.promisedPaymentDate && (
                <div className="text-xs text-emerald-700 mt-0.5">
                  Promised: {invoice.promisedPaymentDate.slice(0, 10)}
                </div>
              )}
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Record Payment / Adjustment */}
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2 mb-1">
                <DollarSign className="h-4 w-4 text-emerald-600" />
                Record Payment or Adjustment
              </h2>
              <p className="text-[11px] text-slate-500 mb-4">
                Record-only ledger. This platform does not process or hold
                customer funds.
              </p>
              <form onSubmit={handleRecordPayment} className="space-y-3">
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Entry Type
                    </label>
                    <select
                      value={payEntryType}
                      onChange={(e) => setPayEntryType(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
                    >
                      <option value="PAYMENT">Payment</option>
                      <option value="REVERSAL">Reversal</option>
                      <option value="REFUND">Refund</option>
                      <option value="ADJUSTMENT">Adjustment</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Amount ({invoice.currency})
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={payAmountMajor}
                      onChange={(e) => setPayAmountMajor(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Method
                    </label>
                    <select
                      value={payMethod}
                      onChange={(e) => setPayMethod(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
                    >
                      <option value="BANK_TRANSFER">Bank Transfer</option>
                      <option value="CARD">Card (record only)</option>
                      <option value="UPI">UPI (record only)</option>
                      <option value="CASH">Cash</option>
                      <option value="CHEQUE">Cheque</option>
                      <option value="PAYPAL">PayPal</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Transaction Reference
                    </label>
                    <input
                      value={payRef}
                      onChange={(e) => setPayRef(e.target.value)}
                      placeholder="TXN-984312"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Reason / Note {payEntryType !== "PAYMENT" ? "*" : ""}
                    </label>
                    <input
                      required={payEntryType !== "PAYMENT"}
                      value={payNotes}
                      onChange={(e) => setPayNotes(e.target.value)}
                      placeholder="Optional note or reversal reason"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={paySubmitting}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {paySubmitting ? "Recording..." : `Record ${payEntryType}`}
                </button>
              </form>

              {invoice.payments.length > 0 && (
                <div className="mt-5 border-t border-slate-200 pt-4">
                  <h3 className="text-xs font-semibold uppercase text-slate-500 mb-2">
                    Payment History
                  </h3>
                  <div className="space-y-2">
                    {invoice.payments.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between text-xs border border-slate-100 rounded-lg px-3 py-2 bg-slate-50"
                      >
                        <div>
                          <span className="font-medium text-slate-800">
                            {p.paymentMethod.replace(/_/g, " ")}
                          </span>
                          {p.reference && (
                            <span className="text-slate-500 ml-2">
                              ({p.reference})
                            </span>
                          )}
                          <div className="text-slate-400">
                            {p.paidAt.slice(0, 10)}
                          </div>
                        </div>
                        <span className="font-mono font-semibold text-emerald-700">
                          {formatMoney(p.amountCents, p.currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Follow-up Notes & Customer Responses */}
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="text-base font-semibold text-slate-900 mb-4">
                Follow-Up Timeline &amp; Client Responses
              </h2>
              <form onSubmit={handleAddNote} className="space-y-2.5 mb-5">
                <textarea
                  rows={2}
                  required
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Log a call summary or internal follow-up note..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-slate-600">
                      Promised date:
                    </label>
                    <input
                      type="date"
                      value={notePromisedDate}
                      onChange={(e) => setNotePromisedDate(e.target.value)}
                      className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={noteSubmitting}
                    className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    {noteSubmitting ? "Saving..." : "Add Note"}
                  </button>
                </div>
              </form>

              <div className="space-y-2.5 max-h-80 overflow-y-auto">
                {invoice.customerResponses.length === 0 ? (
                  <div className="text-xs text-slate-500 py-4 text-center">
                    No client responses or internal notes yet.
                  </div>
                ) : (
                  invoice.customerResponses.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-lg border border-slate-200 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          {r.authorName} ({r.authorType})
                        </span>
                        <StatusBadge status={r.responseType} />
                      </div>
                      <p className="mt-1.5 text-slate-700 whitespace-pre-wrap">
                        {r.message}
                      </p>
                      <div className="mt-1.5 text-[11px] text-slate-400">
                        {new Date(r.createdAt).toLocaleString()}
                        {r.promisedDate &&
                          ` • Promised: ${r.promisedDate.slice(0, 10)}`}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Line Items & Audit Timeline */}
          {invoice.lineItems && invoice.lineItems.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-200 text-sm font-semibold text-slate-900">
                Line Items
              </div>
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-2.5">Description</th>
                    <th className="px-5 py-2.5">Qty</th>
                    <th className="px-5 py-2.5 text-right">Unit Price</th>
                    <th className="px-5 py-2.5 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {invoice.lineItems.map((li) => (
                    <tr key={li.id}>
                      <td className="px-5 py-2.5 text-slate-800">{li.description}</td>
                      <td className="px-5 py-2.5 text-slate-600">{li.quantity}</td>
                      <td className="px-5 py-2.5 text-right font-mono">
                        {formatMoney(li.unitPriceCents, invoice.currency)}
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono font-semibold">
                        {formatMoney(li.lineTotalCents, invoice.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Reminder Logs */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-base font-semibold text-slate-900 mb-3">
              Reminder Dispatch Log
            </h2>
            {invoice.reminderLogs.length === 0 && invoice.whatsappLogs.length === 0 ? (
              <div className="text-sm text-slate-500 py-4">
                No reminders have been dispatched for this invoice yet.
              </div>
            ) : (
              <div className="space-y-3">
                {invoice.whatsappLogs.map(log => <div key={log.id} className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3.5 text-xs">
                  <div className="flex justify-between gap-2"><strong>WhatsApp {log.direction === "INBOUND" ? "reply" : "reminder"} · {log.status}</strong><span>{new Date(log.createdAt).toLocaleString()}</span></div>
                  <div className="mt-1 text-slate-600">To/from: {log.recipientPhone} · Template: {log.templateName || "Customer reply"} · Rule: {log.rule?.name || "—"}</div>
                  <pre className="mt-2 whitespace-pre-wrap font-sans">{log.body}</pre>
                </div>)}
                {invoice.reminderLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-lg border border-slate-200 p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-slate-900">
                        {log.subject}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700">
                          {log.deliveryMode}
                        </span>
                        <span className="text-slate-500">
                          {new Date(log.sentAt).toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <div className="text-slate-500 mt-0.5">
                      To: {log.recipientEmail} • Rule:{" "}
                      {log.rule?.name || "Manual Follow-Up"}
                    </div>
                    <pre className="mt-2 whitespace-pre-wrap font-sans text-slate-700 bg-slate-50 rounded p-2.5 border border-slate-100">
                      {log.body}
                    </pre>
                  </div>
                ))}
              </div>
            )}
          </div>

          {auditLogs.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="text-base font-semibold text-slate-900 mb-3">
                Audit Timeline
              </h2>
              <div className="space-y-2 text-xs">
                {auditLogs.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between rounded bg-slate-50 border border-slate-100 px-3 py-2"
                  >
                    <span className="font-mono text-slate-800">{a.action}</span>
                    <span className="text-slate-400">
                      {new Date(a.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}

export default function InvoiceDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
          Loading invoice workspace...
        </div>
      }
    >
      <InvoiceDetailContent />
    </Suspense>
  );
}
