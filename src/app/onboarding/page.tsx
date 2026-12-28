"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SUPPORTED_CURRENCIES } from "@/lib/currencies";

export default function OnboardingWizardPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // Step 1: Personal info
  const [fullName, setFullName] = useState("");
  const [businessEmail, setBusinessEmail] = useState("");
  const [personalCountry, setPersonalCountry] = useState("United States");
  const [preferredLanguage, setPreferredLanguage] = useState("en");
  const [timezone, setTimezone] = useState("UTC");

  // Step 2: Business info
  const [businessName, setBusinessName] = useState("");
  const [website, setWebsite] = useState("");
  const [businessType, setBusinessType] = useState("Digital Agency");
  const [businessCountry, setBusinessCountry] = useState("United States");
  const [address, setAddress] = useState("");
  const [baseCurrency, setBaseCurrency] = useState("USD");
  const [billingEmail, setBillingEmail] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [phone, setPhone] = useState("");

  // Step 3: Invoice preferences
  const [defaultPaymentTermsDays, setDefaultPaymentTermsDays] = useState(14);
  const [preferredReminderLang, setPreferredReminderLang] = useState("en");
  const [businessSignature, setBusinessSignature] = useState("");
  const [workingDays, setWorkingDays] = useState("MON,TUE,WED,THU,FRI");
  const [sendingHoursStart, setSendingHoursStart] = useState(9);
  const [sendingHoursEnd, setSendingHoursEnd] = useState(18);

  // Step 4: First invoice (optional)
  const [clientCompany, setClientCompany] = useState("");
  const [clientContact, setClientContact] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("INV-001");
  const [amountMajor, setAmountMajor] = useState("");
  const [dueDate, setDueDate] = useState("");

  useEffect(() => {
    fetch("/api/onboarding")
      .then(async (res) => {
        if (!res.ok) {
          router.replace("/login");
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (!data) return;
        setDueDate(new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
        setFullName(data.user.name || "");
        setBusinessEmail(data.user.email || "");
        setPersonalCountry(data.user.country || "United States");
        setPreferredLanguage(data.user.preferredLanguage || "en");
        setTimezone(data.user.timezone || "UTC");

        setBusinessName(data.organization.name || "");
        setBaseCurrency(data.organization.baseCurrency || "USD");
        setBillingEmail(
          data.organization.billingEmail || data.user.email || ""
        );
        setBusinessCountry(data.organization.country || "United States");
        setStep(Math.min(4, data.organization.onboardingStep || 1));
      })
      .finally(() => setLoading(false));
  }, [router]);

  async function submitStep1(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          step: 1,
          fullName,
          country: personalCountry,
          preferredLanguage,
          timezone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save step 1");
        return;
      }
      setStep(2);
    } finally {
      setSaving(false);
    }
  }

  async function submitStep2(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          step: 2,
          name: businessName,
          website: website || null,
          businessType,
          country: businessCountry,
          address: address || null,
          baseCurrency,
          billingEmail,
          logoUrl: logoUrl || null,
          phone: phone || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save step 2");
        return;
      }
      setStep(3);
    } finally {
      setSaving(false);
    }
  }

  async function submitStep3(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          step: 3,
          defaultPaymentTermsDays,
          preferredReminderLang,
          businessSignature: businessSignature || null,
          workingDays,
          sendingHoursStart,
          sendingHoursEnd,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save step 3");
        return;
      }
      setStep(4);
    } finally {
      setSaving(false);
    }
  }

  async function completeOnboarding(createFirstInvoice: boolean) {
    setError("");
    setSaving(true);
    try {
      if (createFirstInvoice) {
        const cliRes = await fetch("/api/clients", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            companyName: clientCompany,
            contactName: clientContact,
            email: clientEmail,
            preferredCurrency: baseCurrency,
            paymentTermsDays: defaultPaymentTermsDays,
          }),
        });
        const cliData = await cliRes.json();
        if (!cliRes.ok) {
          setError(cliData.error || "Could not create client");
          return;
        }
        const subtotalCents = Math.round(Number(amountMajor) * 100);
        const invRes = await fetch("/api/invoices", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientId: cliData.client.id,
            invoiceNumber,
            currency: baseCurrency,
            subtotalCents,
            taxCents: 0,
            issueDate: new Date().toISOString().slice(0, 10),
            dueDate,
            status: "SENT",
          }),
        });
        const invData = await invRes.json();
        if (!invRes.ok) {
          setError(invData.error || "Could not create invoice");
          return;
        }
      }

      await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step: 4 }),
      });
      router.push("/dashboard");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading onboarding wizard...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="max-w-2xl mx-auto rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4 mb-6">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              Workspace Setup • Step {step} of 4
            </div>
            <h1 className="text-xl font-bold text-slate-900 mt-1">
              {step === 1 && "Personal Information"}
              {step === 2 && "Business Information"}
              {step === 3 && "Invoice & Reminder Preferences"}
              {step === 4 && "Your First Invoice (Optional)"}
            </h1>
          </div>
          <div className="flex gap-1.5">
            {[1, 2, 3, 4].map((s) => (
              <div
                key={s}
                className={`h-2 w-8 rounded-full ${
                  s <= step ? "bg-indigo-600" : "bg-slate-200"
                }`}
              />
            ))}
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        {step === 1 && (
          <form onSubmit={submitStep1} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Business Email
                </label>
                <input
                  disabled
                  value={businessEmail}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
                />
              </div>
            </div>
            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Country *
                </label>
                <input
                  required
                  value={personalCountry}
                  onChange={(e) => setPersonalCountry(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Preferred Language
                </label>
                <select
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="en">English</option>
                  <option value="es">Spanish</option>
                  <option value="fr">French</option>
                  <option value="de">German</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Time Zone *
                </label>
                <input
                  required
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  placeholder="America/New_York"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                {saving ? "Saving..." : "Continue"}
              </button>
            </div>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={submitStep2} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Business Name *
                </label>
                <input
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Business Type
                </label>
                <select
                  value={businessType}
                  onChange={(e) => setBusinessType(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option>Digital Agency</option>
                  <option>Software / IT Services</option>
                  <option>Freelancer / Consultant</option>
                  <option>Creative / Design Studio</option>
                  <option>Other B2B Services</option>
                </select>
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Website
                </label>
                <input
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://studio.com"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Business Country *
                </label>
                <input
                  required
                  value={businessCountry}
                  onChange={(e) => setBusinessCountry(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Default Currency *
                </label>
                <select
                  value={baseCurrency}
                  onChange={(e) => setBaseCurrency(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {SUPPORTED_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Billing Email *
                </label>
                <input
                  type="email"
                  required
                  value={billingEmail}
                  onChange={(e) => setBillingEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Phone (Optional)
                </label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Business Address
                </label>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Business Logo URL (Optional)
                </label>
                <input
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                {saving ? "Saving..." : "Continue"}
              </button>
            </div>
          </form>
        )}

        {step === 3 && (
          <form onSubmit={submitStep3} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Default Payment Terms (Days)
                </label>
                <input
                  type="number"
                  min={0}
                  max={365}
                  value={defaultPaymentTermsDays}
                  onChange={(e) =>
                    setDefaultPaymentTermsDays(Number(e.target.value))
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Preferred Reminder Language
                </label>
                <select
                  value={preferredReminderLang}
                  onChange={(e) => setPreferredReminderLang(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="en">English</option>
                  <option value="es">Spanish</option>
                  <option value="fr">French</option>
                  <option value="de">German</option>
                </select>
              </div>
            </div>
            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Working Days
                </label>
                <input
                  value={workingDays}
                  onChange={(e) => setWorkingDays(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Sending Start Hour (0–23)
                </label>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={sendingHoursStart}
                  onChange={(e) => setSendingHoursStart(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Sending End Hour (1–24)
                </label>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={sendingHoursEnd}
                  onChange={(e) => setSendingHoursEnd(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Business Email Signature
              </label>
              <textarea
                rows={3}
                value={businessSignature}
                onChange={(e) => setBusinessSignature(e.target.value)}
                placeholder="Accounts Receivable Team&#10;Northstar Studio"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                {saving ? "Saving..." : "Continue"}
              </button>
            </div>
          </form>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Create your first receivable invoice now, or skip and import a CSV
              later from the Invoices page. No bank or accounting connection is
              required.
            </p>
            <div className="grid sm:grid-cols-3 gap-3">
              <input
                value={clientCompany}
                onChange={(e) => setClientCompany(e.target.value)}
                placeholder="Client company"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={clientContact}
                onChange={(e) => setClientContact(e.target.value)}
                placeholder="Contact name"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="email"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="Billing email"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid sm:grid-cols-3 gap-3">
              <input
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                placeholder="INV-001"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                step="0.01"
                value={amountMajor}
                onChange={(e) => setAmountMajor(e.target.value)}
                placeholder={`Amount (${baseCurrency})`}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex flex-wrap justify-between gap-3 pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => completeOnboarding(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Skip this step
              </button>
              <button
                type="button"
                disabled={
                  saving || !clientCompany || !clientEmail || !amountMajor
                }
                onClick={() => completeOnboarding(true)}
                className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {saving ? "Finishing..." : "Create Invoice & Go to Dashboard"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
