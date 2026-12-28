"use client";

import React, { useState } from "react";
import { AppShell, SessionInfo } from "@/components/AppShell";

export default function ProfilePage() {
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [name, setName] = useState("");
  const [country, setCountry] = useState("");
  const [timezone, setTimezone] = useState("UTC");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // MFA
  const [mfaSecret, setMfaSecret] = useState("");
  const [mfaUri, setMfaUri] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [mfaEnabled, setMfaEnabled] = useState(false);

  // Verification
  const [verifyDevUrl, setVerifyDevUrl] = useState("");

  function handleSessionLoaded(s: SessionInfo & { user: SessionInfo["user"] & { emailVerified?: string | null; mfaEnabled?: boolean; country?: string | null; timezone?: string } }) {
    setSession(s);
    setName(s.user.name);
    setCountry(s.user.country || "");
    setTimezone(s.user.timezone || "UTC");
    setMfaEnabled(Boolean(s.user.mfaEnabled));
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setError("");
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, country: country || null, timezone }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Update failed");
      return;
    }
    setMessage("Profile updated.");
  }

  async function handleSetupMfa() {
    setError("");
    const res = await fetch("/api/auth/mfa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "SETUP" }),
    });
    const data = await res.json();
    if (res.ok) {
      setMfaSecret(data.secret);
      setMfaUri(data.otpAuthUri);
    }
  }

  async function handleToggleMfa(action: "ENABLE" | "DISABLE") {
    setError("");
    const res = await fetch("/api/auth/mfa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, code: mfaCode }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "MFA action failed");
      return;
    }
    setMfaEnabled(data.mfaEnabled);
    setMfaSecret("");
    setMfaUri("");
    setMfaCode("");
    setMessage(data.mfaEnabled ? "MFA enabled." : "MFA disabled.");
  }

  async function handleResendVerification() {
    try {
      const res = await fetch("/api/auth/resend-verification", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not resend verification email.");
        return;
      }
      if (data.devVerifyUrl) setVerifyDevUrl(data.devVerifyUrl);
      if (data.deliveryStatus === "SENT") {
        setMessage("Verification email sent. Check your inbox.");
      } else {
        setError(data.deliveryError || "No email provider is configured.");
      }
    } catch {
      setError("Network error while sending verification email.");
    }
  }

  return (
    <AppShell onSessionLoaded={handleSessionLoaded}>
      <div className="space-y-6 max-w-2xl">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">User Profile &amp; Security</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Manage personal details, email verification, and Two-Factor
            Authentication (TOTP MFA).
          </p>
        </div>

        {message && (
          <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800">
            {message}
          </div>
        )}
        {error && (
          <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        <form
          onSubmit={handleSaveProfile}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <h2 className="font-semibold text-slate-900">Personal Details</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Full Name
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Email
              </label>
              <input
                disabled
                value={session?.user.email || ""}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Country
              </label>
              <input
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Time Zone
              </label>
              <input
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={handleResendVerification}
              className="text-xs font-medium text-indigo-600 hover:underline"
            >
              Generate email verification link
            </button>
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              Save Profile
            </button>
          </div>
          {verifyDevUrl && (
            <div className="text-xs bg-indigo-50 border border-indigo-200 rounded p-2.5 break-all">
              Verification link:{" "}
              <a href={verifyDevUrl} className="underline text-indigo-700">
                {verifyDevUrl}
              </a>
            </div>
          )}
        </form>

        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-slate-900">
                Two-Factor Authentication (TOTP MFA)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Protect your account with an authenticator app.
              </p>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                mfaEnabled
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {mfaEnabled ? "Enabled" : "Disabled"}
            </span>
          </div>

          {!mfaEnabled && !mfaSecret && (
            <button
              onClick={handleSetupMfa}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Set up MFA
            </button>
          )}

          {mfaSecret && (
            <div className="space-y-3 rounded-lg bg-slate-50 border border-slate-200 p-4 text-xs">
              <div>
                Secret key (add to Google Authenticator / Authy):{" "}
                <code className="font-mono font-bold text-slate-900">
                  {mfaSecret}
                </code>
              </div>
              <div className="text-slate-500 break-all">URI: {mfaUri}</div>
              <div className="flex items-center gap-2">
                <input
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value)}
                  maxLength={6}
                  placeholder="6-digit code"
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono w-36 bg-white"
                />
                <button
                  onClick={() => handleToggleMfa("ENABLE")}
                  className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-medium text-white"
                >
                  Verify &amp; Enable
                </button>
              </div>
            </div>
          )}

          {mfaEnabled && (
            <div className="flex items-center gap-2">
              <input
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                maxLength={6}
                placeholder="Enter 6-digit code to disable"
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono w-52"
              />
              <button
                onClick={() => handleToggleMfa("DISABLE")}
                className="rounded-lg border border-rose-300 text-rose-700 px-3.5 py-1.5 text-xs font-medium hover:bg-rose-50"
              >
                Disable MFA
              </button>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
