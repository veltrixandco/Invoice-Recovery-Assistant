"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";

interface NotificationRow {
  id: string;
  category: string;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

type PrefKey =
  | "invoiceDueSoon"
  | "invoiceOverdue"
  | "paymentRecorded"
  | "reminderSent"
  | "emailFailed"
  | "paymentPromise"
  | "sequencePaused"
  | "importCompleted"
  | "importFailed"
  | "teamInvitation";

const PREF_LABELS: Array<{ key: PrefKey; label: string }> = [
  { key: "invoiceDueSoon", label: "Invoice due soon" },
  { key: "invoiceOverdue", label: "Invoice overdue" },
  { key: "paymentRecorded", label: "Payment recorded" },
  { key: "reminderSent", label: "Reminder successfully sent" },
  { key: "emailFailed", label: "Email failed" },
  { key: "paymentPromise", label: "Customer payment promise" },
  { key: "sequencePaused", label: "Reminder sequence paused" },
  { key: "importCompleted", label: "Import completed" },
  { key: "importFailed", label: "Import failed" },
  { key: "teamInvitation", label: "Team invitation" },
];

export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [prefs, setPrefs] = useState<Record<PrefKey, boolean> | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [nRes, pRes] = await Promise.all([
        fetch("/api/notifications"),
        fetch("/api/notifications/preferences"),
      ]);
      if (nRes.ok) setItems((await nRes.json()).notifications || []);
      if (pRes.ok) setPrefs((await pRes.json()).preferences);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/notifications"),
      fetch("/api/notifications/preferences"),
    ])
      .then(async ([nRes, pRes]) => {
        if (!active) return;
        if (nRes.ok) setItems((await nRes.json()).notifications || []);
        if (pRes.ok) setPrefs((await pRes.json()).preferences);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function markAllRead() {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    await load();
  }

  async function togglePref(key: PrefKey) {
    if (!prefs) return;
    const nextVal = !prefs[key];
    setPrefs({ ...prefs, [key]: nextVal });
    await fetch("/api/notifications/preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [key]: nextVal }),
    });
  }

  return (
    <AppShell>
      <div className="space-y-6 max-w-4xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Notifications &amp; Preferences
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Workspace alerts and per-user notification controls.
            </p>
          </div>
          {items.some((i) => !i.isRead) && (
            <button
              onClick={markAllRead}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Mark all read
            </button>
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white divide-y divide-slate-200">
            {loading ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Loading notifications...
              </div>
            ) : items.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                You&apos;re all caught up—no notifications yet.
              </div>
            ) : (
              items.map((n) => (
                <div
                  key={n.id}
                  className={`p-4 ${n.isRead ? "bg-white" : "bg-indigo-50/40"}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-slate-900">
                      {n.title}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {new Date(n.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{n.message}</p>
                  {n.link && (
                    <Link
                      href={n.link}
                      className="mt-2 inline-block text-xs font-medium text-indigo-600 hover:underline"
                    >
                      View details
                    </Link>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 h-fit space-y-3">
            <h2 className="font-semibold text-slate-900 text-sm">
              Notification Preferences
            </h2>
            {prefs && (
              <div className="space-y-2.5 text-xs">
                {PREF_LABELS.map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center justify-between cursor-pointer"
                  >
                    <span className="text-slate-700">{item.label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(prefs[item.key])}
                      onChange={() => togglePref(item.key)}
                      className="rounded border-slate-300"
                    />
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
