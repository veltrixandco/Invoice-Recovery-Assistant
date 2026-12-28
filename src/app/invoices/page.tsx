"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { SUPPORTED_CURRENCIES, formatMoney } from "@/lib/currencies";
import { Download, Plus, Search, Upload, X } from "lucide-react";

interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  currency: string;
  totalCents: number;
  paidCents: number;
  balanceCents: number;
  issueDate: string;
  dueDate: string;
  effectiveStatus: string;
  promisedPaymentDate: string | null;
  client: { id: string; companyName: string; contactName: string };
  _count: { reminderLogs: number; customerResponses: number };
}

interface ClientOption {
  id: string;
  companyName: string;
  preferredCurrency: string;
  paymentTermsDays: number;
}

const STATUS_TABS = [
  "ALL",
  "OVERDUE",
  "OPEN",
  "SENT",
  "PARTIALLY_PAID",
  "DISPUTED",
  "PAID",
  "DRAFT",
  "VOID",
  "WRITTEN_OFF",
];

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"dueDate" | "balanceCents" | "totalCents">("dueDate");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const pageSize = 15;
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [exportError, setExportError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [formError, setFormError] = useState("");
  const [clientId, setClientId] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [title, setTitle] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [lineItems, setLineItems] = useState<
    Array<{ description: string; quantity: string; unitPrice: string }>
  >([{ description: "Consulting / Services", quantity: "1", unitPrice: "" }]);
  const [discountMajor, setDiscountMajor] = useState("0");
  const [taxLabel, setTaxLabel] = useState("Tax");
  const [taxMajor, setTaxMajor] = useState("0");
  const [invoiceStatus, setInvoiceStatus] = useState<"OPEN" | "DRAFT">("OPEN");
  const [paymentInstructions, setPaymentInstructions] = useState("");
  const [paymentLink, setPaymentLink] = useState("");
  const [issueDate, setIssueDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (search.trim()) params.set("q", search.trim());

      const [invRes, cliRes] = await Promise.all([
        fetch(`/api/invoices?${params.toString()}`),
        fetch("/api/clients"),
      ]);
      if (invRes.ok) {
        const d = await invRes.json();
        setInvoices(d.invoices);
      }
      if (cliRes.ok) {
        const c = await cliRes.json();
        setClients(c.clients);
        if (c.clients.length > 0 && !clientId) {
          setClientId(c.clients[0].id);
          setCurrency(c.clients[0].preferredCurrency);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, clientId]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (statusFilter !== "ALL") params.set("status", statusFilter);
    if (search.trim()) params.set("q", search.trim());

    Promise.all([
      fetch(`/api/invoices?${params.toString()}`),
      fetch("/api/clients"),
    ])
      .then(async ([invRes, cliRes]) => {
        if (!active) return;
        if (invRes.ok) setInvoices((await invRes.json()).invoices);
        if (cliRes.ok) {
          const c = await cliRes.json();
          setClients(c.clients);
          if (c.clients.length > 0 && !clientId) {
            setClientId(c.clients[0].id);
            setCurrency(c.clients[0].preferredCurrency);
          }
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter, search, clientId]);

  async function handleCreateInvoice(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    const parsedItems = lineItems.map((li) => ({
      description: li.description.trim() || "Line item",
      quantity: Number(li.quantity) || 1,
      unitPriceCents: Math.round((Number(li.unitPrice) || 0) * 100),
    }));
    const discountCents = Math.round((Number(discountMajor) || 0) * 100);
    const taxCents = Math.round((Number(taxMajor) || 0) * 100);

    if (parsedItems.some((i) => i.unitPriceCents <= 0 || i.quantity <= 0)) {
      setFormError("Each line item must have a positive quantity and unit price");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          invoiceNumber,
          title: title || null,
          currency,
          lineItems: parsedItems,
          discountCents,
          taxLabel: taxLabel || null,
          taxCents,
          issueDate,
          dueDate,
          status: invoiceStatus,
          paymentInstructions: paymentInstructions || null,
          paymentLink: paymentLink || null,
          description: description || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Failed to create invoice");
        return;
      }
      setModalOpen(false);
      setInvoiceNumber("");
      setTitle("");
      setLineItems([{ description: "Consulting / Services", quantity: "1", unitPrice: "" }]);
      setDiscountMajor("0");
      setTaxMajor("0");
      setDescription("");
      await loadData();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleExportCsv() {
    setExportError("");
    const res = await fetch("/api/invoices/export");
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setExportError(data.error || "CSV export unavailable on your plan");
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "invoices-ar-export.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const sortedInvoices = [...invoices].sort((a, b) => {
    const dir = sortDir === "asc" ? 1 : -1;
    if (sortBy === "dueDate") {
      return a.dueDate.localeCompare(b.dueDate) * dir;
    }
    return ((a[sortBy] as number) - (b[sortBy] as number)) * dir;
  });
  const totalPages = Math.max(1, Math.ceil(sortedInvoices.length / pageSize));
  const pagedInvoices = sortedInvoices.slice(
    (page - 1) * pageSize,
    page * pageSize
  );

  async function handleBulkAction(action: "ARCHIVE" | "PAUSE" | "RESUME") {
    if (selectedIds.length === 0) return;
    await Promise.all(
      selectedIds.map((id) =>
        fetch(`/api/invoices/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            action === "ARCHIVE"
              ? { action: "ARCHIVE" }
              : { remindersPaused: action === "PAUSE" }
          ),
        })
      )
    );
    setSelectedIds([]);
    await loadData();
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Invoices</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Track outstanding balances, due dates, and follow-up activity.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/invoices/import"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Upload className="h-4 w-4" />
              Import CSV
            </Link>
            <button
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>
            <button
              onClick={() => {
                if (!issueDate) {
                  setIssueDate(new Date().toISOString().slice(0, 10));
                  setDueDate(
                    new Date(Date.now() + 14 * 86400000)
                      .toISOString()
                      .slice(0, 10)
                  );
                }
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              New Invoice
            </button>
          </div>
        </div>

        {exportError && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
            {exportError}
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab}
                onClick={() => setStatusFilter(tab)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  statusFilter === tab
                    ? "bg-slate-900 text-white"
                    : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                {tab.replace(/_/g, " ")}
              </button>
            ))}
          </div>
          <div className="relative w-full md:w-72">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search invoice # or client..."
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Table */}
        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs">
            <span className="font-medium text-indigo-900">
              {selectedIds.length} invoice(s) selected
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => handleBulkAction("PAUSE")}
                className="rounded border border-indigo-300 bg-white px-2.5 py-1 font-medium text-slate-700"
              >
                Pause Reminders
              </button>
              <button
                onClick={() => handleBulkAction("RESUME")}
                className="rounded border border-indigo-300 bg-white px-2.5 py-1 font-medium text-slate-700"
              >
                Resume Reminders
              </button>
              <button
                onClick={() => handleBulkAction("ARCHIVE")}
                className="rounded border border-rose-300 bg-white px-2.5 py-1 font-medium text-rose-700"
              >
                Archive
              </button>
            </div>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-8 bg-slate-100 rounded animate-pulse" />
              ))}
            </div>
          ) : invoices.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No invoices match your filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 w-8">
                      <input
                        type="checkbox"
                        checked={
                          pagedInvoices.length > 0 &&
                          pagedInvoices.every((i) => selectedIds.includes(i.id))
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedIds(pagedInvoices.map((i) => i.id));
                          } else {
                            setSelectedIds([]);
                          }
                        }}
                      />
                    </th>
                    <th className="px-5 py-3 font-medium">Invoice #</th>
                    <th className="px-5 py-3 font-medium">Client</th>
                    <th className="px-5 py-3 font-medium">
                      <button
                        onClick={() => {
                          setSortBy("dueDate");
                          setSortDir((d) => (d === "asc" ? "desc" : "asc"));
                        }}
                        className="hover:text-slate-900"
                      >
                        Due Date {sortBy === "dueDate" ? (sortDir === "asc" ? "↑" : "↓") : ""}
                      </button>
                    </th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium">Activity</th>
                    <th className="px-5 py-3 font-medium text-right">
                      <button
                        onClick={() => {
                          setSortBy("totalCents");
                          setSortDir((d) => (d === "asc" ? "desc" : "asc"));
                        }}
                        className="hover:text-slate-900"
                      >
                        Total {sortBy === "totalCents" ? (sortDir === "asc" ? "↑" : "↓") : ""}
                      </button>
                    </th>
                    <th className="px-5 py-3 font-medium text-right">
                      <button
                        onClick={() => {
                          setSortBy("balanceCents");
                          setSortDir((d) => (d === "asc" ? "desc" : "asc"));
                        }}
                        className="hover:text-slate-900"
                      >
                        Balance Due {sortBy === "balanceCents" ? (sortDir === "asc" ? "↑" : "↓") : ""}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {pagedInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(inv.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedIds([...selectedIds, inv.id]);
                            } else {
                              setSelectedIds(selectedIds.filter((x) => x !== inv.id));
                            }
                          }}
                        />
                      </td>
                      <td className="px-5 py-3 font-medium">
                        <Link
                          href={`/invoices/${inv.id}`}
                          className="text-indigo-600 hover:underline"
                        >
                          {inv.invoiceNumber}
                        </Link>
                      </td>
                      <td className="px-5 py-3 text-slate-700">
                        {inv.client.companyName}
                      </td>
                      <td className="px-5 py-3 text-slate-600">
                        {inv.dueDate.slice(0, 10)}
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge status={inv.effectiveStatus} />
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-500">
                        {inv._count.reminderLogs} reminders •{" "}
                        {inv._count.customerResponses} notes/replies
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-slate-600">
                        {formatMoney(inv.totalCents, inv.currency)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono font-semibold text-slate-900">
                        {formatMoney(inv.balanceCents, inv.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {totalPages > 1 && (
                <div className="flex items-center justify-between px-5 py-3 border-t border-slate-200 text-xs text-slate-600">
                  <span>
                    Page {page} of {totalPages} ({sortedInvoices.length} total)
                  </span>
                  <div className="flex gap-2">
                    <button
                      disabled={page <= 1}
                      onClick={() => setPage((p) => p - 1)}
                      className="rounded border border-slate-300 px-2.5 py-1 disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <button
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => p + 1)}
                      className="rounded border border-slate-300 px-2.5 py-1 disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-slate-900">
                Create Receivable Invoice
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {clients.length === 0 ? (
              <div className="text-sm text-slate-600 py-4">
                Please{" "}
                <Link
                  href="/clients"
                  className="text-indigo-600 font-medium underline"
                >
                  create a client
                </Link>{" "}
                before adding an invoice.
              </div>
            ) : (
              <form onSubmit={handleCreateInvoice} className="space-y-3.5">
                {formError && (
                  <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700 flex items-center justify-between gap-2">
                    <span>{formError}</span>
                    {formError.toLowerCase().includes("upgrade") && (
                      <Link
                        href="/settings"
                        className="shrink-0 font-semibold underline text-indigo-700"
                      >
                        Upgrade plan
                      </Link>
                    )}
                  </div>
                )}
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Client *
                  </label>
                  <select
                    required
                    value={clientId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setClientId(nextId);
                      const found = clients.find((c) => c.id === nextId);
                      if (found) setCurrency(found.preferredCurrency);
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.companyName}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Invoice Number *
                    </label>
                    <input
                      required
                      value={invoiceNumber}
                      onChange={(e) => setInvoiceNumber(e.target.value)}
                      placeholder="INV-2026-001"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Currency
                    </label>
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    >
                      {SUPPORTED_CURRENCIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code} ({c.symbol})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Invoice Title
                    </label>
                    <input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Website Redesign Retainer"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Initial Status
                    </label>
                    <select
                      value={invoiceStatus}
                      onChange={(e) =>
                        setInvoiceStatus(e.target.value as "OPEN" | "DRAFT")
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    >
                      <option value="OPEN">Open (Active)</option>
                      <option value="DRAFT">Draft</option>
                    </select>
                  </div>
                </div>

                {/* Line Items */}
                <div className="space-y-2 rounded-lg border border-slate-200 p-3 bg-slate-50">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">
                      Line Items
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setLineItems([
                          ...lineItems,
                          { description: "", quantity: "1", unitPrice: "" },
                        ])
                      }
                      className="text-xs font-medium text-indigo-600 hover:underline"
                    >
                      + Add line item
                    </button>
                  </div>
                  {lineItems.map((li, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2">
                      <input
                        required
                        value={li.description}
                        onChange={(e) => {
                          const next = [...lineItems];
                          next[idx].description = e.target.value;
                          setLineItems(next);
                        }}
                        placeholder="Description"
                        className="col-span-6 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        step="0.1"
                        min="0.1"
                        required
                        value={li.quantity}
                        onChange={(e) => {
                          const next = [...lineItems];
                          next[idx].quantity = e.target.value;
                          setLineItems(next);
                        }}
                        placeholder="Qty"
                        className="col-span-2 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        value={li.unitPrice}
                        onChange={(e) => {
                          const next = [...lineItems];
                          next[idx].unitPrice = e.target.value;
                          setLineItems(next);
                        }}
                        placeholder={`Price (${currency})`}
                        className="col-span-4 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                      />
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Discount ({currency})
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={discountMajor}
                      onChange={(e) => setDiscountMajor(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Tax Label
                    </label>
                    <input
                      value={taxLabel}
                      onChange={(e) => setTaxLabel(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Tax ({currency})
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={taxMajor}
                      onChange={(e) => setTaxMajor(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Payment Instructions
                    </label>
                    <input
                      value={paymentInstructions}
                      onChange={(e) => setPaymentInstructions(e.target.value)}
                      placeholder="ACH / Wire to ..."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      External Payment Link
                    </label>
                    <input
                      value={paymentLink}
                      onChange={(e) => setPaymentLink(e.target.value)}
                      placeholder="https://pay..."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Issue Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={issueDate}
                      onChange={(e) => setIssueDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Due Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Description / Scope
                  </label>
                  <input
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Monthly retainer — Q4"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {submitting ? "Creating..." : "Create Invoice"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
