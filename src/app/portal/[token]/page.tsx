"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { StatusBadge } from "@/components/StatusBadge";
import { formatMoney } from "@/lib/currencies";
import { CheckCircle2, Copy, Check, ExternalLink } from "lucide-react";

interface PortalInvoice {
  invoiceNumber: string;
  currency: string;
  totalCents: number;
  paidCents: number;
  balanceCents: number;
  issueDate: string;
  dueDate: string;
  effectiveStatus: string;
  promisedPaymentDate: string | null;
  description: string | null;
  paymentTerms: string | null;
  paymentInstructions: string | null;
  paymentLink: string | null;
  organization: { name: string; replyToEmail: string | null };
  client: { companyName: string; contactName: string };
  responses: Array<{
    id: string;
    authorName: string;
    responseType: string;
    message: string;
    promisedDate: string | null;
    createdAt: string;
  }>;
}

function ClientPortalContent() {
  const params = useParams<{ token: string }>();
  const token = params.token;

  const [invoice, setInvoice] = useState<PortalInvoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [authorName, setAuthorName] = useState("");
  const [responseType, setResponseType] = useState("PROMISE_TO_PAY");
  const [promisedDate, setPromisedDate] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [copiedDetails, setCopiedDetails] = useState(false);

  const loadPortal = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/portal/${token}`);
      if (!res.ok) {
        setNotFound(true);
        return;
      }
      const data = await res.json();
      setInvoice(data.invoice);
      setAuthorName(data.invoice.client.contactName);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    let active = true;
    fetch(`/api/portal/${token}`)
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) {
          setNotFound(true);
          return;
        }
        const data = await res.json();
        setInvoice(data.invoice);
        setAuthorName(data.invoice.client.contactName);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitted(false);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/portal/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          authorName,
          responseType,
          message,
          promisedDate: promisedDate || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to submit response");
        return;
      }
      setMessage("");
      setSubmitted(true);
      await loadPortal();
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading invoice portal...
      </div>
    );
  }

  if (notFound || !invoice) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <h1 className="text-lg font-semibold text-slate-900">
            Portal Link Unavailable
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            This invoice portal link is invalid or has expired.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                {invoice.organization.name}
              </div>
              <h1 className="mt-1 text-2xl font-bold text-slate-900">
                Invoice {invoice.invoiceNumber}
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Billed to {invoice.client.companyName}
              </p>
            </div>
            <StatusBadge status={invoice.effectiveStatus} />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-5 border-b border-slate-200">
            <div>
              <div className="text-xs text-slate-500">Total</div>
              <div className="font-mono font-semibold text-slate-900 mt-0.5">
                {formatMoney(invoice.totalCents, invoice.currency)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Paid</div>
              <div className="font-mono font-semibold text-emerald-700 mt-0.5">
                {formatMoney(invoice.paidCents, invoice.currency)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Balance Due</div>
              <div className="font-mono font-bold text-rose-600 mt-0.5">
                {formatMoney(invoice.balanceCents, invoice.currency)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Due Date</div>
              <div className="font-semibold text-slate-900 mt-0.5">
                {invoice.dueDate.slice(0, 10)}
              </div>
            </div>
          </div>

          {invoice.description && (
            <p className="mt-4 text-sm text-slate-600">{invoice.description}</p>
          )}

          {invoice.balanceCents > 0 &&
            (invoice.paymentLink || invoice.paymentInstructions) && (
              <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
                      Pay this invoice
                    </div>
                    <div className="text-sm font-semibold text-slate-900 mt-0.5">
                      Balance due:{" "}
                      <span className="font-mono">
                        {formatMoney(invoice.balanceCents, invoice.currency)}
                      </span>
                      {invoice.paymentTerms ? ` · ${invoice.paymentTerms}` : ""}
                    </div>
                  </div>
                  {invoice.paymentLink && (
                    <a
                      href={invoice.paymentLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#167653] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0e5c40] shadow-sm"
                    >
                      Pay Now
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                </div>
                {invoice.paymentInstructions && (
                  <div className="rounded-lg border border-emerald-200 bg-white p-3 text-xs text-slate-700 flex items-start justify-between gap-3">
                    <div className="whitespace-pre-wrap leading-relaxed">
                      <div className="font-semibold text-slate-900 mb-1">
                        Payment Instructions / Bank / UPI
                      </div>
                      {invoice.paymentInstructions}
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(
                          invoice.paymentInstructions || ""
                        );
                        setCopiedDetails(true);
                        setTimeout(() => setCopiedDetails(false), 2000);
                      }}
                      className="shrink-0 inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {copiedDetails ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Copy
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            )}

          {/* Response Form */}
          <div className="mt-6">
            <h2 className="text-base font-semibold text-slate-900 mb-3">
              Submit Payment Update or Question
            </h2>
            {submitted && (
              <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Your response has been logged with {invoice.organization.name}.
              </div>
            )}
            {error && (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Your Name *
                  </label>
                  <input
                    required
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Response Type *
                  </label>
                  <select
                    value={responseType}
                    onChange={(e) => setResponseType(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="PROMISE_TO_PAY">Promise to Pay</option>
                    <option value="EXTENSION_REQUEST">
                      Request Due Date Extension
                    </option>
                    <option value="DISPUTE">Flag Invoice Dispute</option>
                    <option value="GENERAL_REPLY">General Message</option>
                  </select>
                </div>
              </div>

              {(responseType === "PROMISE_TO_PAY" ||
                responseType === "EXTENSION_REQUEST") && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Expected Payment Date{" "}
                    {responseType === "PROMISE_TO_PAY" ? "*" : "(Optional)"}
                  </label>
                  <input
                    type="date"
                    required={responseType === "PROMISE_TO_PAY"}
                    value={promisedDate}
                    onChange={(e) => setPromisedDate(e.target.value)}
                    className="w-full sm:w-64 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Message / Payment Reference *
                </label>
                <textarea
                  rows={3}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share payment confirmation, expected transfer date, or question..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {submitting ? "Submitting..." : "Send Update"}
              </button>
            </form>
          </div>
        </div>

        {invoice.responses.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Submitted Updates
            </h3>
            <div className="space-y-2.5">
              {invoice.responses.map((r) => (
                <div
                  key={r.id}
                  className="rounded-lg border border-slate-200 p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">
                      {r.authorName}
                    </span>
                    <StatusBadge status={r.responseType} />
                  </div>
                  <p className="mt-1 text-slate-700">{r.message}</p>
                  <div className="mt-1 text-[11px] text-slate-400">
                    {new Date(r.createdAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ClientPortalPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
          Loading invoice portal...
        </div>
      }
    >
      <ClientPortalContent />
    </Suspense>
  );
}
