"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";

interface AdminPayload {
  organizations: Array<{
    id: string;
    name: string;
    planTier: string;
    subscriptionStatus: string;
    trialEndsAt: string | null;
    onboardingCompleted: boolean;
    _count: {
      memberships: number;
      invoices: number;
      clients: number;
      reminderLogs: number;
    };
  }>;
  users: Array<{
    id: string;
    name: string;
    email: string;
    emailVerified: string | null;
    mfaEnabled: boolean;
    isPlatformAdmin: boolean;
  }>;
  emailStats: { sent: number; failed: number; skipped: number };
  failedJobs: Array<{
    id: string;
    organizationId: string;
    deliveryMode: string;
    errorMessage: string | null;
    sentAt: string;
  }>;
  supportRequests: Array<{
    id: string;
    name: string;
    email: string;
    subject: string;
    message: string;
    status: string;
    supportAccessGrantedUntil: string | null;
    createdAt: string;
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    organizationId: string | null;
    targetType: string | null;
    metadata: string | null;
    createdAt: string;
  }>;
  systemHealth: {
    database: string;
    smtpConfigured: boolean;
    stripeConfigured: boolean;
    uptimeSeconds: number;
  };
}

export default function AdminPortalPage() {
  const [data, setData] = useState<AdminPayload | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const loadAdmin = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin");
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setError(err.error || "Access denied");
        return;
      }
      setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin")
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          setError(err.error || "Access denied");
          return;
        }
        setData(await res.json());
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function extendTrial(orgId: string, planTier: string) {
    await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "UPDATE_ORG_SUBSCRIPTION",
        organizationId: orgId,
        planTier,
        subscriptionStatus: "TRIALING",
        extendTrialDays: 14,
      }),
    });
    await loadAdmin();
  }

  async function resolveSupport(id: string) {
    await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "UPDATE_SUPPORT_REQUEST",
        supportRequestId: id,
        status: "RESOLVED",
      }),
    });
    await loadAdmin();
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Platform Administration
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            SaaS operator console. Customer private financial records are
            excluded by design.
          </p>
        </div>

        {loading ? (
          <div className="p-8 bg-white rounded-xl border border-slate-200 text-center text-sm text-slate-500">
            Loading platform metrics...
          </div>
        ) : error || !data ? (
          <div className="p-6 bg-rose-50 border border-rose-200 rounded-xl text-sm text-rose-700">
            {error || "Platform administrator access required."}
          </div>
        ) : (
          <>
            {/* System Health & Email Stats */}
            <div className="grid gap-4 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-xs text-slate-500">System Health</div>
                <div className="mt-1 text-lg font-bold text-emerald-700">
                  DB: {data.systemHealth.database}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Uptime: {data.systemHealth.uptimeSeconds}s
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-xs text-slate-500">Organizations</div>
                <div className="mt-1 text-lg font-bold text-slate-900">
                  {data.organizations.length}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {data.users.length} registered users
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-xs text-slate-500">Email Delivery</div>
                <div className="mt-1 text-lg font-bold text-slate-900">
                  {data.emailStats.sent} sent
                </div>
                <div className="text-xs text-rose-600 mt-0.5">
                  {data.emailStats.failed} failed • {data.emailStats.skipped}{" "}
                  skipped
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-xs text-slate-500">Support Requests</div>
                <div className="mt-1 text-lg font-bold text-slate-900">
                  {
                    data.supportRequests.filter((s) => s.status !== "RESOLVED")
                      .length
                  }{" "}
                  open
                </div>
              </div>
            </div>

            {/* Registered Organizations */}
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 font-semibold text-slate-900 text-sm">
                Registered Organizations (Usage &amp; Trials)
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Organization</th>
                      <th className="px-4 py-2.5">Plan</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5">Usage Counts</th>
                      <th className="px-4 py-2.5 text-right">Trial Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {data.organizations.map((org) => (
                      <tr key={org.id}>
                        <td className="px-4 py-2.5 font-medium text-slate-900">
                          {org.name}
                        </td>
                        <td className="px-4 py-2.5">{org.planTier}</td>
                        <td className="px-4 py-2.5">
                          {org.subscriptionStatus}
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">
                          {org._count.memberships} users •{" "}
                          {org._count.invoices} invoices •{" "}
                          {org._count.reminderLogs} emails
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            onClick={() => extendTrial(org.id, org.planTier)}
                            className="rounded border border-slate-300 px-2.5 py-1 hover:bg-slate-50"
                          >
                            +14d Trial
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Support Requests & Audit History */}
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                <h2 className="font-semibold text-slate-900 text-sm">
                  Support Requests
                </h2>
                {data.supportRequests.length === 0 ? (
                  <div className="text-xs text-slate-500">
                    No support requests.
                  </div>
                ) : (
                  data.supportRequests.map((sr) => (
                    <div
                      key={sr.id}
                      className="rounded-lg border border-slate-200 p-3 text-xs space-y-1"
                    >
                      <div className="flex justify-between font-semibold text-slate-900">
                        <span>{sr.subject}</span>
                        <span>{sr.status}</span>
                      </div>
                      <div className="text-slate-500">
                        {sr.name} ({sr.email})
                      </div>
                      <p className="text-slate-700">{sr.message}</p>
                      {sr.status !== "RESOLVED" && (
                        <button
                          onClick={() => resolveSupport(sr.id)}
                          className="mt-1 rounded bg-slate-900 text-white px-2.5 py-1 text-[11px]"
                        >
                          Mark Resolved
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2.5">
                <h2 className="font-semibold text-slate-900 text-sm">
                  Audit History
                </h2>
                <div className="max-h-72 overflow-y-auto space-y-2">
                  {data.auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded border border-slate-100 bg-slate-50 p-2.5 text-xs"
                    >
                      <div className="flex justify-between font-mono text-slate-800">
                        <span>{log.action}</span>
                        <span className="text-slate-400">
                          {new Date(log.createdAt).toLocaleString()}
                        </span>
                      </div>
                      {log.metadata && (
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">
                          {log.metadata}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
