import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  FileCheck2,
  Globe,
  Lock,
  MessageSquareText,
  ShieldCheck,
} from "lucide-react";
import { PLANS } from "@/lib/plans";
import { ProductPreview } from "@/components/ProductPreview";

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Add or import invoices",
    desc: "Create line-item invoices or import existing spreadsheets using the 6-step CSV wizard.",
  },
  {
    step: "02",
    title: "Track due dates and balances",
    desc: "Monitor open, partially paid, and overdue balances separately for every currency.",
  },
  {
    step: "03",
    title: "Send automated reminders",
    desc: "Approve your schedule once and let pre-due and overdue follow-ups run with duplicate protection.",
  },
  {
    step: "04",
    title: "Record payments and monitor",
    desc: "Log partial or full payments, track client promises, and export AR ageing reports.",
  },
];

const SECURITY_PILLARS = [
  {
    title: "Secure organisation-level isolation",
    desc: "Every customer, invoice, payment, and reminder is scoped to its organisation on the server and backed by PostgreSQL RLS policies.",
  },
  {
    title: "Protected invoice records",
    desc: "Issued invoices cannot be permanently deleted; voiding, archiving, and payment reversals preserve full financial history.",
  },
  {
    title: "Controlled team access",
    desc: "Five distinct roles (Owner, Administrator, Finance Manager, Team Member, Read-Only) enforce least-privilege access.",
  },
  {
    title: "Auditable reminder & file handling",
    desc: "Every dispatched email, webhook event, and attachment upload is validated, rate-limited, and recorded in the audit log.",
  },
];

export default function LandingPage() {
  const planList = Object.values(PLANS);

  return (
    <div className="min-h-screen bg-white text-slate-900 overflow-x-hidden">
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-indigo-600 text-white font-bold text-sm flex items-center justify-center shrink-0">
              IR
            </div>
            <span className="font-semibold text-slate-900 tracking-tight truncate">
              Invoice Recovery Assistant
            </span>
          </Link>
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <Link
              href="/login"
              className="text-sm font-medium text-slate-600 hover:text-slate-900 px-2.5 py-2"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
            >
              Start free workspace
              <ArrowRight className="h-4 w-4 hidden sm:inline" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 border border-indigo-100 px-3 py-1 text-xs font-medium text-indigo-700 mb-6">
              Accounts Receivable & Payment Follow-Up Platform
            </div>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-tight">
              Recover overdue invoices without chasing clients manually.
            </h1>
            <p className="mt-5 text-lg text-slate-600 leading-relaxed">
              Built for freelancers, digital agencies, consultants, and B2B
              teams. Monitor multi-currency receivables, automate pre-due and
              overdue follow-ups, and capture client payment commitments in one
              auditable workspace.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
              >
                Create your workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Sign in to existing account
              </Link>
            </div>
          </div>
        </section>

        {/* Product Preview */}
        <ProductPreview />

        {/* How It Works */}
        <section className="border-t border-slate-200 bg-white py-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <h2 className="text-2xl font-bold text-slate-900">
              How Invoice Recovery Assistant works
            </h2>
            <p className="mt-2 text-sm text-slate-600 max-w-2xl">
              Four straightforward steps from open invoice to collected payment.
            </p>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {WORKFLOW_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-5"
                >
                  <div className="text-sm font-bold font-mono text-indigo-600">
                    {item.step}
                  </div>
                  <h3 className="mt-2 font-semibold text-slate-900 text-sm">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Core Capabilities */}
        <section className="border-t border-slate-200 bg-white py-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <h2 className="text-2xl font-bold text-slate-900">
              Built for real accounts receivable workflows
            </h2>
            <p className="mt-2 text-sm text-slate-600 max-w-2xl">
              Every capability below is implemented end-to-end with server-side
              validation, database persistence, and audit logging.
            </p>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <Globe className="h-6 w-6 text-indigo-600 mb-3" />
                <h3 className="font-semibold text-slate-900">
                  Multi-Currency Accounts Receivable
                </h3>
                <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                  <li>• Supports USD, EUR, GBP, INR, CAD, AUD, SGD, AED, JPY</li>
                  <li>• Tracks invoices separately by currency</li>
                  <li>• Currency-based ageing reports</li>
                  <li>• Never mixes currencies into misleading totals</li>
                </ul>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <BellRing className="h-6 w-6 text-indigo-600 mb-3" />
                <h3 className="font-semibold text-slate-900">
                  Automated Follow-Ups
                </h3>
                <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                  <li>• Configurable pre-due &amp; overdue reminders</li>
                  <li>• Custom reminder sequences &amp; tones</li>
                  <li>• Idempotent duplicate-send protection</li>
                  <li>• Auto-pauses on payments &amp; disputes</li>
                </ul>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <MessageSquareText className="h-6 w-6 text-indigo-600 mb-3" />
                <h3 className="font-semibold text-slate-900">
                  Client Response Portal
                </h3>
                <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                  <li>• Secure invoice-specific client portal links</li>
                  <li>• Promise to Pay date commitments</li>
                  <li>• Payment extension requests</li>
                  <li>• Dispute submission &amp; response history</li>
                </ul>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <ShieldCheck className="h-6 w-6 text-indigo-600 mb-3" />
                <h3 className="font-semibold text-slate-900">
                  Multi-Tenant Security
                </h3>
                <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                  <li>• Organisation-isolated data &amp; RLS design</li>
                  <li>• 5-tier role-based permissions</li>
                  <li>• Secure invoice PDF &amp; CSV exports</li>
                  <li>• Audit logs &amp; reminder execution history</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section className="py-16 border-t border-slate-200 bg-slate-50">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <h2 className="text-2xl font-bold text-slate-900">
              Transparent monthly plans
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Start on Free and upgrade as your receivables volume grows. Plan
              quotas are enforced across both the workspace and API.
            </p>
            <div className="mt-8 grid gap-6 lg:grid-cols-4">
              {planList.map((plan) => {
                const isHighlighted = plan.tier === "GROWTH";
                return (
                  <div
                    key={plan.tier}
                    className={`rounded-xl bg-white p-6 flex flex-col justify-between ${
                      isHighlighted
                        ? "border-2 border-indigo-600 shadow-sm"
                        : "border border-slate-200"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <h3 className="text-lg font-semibold text-slate-900">
                          {plan.name}
                        </h3>
                        <span className="text-2xl font-bold text-slate-900">
                          ${plan.monthlyPriceUsd}
                          <span className="text-xs font-normal text-slate-500">
                            /mo
                          </span>
                        </span>
                      </div>
                      {isHighlighted && (
                        <span className="mt-2 inline-block rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700">
                          Recommended for agencies
                        </span>
                      )}
                      <p className="mt-2 text-sm text-slate-600">
                        {plan.tagline}
                      </p>
                      <ul className="mt-5 space-y-2.5">
                        {plan.features.map((feat) => (
                          <li
                            key={feat}
                            className="flex items-start gap-2 text-sm text-slate-700"
                          >
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                            {feat}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <Link
                      href={
                        plan.tier === "FREE"
                          ? "/register"
                          : `/register?plan=${plan.tier}`
                      }
                      className={`mt-6 block w-full rounded-lg py-2.5 text-center text-sm font-medium transition-colors ${
                        isHighlighted
                          ? "bg-indigo-600 text-white hover:bg-indigo-700"
                          : "border border-slate-300 bg-slate-900 text-white hover:bg-slate-800"
                      }`}
                    >
                      {plan.tier === "FREE"
                        ? "Start free workspace"
                        : `Get started with ${plan.name}`}
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Trust, Security & Reliability */}
        <section className="border-t border-slate-200 bg-white py-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600">
              <Lock className="h-3.5 w-3.5" />
              Security &amp; Reliability
            </div>
            <h2 className="mt-2 text-2xl font-bold text-slate-900">
              Engineered to protect your receivables data
            </h2>
            <div className="mt-8 grid gap-6 sm:grid-cols-2">
              {SECURITY_PILLARS.map((pillar) => (
                <div
                  key={pillar.title}
                  className="rounded-xl border border-slate-200 bg-white p-6 flex gap-4"
                >
                  <FileCheck2 className="h-5 w-5 text-indigo-600 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-semibold text-slate-900 text-sm">
                      {pillar.title}
                    </h3>
                    <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                      {pillar.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-slate-50 py-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-600">
          <div className="font-semibold text-slate-900">
            Invoice Recovery Assistant
          </div>
          <div className="flex flex-wrap gap-4">
            <Link href="/features" className="hover:underline">Features</Link>
            <Link href="/how-it-works" className="hover:underline">How it works</Link>
            <Link href="/pricing" className="hover:underline">Pricing</Link>
            <Link href="/contact" className="hover:underline">Contact</Link>
            <Link href="/help" className="hover:underline">Help</Link>
            <Link href="/privacy" className="hover:underline">Privacy</Link>
            <Link href="/terms" className="hover:underline">Terms</Link>
            <Link href="/dpa" className="hover:underline">DPA</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
