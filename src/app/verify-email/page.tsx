"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const pending = searchParams.get("pending") === "1";
  const [status, setStatus] = useState<"loading" | "ok" | "error">(
    token
      ? "loading"
      : pending && searchParams.get("delivery") !== "failed"
        ? "ok"
        : "error"
  );
  const [message, setMessage] = useState(
    token
      ? "Verifying your email..."
      : pending
        ? searchParams.get("delivery") === "failed"
          ? "We could not send the verification email. Configure a mail provider, then resend it from your profile."
          : "Check your inbox for the verification link."
        : "Missing verification token."
  );

  useEffect(() => {
    if (!token) return;
    fetch(`/api/auth/verify-email?token=${encodeURIComponent(token)}`)
      .then(async (res) => {
        const data = await res.json();
        if (res.ok) {
          setStatus("ok");
          setMessage(`Email ${data.email} verified successfully.`);
        } else {
          setStatus("error");
          setMessage(data.error || "Verification failed.");
        }
      })
      .catch(() => {
        setStatus("error");
        setMessage("Network error.");
      });
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">Email Verification</h1>
        <p
          className={`mt-3 text-sm ${
            status === "ok"
              ? "text-emerald-700"
              : status === "error"
              ? "text-rose-700"
              : "text-slate-600"
          }`}
        >
          {message}
        </p>
        <Link
          href="/dashboard"
          className="mt-6 inline-block rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Continue to Dashboard
        </Link>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <VerifyEmailContent />
    </Suspense>
  );
}
