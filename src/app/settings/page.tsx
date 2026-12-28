"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AppShell, SessionInfo } from "@/components/AppShell";
import { SUPPORTED_CURRENCIES } from "@/lib/currencies";
import { CheckCircle2 } from "lucide-react";
import { WhatsAppConnectCard } from "@/components/WhatsAppConnectCard";

interface BillingData {
  currentPlan: {
    tier: "FREE" | "STARTER" | "GROWTH" | "TEAM";
    name: string;
    monthlyPriceUsd: number;
    annualPriceUsd: number;
    limits: {
      maxActiveInvoices: number;
      maxCustomers: number;
      maxReminderRules: number;
      maxTeamMembers: number;
    };
  };
  billingInterval: "MONTHLY" | "ANNUAL";
  subscriptionStatus: string;
  activeProvider: string;
  stripeConfigured: boolean;
  usage: {
    activeInvoices: number;
    customers: number;
    reminderRules: number;
    teamMembers: number;
  };
  subscriptionInvoices: Array<{
    id: string;
    planTier: string;
    billingInterval: string;
    amountCents: number;
    currency: string;
    status: string;
    issuedAt: string;
  }>;
  plans: Array<{
    tier: "FREE" | "STARTER" | "GROWTH" | "TEAM";
    name: string;
    monthlyPriceUsd: number;
    annualPriceUsd: number;
    tagline: string;
    features: string[];
  }>;
}

interface TeamMember {
  id: string;
  role: string;
  user: { id: string; name: string; email: string };
}

export default function SettingsPage() {
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [billing, setBilling] = useState<BillingData | null>(null);
  const [members, setMembers] = useState<TeamMember[]>([]);

  const [orgName, setOrgName] = useState("");
  const [baseCurrency, setBaseCurrency] = useState("USD");
  const [senderName, setSenderName] = useState("");
  const [senderEmail, setSenderEmail] = useState("");
  const [replyToEmail, setReplyToEmail] = useState("");
  const [businessSignature, setBusinessSignature] = useState("");
  const [orgMessage, setOrgMessage] = useState("");
  const [orgError, setOrgError] = useState("");

  // Team invite
  const [memberName, setMemberName] = useState("");
  const [memberEmail, setMemberEmail] = useState("");
  const [memberPassword, setMemberPassword] = useState("");
  const [memberRole, setMemberRole] = useState("MEMBER");
  const [memberError, setMemberError] = useState("");
  const [billingMessage, setBillingMessage] = useState("");
  const [billingInterval, setBillingInterval] = useState<"MONTHLY" | "ANNUAL">("MONTHLY");

  const loadSettingsData = useCallback(async () => {
    const [bRes, tRes] = await Promise.all([
      fetch("/api/billing"),
      fetch("/api/team"),
    ]);
    if (bRes.ok) setBilling(await bRes.json());
    if (tRes.ok) setMembers((await tRes.json()).members);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([fetch("/api/billing"), fetch("/api/team")])
      .then(async ([bRes, tRes]) => {
        if (!active) return;
        if (bRes.ok) setBilling(await bRes.json());
        if (tRes.ok) setMembers((await tRes.json()).members);
      });
    return () => {
      active = false;
    };
  }, []);

  function handleSessionLoaded(s: SessionInfo) {
    setSession(s);
    setOrgName(s.organization.name);
    setBaseCurrency(s.organization.baseCurrency);
    setSenderName(s.organization.senderName || "");
    setSenderEmail(s.organization.senderEmail || "");
    setReplyToEmail(s.organization.replyToEmail || "");
    setBusinessSignature(s.organization.businessSignature || "");
  }

  async function handleSaveOrg(e: React.FormEvent) {
    e.preventDefault();
    setOrgMessage("");
    setOrgError("");
    const res = await fetch("/api/organization", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: orgName,
        baseCurrency,
        senderName: senderName || null,
        senderEmail: senderEmail || "",
        replyToEmail: replyToEmail || "",
        businessSignature: businessSignature || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setOrgError(data.error || "Failed to update organization");
      return;
    }
    setOrgMessage("Organization settings saved.");
  }

  async function handlePlanChange(tier: "FREE" | "STARTER" | "GROWTH" | "TEAM") {
    setBillingMessage("");
    const res = await fetch("/api/billing/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "SWITCH",
        planTier: tier,
        billingInterval,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBillingMessage(data.error || "Plan update failed");
      return;
    }
    if (data.mode === "STRIPE_CHECKOUT" && data.checkoutUrl) {
      window.location.assign(data.checkoutUrl);
      return;
    }
    setBillingMessage(`Subscription updated to ${tier} (${billingInterval}).`);
    await loadSettingsData();
  }

  async function handleCancelSubscription() {
    setBillingMessage("");
    const res = await fetch("/api/billing/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CANCEL" }),
    });
    if (res.ok) {
      setBillingMessage("Subscription canceled and reverted to Free plan.");
      await loadSettingsData();
    }
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    setMemberError("");
    const res = await fetch("/api/team", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: memberName,
        email: memberEmail,
        password: memberPassword,
        role: memberRole,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMemberError(data.error || "Failed to add team member");
      return;
    }
    setMemberName("");
    setMemberEmail("");
    setMemberPassword("");
    await loadSettingsData();
  }

  return (
    <AppShell onSessionLoaded={handleSessionLoaded}>
      <div className="space-y-8">
        <div>
          <div className="mb-2 text-[10px] font-semibold uppercase tracking-[.16em] text-[#24815a]">Workspace</div>
          <h1 className="page-heading text-3xl font-semibold text-slate-900">
            Settings &amp; Subscription Billing
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Configure your organization, team access, and monthly subscription
            plan.
          </p>
        </div>

        {/* Organization Settings */}
        <WhatsAppConnectCard />
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-semibold text-slate-900 mb-4">
            Organization &amp; Sender Identity
          </h2>
          {orgMessage && (
            <div className="mb-3 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm text-emerald-800">
              {orgMessage}
            </div>
          )}
          {orgError && (
            <div className="mb-3 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">
              {orgError}
            </div>
          )}
          <form onSubmit={handleSaveOrg} className="space-y-4 max-w-2xl">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Organization Name
                </label>
                <input
                  required
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Base Reporting Currency
                </label>
                <select
                  value={baseCurrency}
                  onChange={(e) => setBaseCurrency(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {SUPPORTED_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Sender Name
                </label>
                <input
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Custom Sender Email (Growth+)
                </label>
                <input
                  type="email"
                  value={senderEmail}
                  onChange={(e) => setSenderEmail(e.target.value)}
                  placeholder="ar@yourdomain.com"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Reply-To Email
                </label>
                <input
                  type="email"
                  value={replyToEmail}
                  onChange={(e) => setReplyToEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Reminder signature</label>
              <textarea value={businessSignature} onChange={e => setBusinessSignature(e.target.value)} maxLength={500} rows={2} placeholder={orgName} className="w-full max-w-2xl rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <p className="mt-1 text-xs text-slate-500">The platform sender remains verified. Replies go to your address above.</p>
            </div>
            <button
              type="submit"
              disabled={!session}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              Save Settings
            </button>
          </form>
        </div>

        {/* Subscription & Usage */}
        {billing && (
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Subscription Plan: {billing.currentPlan.name} ($
                  {billing.currentPlan.monthlyPriceUsd}/mo)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Provider: {billing.activeProvider} ({billing.billingInterval}{" "}
                  billing)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex rounded-lg border border-slate-300 overflow-hidden text-xs">
                  <button
                    type="button"
                    onClick={() => setBillingInterval("MONTHLY")}
                    className={`px-3 py-1 ${
                      billingInterval === "MONTHLY"
                        ? "bg-slate-900 text-white"
                        : "bg-white text-slate-700"
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingInterval("ANNUAL")}
                    className={`px-3 py-1 ${
                      billingInterval === "ANNUAL"
                        ? "bg-slate-900 text-white"
                        : "bg-white text-slate-700"
                    }`}
                  >
                    Annual
                  </button>
                </div>
                <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-medium text-emerald-700">
                  {billing.subscriptionStatus}
                </span>
              </div>
            </div>

            {billingMessage && (
              <div className="rounded-lg bg-indigo-50 border border-indigo-200 px-3 py-2 text-sm text-indigo-900">
                {billingMessage}
              </div>
            )}

            {/* Usage Meters */}
            <div className="grid gap-4 sm:grid-cols-3 text-xs">
              <div className="rounded-lg border border-slate-200 p-3.5 bg-slate-50">
                <div className="text-slate-500">Active Open Invoices</div>
                <div className="mt-1 text-base font-bold text-slate-900">
                  {billing.usage.activeInvoices} /{" "}
                  {billing.currentPlan.limits.maxActiveInvoices}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3.5 bg-slate-50">
                <div className="text-slate-500">Reminder Rules</div>
                <div className="mt-1 text-base font-bold text-slate-900">
                  {billing.usage.reminderRules} /{" "}
                  {billing.currentPlan.limits.maxReminderRules}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3.5 bg-slate-50">
                <div className="text-slate-500">Team Members</div>
                <div className="mt-1 text-base font-bold text-slate-900">
                  {billing.usage.teamMembers} /{" "}
                  {billing.currentPlan.limits.maxTeamMembers}
                </div>
              </div>
            </div>

            {/* Plan Cards */}
            <div className="grid gap-4 lg:grid-cols-4">
              {billing.plans.map((plan) => {
                const isCurrent = plan.tier === billing.currentPlan.tier;
                const price =
                  billingInterval === "ANNUAL"
                    ? `${plan.annualPriceUsd}/yr`
                    : `${plan.monthlyPriceUsd}/mo`;
                return (
                  <div
                    key={plan.tier}
                    className={`rounded-xl border p-5 flex flex-col justify-between ${
                      isCurrent
                        ? "border-indigo-500 bg-indigo-50/30"
                        : "border-slate-200"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900">
                          {plan.name}
                        </span>
                        <span className="font-bold text-base text-slate-900">
                          ${price}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        {plan.tagline}
                      </p>
                      <ul className="mt-3 space-y-1.5">
                        {plan.features.map((f) => (
                          <li
                            key={f}
                            className="flex items-center gap-1.5 text-xs text-slate-700"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                            {f}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <button
                      disabled={isCurrent}
                      onClick={() => handlePlanChange(plan.tier)}
                      className={`mt-4 w-full rounded-lg py-2 text-xs font-medium ${
                        isCurrent
                          ? "bg-slate-200 text-slate-600 cursor-default"
                          : "bg-indigo-600 text-white hover:bg-indigo-700"
                      }`}
                    >
                      {isCurrent ? "Current Plan" : `Switch to ${plan.name}`}
                    </button>
                  </div>
                );
              })}
            </div>

            {billing.currentPlan.tier !== "FREE" && (
              <div className="flex justify-end">
                <button
                  onClick={handleCancelSubscription}
                  className="text-xs font-medium text-rose-600 hover:underline"
                >
                  Cancel subscription
                </button>
              </div>
            )}

            {billing.subscriptionInvoices.length > 0 && (
              <div className="border-t border-slate-200 pt-4">
                <h3 className="text-xs font-semibold uppercase text-slate-500 mb-2">
                  Billing Invoice History
                </h3>
                <div className="space-y-1.5 text-xs">
                  {billing.subscriptionInvoices.map((inv) => (
                    <div
                      key={inv.id}
                      className="flex items-center justify-between rounded bg-slate-50 border border-slate-200 px-3 py-2"
                    >
                      <span>
                        {inv.planTier} ({inv.billingInterval}) •{" "}
                        {inv.issuedAt.slice(0, 10)}
                      </span>
                      <span className="font-mono font-semibold">
                        ${(inv.amountCents / 100).toFixed(2)} {inv.currency} —{" "}
                        {inv.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Team Members */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            Team Members
          </h2>
          {memberError && (
            <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">
              {memberError}
            </div>
          )}
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
            {members.map((m) => (
              <div
                key={m.id}
                className="px-4 py-3 flex items-center justify-between text-sm"
              >
                <div>
                  <span className="font-medium text-slate-900">
                    {m.user.name}
                  </span>
                  <span className="text-slate-500 ml-2 text-xs">
                    {m.user.email}
                  </span>
                </div>
                <span className="rounded bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                  {m.role}
                </span>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddMember}
            className="grid grid-cols-1 sm:grid-cols-5 gap-3 pt-2"
          >
            <input
              required
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
              placeholder="Full name"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="email"
              required
              value={memberEmail}
              onChange={(e) => setMemberEmail(e.target.value)}
              placeholder="Email address"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="password"
              required
              minLength={8}
              value={memberPassword}
              onChange={(e) => setMemberPassword(e.target.value)}
              placeholder="Temp password"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={memberRole}
              onChange={(e) => setMemberRole(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="ADMIN">Administrator</option>
              <option value="FINANCE_MANAGER">Finance Manager</option>
              <option value="MEMBER">Team Member</option>
              <option value="READ_ONLY">Read-only Member</option>
            </select>
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              Add Member
            </button>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
