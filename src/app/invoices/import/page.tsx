"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { ArrowLeft, Download, Upload } from "lucide-react";

interface ValidationResult {
  headers: string[];
  preview: string[][];
  totalRows: number;
  validCount: number;
  errorCount: number;
  errors: Array<{ row: number; column: string; message: string }>;
}

interface ImportHistoryRow {
  id: string;
  fileName: string;
  status: string;
  totalRows: number;
  importedCount: number;
  skippedCount: number;
  createdAt: string;
}

export default function CsvImportWizardPage() {
  const [step, setStep] = useState(1);
  const [fileName, setFileName] = useState("invoices.csv");
  const [csv, setCsv] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const [history, setHistory] = useState<ImportHistoryRow[]>([]);
  const [resultJob, setResultJob] = useState<{
    jobId: string;
    imported: number;
    skipped: number;
  } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [mapping, setMapping] = useState({
    invoiceNumber: "",
    customerName: "",
    customerEmail: "",
    amount: "",
    currency: "",
    issueDate: "",
    dueDate: "",
    paidAmount: "",
    status: "",
  });

  async function loadHistory() {
    const res = await fetch("/api/invoices/import");
    if (res.ok) {
      const d = await res.json();
      setHistory(d.jobs || []);
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/invoices/import")
      .then((res) => (res.ok ? res.json() : { jobs: [] }))
      .then((d) => {
        if (active) setHistory(d.jobs || []);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleValidate(useMapping = false) {
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/invoices/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "VALIDATE",
          fileName,
          csv,
          ...(useMapping ? { mapping } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Validation failed");
        return;
      }
      setHeaders(data.headers);
      setValidation(data);

      if (!useMapping) {
        const findHeader = (...keys: string[]) =>
          data.headers.find((h: string) =>
            keys.includes(h.toLowerCase().replace(/[^a-z0-9]/g, ""))
          ) || "";
        setMapping({
          invoiceNumber: findHeader("invoicenumber", "invoice", "number"),
          customerName: findHeader("customername", "clientcompany", "company", "companyname"),
          customerEmail: findHeader("customeremail", "clientemail", "email"),
          amount: findHeader("amount", "invoiceamount", "total", "subtotal"),
          currency: findHeader("currency"),
          issueDate: findHeader("issuedate", "issue"),
          dueDate: findHeader("duedate", "due"),
          paidAmount: findHeader("paidamount", "paid"),
          status: findHeader("status", "invoicestatus"),
        });
        setStep(2);
      } else {
        setStep(3);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleExecute() {
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/invoices/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "EXECUTE",
          fileName,
          csv,
          mapping,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Import failed");
        return;
      }
      setResultJob(data);
      setStep(6);
      await loadHistory();
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <div className="space-y-6 max-w-4xl">
        <div>
          <Link
            href="/invoices"
            className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to invoices
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">
            CSV Invoice Import Wizard
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Upload, map columns, preview, validate, and import invoices with
            full error reporting.
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex flex-wrap gap-2 text-xs font-medium">
            {[
              "1. Upload",
              "2. Column Mapping",
              "3. Preview & Validate",
              "6. Result",
            ].map((label, idx) => (
              <span
                key={label}
                className={`rounded-full px-3 py-1 ${
                  step >= idx + 1
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                {label}
              </span>
            ))}
          </div>

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Select CSV File
                </label>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setFileName(f.name);
                      setCsv(await f.text());
                    }
                  }}
                  className="block w-full text-sm text-slate-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Or paste CSV rows
                </label>
                <textarea
                  rows={6}
                  value={csv}
                  onChange={(e) => setCsv(e.target.value)}
                  placeholder="invoiceNumber,customerName,customerEmail,amount,currency,issueDate,dueDate,paidAmount,status"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                />
              </div>
              <button
                disabled={busy || !csv.trim()}
                onClick={() => handleValidate(false)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <Upload className="h-4 w-4" />
                {busy ? "Parsing..." : "Next: Map Columns"}
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-3 gap-3 text-xs">
                {(
                  [
                    ["invoiceNumber", "Invoice Number *"],
                    ["customerName", "Customer Name *"],
                    ["customerEmail", "Customer Email *"],
                    ["amount", "Invoice Amount *"],
                    ["dueDate", "Due Date *"],
                    ["currency", "Currency"],
                    ["issueDate", "Issue Date"],
                    ["paidAmount", "Paid Amount"],
                    ["status", "Status"],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key}>
                    <label className="block font-medium text-slate-700 mb-1">
                      {label}
                    </label>
                    <select
                      value={mapping[key]}
                      onChange={(e) =>
                        setMapping({ ...mapping, [key]: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
                    >
                      <option value="">-- Select column --</option>
                      {headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
              <div className="flex justify-between">
                <button
                  onClick={() => setStep(1)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel / Back
                </button>
                <button
                  disabled={
                    busy ||
                    !mapping.invoiceNumber ||
                    !mapping.customerName ||
                    !mapping.customerEmail ||
                    !mapping.amount ||
                    !mapping.dueDate
                  }
                  onClick={() => handleValidate(true)}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  {busy ? "Validating..." : "Next: Preview & Validate"}
                </button>
              </div>
            </div>
          )}

          {step === 3 && validation && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                  Total Rows: <strong>{validation.totalRows}</strong>
                </div>
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-emerald-800">
                  Valid Rows: <strong>{validation.validCount}</strong>
                </div>
                <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-rose-800">
                  Errors: <strong>{validation.errorCount}</strong>
                </div>
              </div>

              {validation.errors.length > 0 && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs space-y-1 max-h-48 overflow-y-auto">
                  <div className="font-semibold text-rose-800">
                    Validation Errors (row &amp; column):
                  </div>
                  {validation.errors.map((err, i) => (
                    <div key={i} className="text-rose-700">
                      Row {err.row} [{err.column}]: {err.message}
                    </div>
                  ))}
                </div>
              )}

              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      {validation.headers.map((h) => (
                        <th key={h} className="px-3 py-2 font-medium">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {validation.preview.map((row, idx) => (
                      <tr key={idx}>
                        {row.map((cell, ci) => (
                          <td key={ci} className="px-3 py-2 text-slate-600">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-between">
                <button
                  onClick={() => setStep(2)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel / Back
                </button>
                <button
                  disabled={busy || validation.validCount === 0}
                  onClick={handleExecute}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {busy
                    ? "Importing..."
                    : `Import ${validation.validCount} Valid Invoice(s)`}
                </button>
              </div>
            </div>
          )}

          {step === 6 && resultJob && (
            <div className="space-y-4">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                Import complete: <strong>{resultJob.imported}</strong> imported,{" "}
                <strong>{resultJob.skipped}</strong> skipped.
              </div>
              <div className="flex flex-wrap gap-3">
                {resultJob.skipped > 0 && (
                  <a
                    href={`/api/invoices/import/${resultJob.jobId}/errors`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download Skipped Rows Report
                  </a>
                )}
                <Link
                  href="/invoices"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white"
                >
                  View Invoices
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Import History */}
        {history.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200 text-sm font-semibold text-slate-900">
              Import History
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-2.5">File</th>
                  <th className="px-4 py-2.5">Imported</th>
                  <th className="px-4 py-2.5">Skipped</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5 text-right">Error Report</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {history.map((job) => (
                  <tr key={job.id}>
                    <td className="px-4 py-2.5 font-medium">{job.fileName}</td>
                    <td className="px-4 py-2.5 text-emerald-700">
                      {job.importedCount}
                    </td>
                    <td className="px-4 py-2.5 text-rose-600">
                      {job.skippedCount}
                    </td>
                    <td className="px-4 py-2.5 text-slate-500">
                      {new Date(job.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {job.skippedCount > 0 ? (
                        <a
                          href={`/api/invoices/import/${job.id}/errors`}
                          className="text-indigo-600 hover:underline"
                        >
                          Download CSV
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
