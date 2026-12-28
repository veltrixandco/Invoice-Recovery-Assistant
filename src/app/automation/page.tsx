"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Play, Plus, RotateCcw, Send, Trash2, X } from "lucide-react";
import {
  DEFAULT_REMINDER_TEMPLATES,
  SUPPORTED_TEMPLATE_VARIABLES,
} from "@/lib/email-templates";

interface ReminderRuleRow {
  id: string;
  name: string;
  triggerType: string;
  offsetDays: number;
  subjectTemplate: string;
  bodyTemplate: string;
  channel: string;
  whatsappTemplateName: string | null;
  isActive: boolean;
  _count: { reminderLogs: number };
}

interface ReminderLogRow {
  id: string;
  recipientEmail: string;
  subject: string;
  body: string;
  deliveryMode: string;
  status: string;
  sentAt: string;
  invoice: { invoiceNumber: string; client: { companyName: string } };
  rule: { name: string } | null;
}

interface PreviewItem {
  invoiceId: string;
  invoiceNumber: string;
  ruleName: string;
  recipientEmail: string;
  remainingBalance: string;
  scheduledDate: string;
  sendingIdentity: string;
  subject: string;
  body: string;
}

export default function AutomationPage() {
  const [rules, setRules] = useState<ReminderRuleRow[]>([]);
  const [logs, setLogs] = useState<ReminderLogRow[]>([]);
  const [previews, setPreviews] = useState<PreviewItem[]>([]);
  const [automationEnabled, setAutomationEnabled] = useState(false);
  const [maxReminders, setMaxReminders] = useState(6);
  const [weekendBehavior, setWeekendBehavior] = useState("SKIP");
  const [suppressionList, setSuppressionList] = useState("");
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [banner, setBanner] = useState("");
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [triggerType, setTriggerType] = useState("AFTER_DUE");
  const [offsetDays, setOffsetDays] = useState(14);
  const [selectedPreset, setSelectedPreset] = useState(DEFAULT_REMINDER_TEMPLATES[0].key);
  const [tone, setTone] = useState(DEFAULT_REMINDER_TEMPLATES[0].tone);
  const [subjectTemplate, setSubjectTemplate] = useState(
    DEFAULT_REMINDER_TEMPLATES[0].subject
  );
  const [bodyTemplate, setBodyTemplate] = useState(
    DEFAULT_REMINDER_TEMPLATES[0].body
  );
  const [testResult, setTestResult] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [editingRule, setEditingRule] = useState<ReminderRuleRow | null>(null);
  const [editSubject, setEditSubject] = useState("");
  const [editBody, setEditBody] = useState("");
  const [editTone, setEditTone] = useState("Professional");
  const [channel, setChannel] = useState("EMAIL");
  const [whatsappTemplateName, setWhatsappTemplateName] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [rulesRes, logsRes, prevRes] = await Promise.all([
        fetch("/api/reminders/rules"),
        fetch("/api/reminders/logs"),
        fetch("/api/reminders/preview"),
      ]);
      if (rulesRes.ok) setRules((await rulesRes.json()).rules);
      if (logsRes.ok) setLogs((await logsRes.json()).logs);
      if (prevRes.ok) {
        const p = await prevRes.json();
        setPreviews(p.previews || []);
        setAutomationEnabled(Boolean(p.automationEnabled));
        setMaxReminders(p.maxRemindersPerInvoice ?? 6);
        setWeekendBehavior(p.weekendBehavior || "SKIP");
        setSuppressionList(p.suppressionList || "");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/reminders/rules"),
      fetch("/api/reminders/logs"),
      fetch("/api/reminders/preview"),
    ])
      .then(async ([rulesRes, logsRes, prevRes]) => {
        if (!active) return;
        if (rulesRes.ok) setRules((await rulesRes.json()).rules);
        if (logsRes.ok) setLogs((await logsRes.json()).logs);
        if (prevRes.ok) {
          const p = await prevRes.json();
          setPreviews(p.previews || []);
          setAutomationEnabled(Boolean(p.automationEnabled));
          setMaxReminders(p.maxRemindersPerInvoice ?? 6);
          setWeekendBehavior(p.weekendBehavior || "SKIP");
          setSuppressionList(p.suppressionList || "");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleRunNow() {
    setRunning(true);
    setBanner("");
    setError("");
    try {
      const res = await fetch("/api/reminders/run", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to execute reminders");
        return;
      }
      if (data.approvalRequired) {
        setError(
          "Automation is pending owner approval. Review the preview below and click 'Approve & Enable Automation'."
        );
        return;
      }
      setBanner(
        `Automation run complete: ${data.sent} sent, ${data.skipped} skipped, ${data.failed} failed.`
      );
      await loadAll();
    } finally {
      setRunning(false);
    }
  }

  async function handleApproveAutomation(enable: boolean) {
    setError("");
    setBanner("");
    const res = await fetch("/api/reminders/approve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        automationEnabled: enable,
        maxRemindersPerInvoice: maxReminders,
        weekendBehavior,
        suppressionList,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to update automation settings");
      return;
    }
    setAutomationEnabled(data.settings.automationEnabled);
    setBanner(
      data.settings.automationEnabled
        ? "Automatic reminders approved and enabled."
        : "Automatic reminders paused."
    );
    await loadAll();
  }

  async function handleToggleRule(rule: ReminderRuleRow) {
    const res = await fetch(`/api/reminders/rules/${rule.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !rule.isActive }),
    });
    if (res.ok) await loadAll();
  }

  async function handleDeleteRule(id: string) {
    const res = await fetch(`/api/reminders/rules/${id}`, { method: "DELETE" });
    if (res.ok) await loadAll();
  }

  function openTemplateEditor(rule: ReminderRuleRow) {
    setEditingRule(rule);
    setEditSubject(rule.subjectTemplate);
    setEditBody(rule.bodyTemplate);
  }

  async function saveTemplate() {
    if (!editingRule) return;
    const response = await fetch(`/api/reminders/rules/${editingRule.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subjectTemplate: editSubject, bodyTemplate: editBody }),
    });
    const data = await response.json();
    if (!response.ok) { setError(data.error || "Could not save template"); return; }
    setEditingRule(null); await loadAll();
  }

  async function sendTestEmail() {
    const response = await fetch("/api/reminders/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subjectTemplate: editSubject,
        bodyTemplate: editBody,
      }),
    });
    const data = await response.json();
    if (response.ok && data.status === "SENT") {
      setBanner(`Test email sent (${data.deliveryMode}) to ${data.recipient}.`);
    } else {
      setError(data.error || "Test email could not be sent.");
    }
  }

  async function handleCreateRule(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/reminders/rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          triggerType,
          offsetDays,
          subjectTemplate,
          bodyTemplate,
          channel,
          whatsappTemplateName: whatsappTemplateName || null,
          isActive: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to create rule");
        return;
      }
      setModalOpen(false);
      setName("");
      await loadAll();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Automated Reminder Workflows
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Configure follow-up cadence, customize templates, and inspect
              dispatched messages.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              onClick={handleRunNow}
              disabled={running}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Play className="h-4 w-4 text-indigo-600" />
              {running ? "Running..." : "Run Due Reminders Now"}
            </button>
            <button
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              New Rule
            </button>
          </div>
        </div>

        {banner && (
          <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm text-indigo-900">
            {banner}
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        {/* Owner Approval, Settings & Preview */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Automation Status:{" "}
                <span
                  className={
                    automationEnabled ? "text-emerald-700" : "text-amber-700"
                  }
                >
                  {automationEnabled
                    ? "Enabled & Approved"
                    : "Pending Owner Approval"}
                </span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Automatic reminders require explicit approval and stop
                automatically on Paid, Disputed, Void, Written Off, or
                Do-Not-Contact customers.
              </p>
            </div>
            <button
              onClick={() => handleApproveAutomation(!automationEnabled)}
              className={`rounded-lg px-4 py-2 text-xs font-semibold text-white ${
                automationEnabled
                  ? "bg-amber-600 hover:bg-amber-700"
                  : "bg-emerald-600 hover:bg-emerald-700"
              }`}
            >
              {automationEnabled
                ? "Pause Automation"
                : "Approve & Enable Automation"}
            </button>
          </div>

          <div className="grid sm:grid-cols-3 gap-3 text-xs pt-2 border-t border-slate-200">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Max Reminders / Invoice
              </label>
              <input
                type="number"
                min={1}
                max={30}
                value={maxReminders}
                onChange={(e) => setMaxReminders(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Weekend Behavior
              </label>
              <select
                value={weekendBehavior}
                onChange={(e) => setWeekendBehavior(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 bg-white"
              >
                <option value="SKIP">Skip Weekends</option>
                <option value="SEND">Send on Weekends</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Suppression List (emails)
              </label>
              <input
                value={suppressionList}
                onChange={(e) => setSuppressionList(e.target.value)}
                placeholder="bounce@client.com, optout@..."
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
              />
            </div>
          </div>

          {previews.length > 0 && (
            <div className="pt-3 border-t border-slate-200 space-y-2">
              <div className="text-xs font-semibold text-slate-700">
                Next Due Reminders Preview ({previews.length}):
              </div>
              {previews.slice(0, 3).map((p, idx) => (
                <div
                  key={`${p.invoiceId}-${idx}`}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1"
                >
                  <div className="flex flex-wrap justify-between font-semibold text-slate-900">
                    <span>
                      {p.invoiceNumber} ({p.remainingBalance}) →{" "}
                      {p.recipientEmail}
                    </span>
                    <span className="text-slate-500">
                      {p.ruleName} • {p.scheduledDate}
                    </span>
                  </div>
                  <div className="text-slate-500">From: {p.sendingIdentity}</div>
                  <div className="font-medium text-slate-800">{p.subject}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {editingRule && (
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div><h2 className="font-semibold text-slate-900">Message editor · {editingRule.name}</h2><p className="text-xs text-slate-500 mt-1">Variables are checked before saving. Customer content is safely escaped.</p></div>
              <button onClick={() => setEditingRule(null)} className="text-sm text-slate-500">Close</button>
            </div>
            <label className="block text-xs font-medium text-slate-700">Tone
              <select value={editTone} onChange={e => setEditTone(e.target.value)} className="ml-2 rounded border border-slate-300 px-2 py-1 bg-white">
                {["Friendly", "Professional", "Polite", "Firm"].map(t => <option key={t}>{t}</option>)}
              </select>
            </label>
            <label className="block text-xs font-medium text-slate-700">Subject<input value={editSubject} onChange={e => setEditSubject(e.target.value)} className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm" /></label>
            <label className="block text-xs font-medium text-slate-700">Message<textarea value={editBody} onChange={e => setEditBody(e.target.value)} rows={8} className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm" /></label>
            <div className="flex flex-wrap gap-1.5">{["customer_name","company_name","invoice_number","invoice_amount","currency","remaining_balance","due_date","days_overdue","payment_link","business_signature"].map(v => <button type="button" key={v} onClick={() => setEditBody(b => b + `{{${v}}}`)} className="rounded-full border border-slate-200 px-2 py-1 text-xs text-slate-600">{v}</button>)}</div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3"><div className="text-xs font-semibold text-slate-500">LIVE PREVIEW</div><div className="mt-2 text-sm font-semibold">{editSubject}</div><pre className="mt-1 whitespace-pre-wrap font-sans text-sm text-slate-700">{editBody}</pre></div>
            <div className="flex flex-wrap gap-2"><button onClick={saveTemplate} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm text-white">Save template</button><button onClick={sendTestEmail} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">Send test to my email</button><button onClick={() => { setEditSubject(editingRule.subjectTemplate); setEditBody(editingRule.bodyTemplate); }} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">Restore saved version</button></div>
          </section>
        )}
        {/* Rules List */}
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              Reminder Sequence Rules
            </h2>
          </div>
          {loading ? (
            <div className="p-6 text-sm text-slate-500">Loading rules...</div>
          ) : (
            <div className="divide-y divide-slate-200">
              {rules.map((rule) => (
                <div
                  key={rule.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                      <span className="font-semibold text-slate-900 text-sm">
                        {rule.name}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                        {rule.triggerType === "ON_DUE"
                          ? "On due date"
                          : rule.triggerType === "BEFORE_DUE"
                          ? `${rule.offsetDays}d before due`
                          : `${rule.offsetDays}d after due`}
                      </span>
                      <span className="text-xs text-slate-400">
                        {rule._count.reminderLogs} sent
                      </span>
                    </div>
                    <div className="text-xs text-slate-600">
                      Subject: {rule.subjectTemplate}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <button onClick={() => openTemplateEditor(rule)} className="rounded border border-slate-300 px-2 py-1 text-xs">Edit message</button>
                    <button
                      onClick={() => handleToggleRule(rule)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium border ${
                        rule.isActive
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-slate-100 text-slate-600"
                      }`}
                    >
                      {rule.isActive ? "Active" : "Paused"}
                    </button>
                    <button
                      onClick={() => handleDeleteRule(rule.id)}
                      className="text-slate-400 hover:text-rose-600 p-1"
                      title="Delete rule"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Dispatch Logs */}
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              Dispatch Log &amp; Local Outbox
            </h2>
          </div>
          {logs.length === 0 ? (
            <div className="p-6 text-sm text-slate-500">
              No reminders dispatched yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {logs.map((log) => (
                <div key={log.id} className="p-4 text-xs space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {log.invoice.invoiceNumber} ({log.invoice.client.companyName}) —{" "}
                      {log.subject}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px]">
                        {log.deliveryMode}
                      </span>
                      <span className="text-slate-500">
                        {new Date(log.sentAt).toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <div className="text-slate-500">
                    To: {log.recipientEmail} • Rule:{" "}
                    {log.rule?.name || "Manual"} • Status: {log.status}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl my-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-slate-900">
                Payment Reminder Message Editor
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateRule} className="space-y-3.5">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Rule Name *
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="14-Day Escalation"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Template Preset &amp; Tone
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={selectedPreset}
                      onChange={(e) => {
                        const found = DEFAULT_REMINDER_TEMPLATES.find(
                          (t) => t.key === e.target.value
                        );
                        setSelectedPreset(e.target.value);
                        if (found) {
                          setTone(found.tone);
                          setSubjectTemplate(found.subject);
                          setBodyTemplate(found.body);
                        }
                      }}
                      className="flex-1 rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
                    >
                      {DEFAULT_REMINDER_TEMPLATES.map((t) => (
                        <option key={t.key} value={t.key}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={tone}
                      onChange={(e) => setTone(e.target.value as typeof tone)}
                      className="rounded-lg border border-slate-300 px-2 py-2 text-xs bg-white"
                    >
                      <option value="FRIENDLY">Friendly</option>
                      <option value="PROFESSIONAL">Professional</option>
                      <option value="POLITE">Polite</option>
                      <option value="FIRM">Firm</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Trigger
                  </label>
                  <select
                    value={triggerType}
                    onChange={(e) => setTriggerType(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="BEFORE_DUE">Before Due Date</option>
                    <option value="ON_DUE">On Due Date</option>
                    <option value="AFTER_DUE">After Due Date</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Offset Days
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={365}
                    disabled={triggerType === "ON_DUE"}
                    value={triggerType === "ON_DUE" ? 0 : offsetDays}
                    onChange={(e) => setOffsetDays(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="text-xs font-medium text-slate-700">Delivery channel
                  <select value={channel} onChange={e => setChannel(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
                    <option value="EMAIL">Email (Active)</option>
                    <option value="WHATSAPP" disabled>WhatsApp Business (Coming Soon)</option>
                    <option value="BOTH" disabled>Email and WhatsApp (Coming Soon)</option>
                  </select>
                </label>
                {channel !== "EMAIL" && <label className="text-xs font-medium text-slate-700">Approved WhatsApp template name
                  <input required value={whatsappTemplateName} onChange={e => setWhatsappTemplateName(e.target.value)} placeholder="invoice_payment_reminder" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </label>}
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Email Subject Template *
                </label>
                <input
                  required
                  value={subjectTemplate}
                  onChange={(e) => setSubjectTemplate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-slate-700">
                    Email Body Template *
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const found = DEFAULT_REMINDER_TEMPLATES.find(
                        (t) => t.key === selectedPreset
                      );
                      if (found) {
                        setSubjectTemplate(found.subject);
                        setBodyTemplate(found.body);
                      }
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-600 hover:text-slate-900"
                  >
                    <RotateCcw className="h-3 w-3" /> Restore Default
                  </button>
                </div>
                <textarea
                  rows={5}
                  required
                  value={bodyTemplate}
                  onChange={(e) => setBodyTemplate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {SUPPORTED_TEMPLATE_VARIABLES.map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setBodyTemplate((b) => `${b} ${v}`)}
                      className="rounded bg-slate-100 hover:bg-slate-200 px-2 py-0.5 text-[11px] font-mono text-slate-700"
                    >
                      + {v}
                    </button>
                  ))}
                </div>
              </div>
              {testResult && (
                <div className="rounded-lg bg-indigo-50 border border-indigo-200 px-3 py-2 text-xs text-indigo-900">
                  {testResult}
                </div>
              )}
              <div className="flex flex-wrap justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={async () => {
                    setTestResult("");
                    const res = await fetch("/api/reminders/test", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ subjectTemplate, bodyTemplate }),
                    });
                    const d = await res.json();
                    setTestResult(
                      res.ok && d.status === "SENT"
                        ? `Test email sent (${d.deliveryMode}) to ${d.recipient}`
                        : d.error || "Test email could not be sent"
                    );
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Send className="h-3.5 w-3.5" /> Send Test Email
                </button>
                <div className="flex gap-2">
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
                    {submitting ? "Saving..." : "Save Rule"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
