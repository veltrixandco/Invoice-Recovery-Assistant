"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { CheckCircle2 } from "lucide-react";

interface ResponseItem {
  id: string;
  authorType: string;
  authorName: string;
  responseType: string;
  message: string;
  promisedDate: string | null;
  isResolved: boolean;
  createdAt: string;
  invoice: {
    id: string;
    invoiceNumber: string;
    client: { companyName: string };
  };
}

export default function ResponsesPage() {
  const [responses, setResponses] = useState<ResponseItem[]>([]);
  const [onlyUnresolved, setOnlyUnresolved] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadResponses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/responses?unresolved=${onlyUnresolved ? "true" : "false"}`
      );
      if (res.ok) {
        const data = await res.json();
        setResponses(data.responses);
      }
    } finally {
      setLoading(false);
    }
  }, [onlyUnresolved]);

  useEffect(() => {
    let active = true;
    fetch(`/api/responses?unresolved=${onlyUnresolved ? "true" : "false"}`)
      .then(async (res) => {
        if (active && res.ok) setResponses((await res.json()).responses);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [onlyUnresolved]);

  async function toggleResolved(item: ResponseItem) {
    const res = await fetch(`/api/responses/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isResolved: !item.isResolved }),
    });
    if (res.ok) await loadResponses();
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Customer Responses &amp; Follow-Ups
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Review promises to pay, extension requests, and disputes submitted
              via client portals.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyUnresolved}
              onChange={(e) => setOnlyUnresolved(e.target.checked)}
              className="rounded border-slate-300"
            />
            Unresolved client replies only
          </label>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-200">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading responses...
            </div>
          ) : responses.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No responses recorded yet.
            </div>
          ) : (
            responses.map((item) => (
              <div
                key={item.id}
                className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/invoices/${item.invoice.id}`}
                      className="font-semibold text-sm text-indigo-600 hover:underline"
                    >
                      {item.invoice.invoiceNumber}
                    </Link>
                    <span className="text-sm text-slate-700">
                      • {item.invoice.client.companyName}
                    </span>
                    <StatusBadge status={item.responseType} />
                    {item.isResolved && (
                      <span className="inline-flex items-center gap-1 text-xs text-emerald-700 font-medium">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Resolved
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-800 whitespace-pre-wrap">
                    {item.message}
                  </p>
                  <div className="text-xs text-slate-500">
                    By {item.authorName} ({item.authorType}) •{" "}
                    {new Date(item.createdAt).toLocaleString()}
                    {item.promisedDate &&
                      ` • Promised payment: ${item.promisedDate.slice(0, 10)}`}
                  </div>
                </div>
                {item.authorType === "CLIENT" && (
                  <button
                    onClick={() => toggleResolved(item)}
                    className="shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {item.isResolved ? "Reopen" : "Mark Resolved"}
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
