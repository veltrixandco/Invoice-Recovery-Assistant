import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  FileCheck2,
  Globe,
  Lock,
  MessageSquareText,
  ShieldCheck,
} from "lucide-react";
import { PLANS } from "@/lib/plans";
import { ProductPreview } from "@/components/ProductPreview";
import { PricingGrid } from "@/components/PricingGrid";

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
      <header className="border-b border-[#e5eae5] bg-white/90 backdrop-blur-xl sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-7 h-[72px] flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-[#d4f1df] text-[#153c2c] font-bold text-sm flex items-center justify-center shrink-0">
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#167653] px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-medium text-white hover:bg-[#0e5c40] transition-colors shadow-sm"
            >
              Start free workspace
              <ArrowRight className="h-4 w-4 hidden sm:inline" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-[#e5eae5] bg-[#f5f6f2]">
          <div aria-hidden="true" className="absolute -right-36 -top-40 h-[34rem] w-[34rem] rounded-full bg-[#dcefe2] blur-3xl opacity-70" />
          <div className="relative max-w-7xl mx-auto px-4 sm:px-7 py-16 sm:py-24 lg:py-28 grid items-center gap-12 lg:grid-cols-[1.02fr_.98fr]">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#cfe5d6] bg-white/80 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[.13em] text-[#176b49] mb-6 shadow-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-[#36a66c]" />
                Receivables, in a calmer rhythm
              </div>
              <h1 className="text-[2.8rem] sm:text-6xl lg:text-[4.15rem] font-semibold tracking-[-.055em] text-[#15221d] leading-[1.04]">
                Get paid on time. <span className="text-[#21815a]">Keep the relationship.</span>
              </h1>
              <p className="mt-6 max-w-xl text-base sm:text-lg text-[#66756d] leading-8">
                Bring invoices, payment activity, and thoughtful follow-ups into one clear workspace—so your team knows what needs attention and customers know what comes next.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href="/register" className="inline-flex items-center gap-2 rounded-xl bg-[#167653] px-5 py-3.5 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(22,118,83,.18)] hover:bg-[#0e5c40] transition-colors">
                  Create your workspace <ArrowRight className="h-4 w-4" />
                </Link>
                <Link href="/how-it-works" className="inline-flex items-center gap-2 rounded-xl border border-[#dce3dd] bg-white/80 px-5 py-3.5 text-sm font-semibold text-[#25352d] hover:bg-white transition-colors">
                  See how it works
                </Link>
              </div>
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#718078]">
                <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-[#21815a]" /> Organisation-level access controls</span>
                <span className="inline-flex items-center gap-1.5"><Globe className="h-4 w-4 text-[#21815a]" /> Multi-currency by design</span>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[610px] lg:ml-auto">
              <div className="absolute -inset-4 rounded-[2rem] bg-white/55 blur-xl" />
              <div className="relative overflow-hidden rounded-[1.6rem] border border-[#dce4dd] bg-white shadow-[0_28px_80px_rgba(25,52,37,.13)]">
                <div className="flex items-center justify-between border-b border-[#edf0ed] px-5 py-4 sm:px-6">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#eaf5ef] text-[#167653]"><FileCheck2 className="h-4 w-4" /></div>
                    <div><p className="text-sm font-semibold text-[#15221d]">Receivables overview</p><p className="mt-0.5 text-[11px] text-[#7b8881]">Sample workspace · This month</p></div>
                  </div>
                  <span className="rounded-full border border-[#dce9df] bg-[#f4faf6] px-2.5 py-1 text-[10px] font-semibold text-[#26744e]">SAMPLE</span>
                </div>
                <div className="grid grid-cols-2 gap-3 p-4 sm:gap-4 sm:p-6">
                  <div className="rounded-2xl bg-[#f7f9f6] p-4 sm:p-5"><p className="text-[11px] font-medium text-[#758179]">Open balance</p><p className="mt-2 text-2xl sm:text-[1.8rem] font-semibold tracking-[-.045em] text-[#17251f]">$42,850</p><p className="mt-2 text-[11px] text-[#748078]">Across 14 open invoices</p></div>
                  <div className="rounded-2xl bg-[#f7f9f6] p-4 sm:p-5"><p className="text-[11px] font-medium text-[#758179]">Collected this month</p><p className="mt-2 text-2xl sm:text-[1.8rem] font-semibold tracking-[-.045em] text-[#167653]">$18,900</p><p className="mt-2 text-[11px] text-[#748078]">Payment activity at a glance</p></div>
                  <div className="col-span-2 rounded-2xl border border-[#edf0ed] p-4 sm:p-5">
                    <div className="flex items-center justify-between"><div><p className="text-xs font-semibold text-[#26362d]">Cash flow trend</p><p className="mt-1 text-[10px] text-[#86918b]">Invoiced and collected · USD</p></div><span className="rounded-lg bg-[#f5f7f4] px-2 py-1 text-[10px] text-[#68766e]">6 months</span></div>
                    <div className="mt-5 flex h-28 items-end gap-3 border-b border-[#e9eee9] px-1 sm:gap-5">
                      {[44, 61, 54, 78, 68, 91].map((height, index) => <div key={index} className="flex flex-1 items-end justify-center gap-1.5 h-full"><span style={{height:`${height}%`}} className="w-2.5 rounded-t-md bg-[#d7e8dc] sm:w-3"/><span style={{height:`${Math.max(18,height-23)}%`}} className="w-2.5 rounded-t-md bg-[#25845b] sm:w-3"/></div>)}
                    </div>
                    <div className="mt-2 flex justify-between text-[9px] font-medium text-[#94a098]"><span>JUL</span><span>AUG</span><span>SEP</span><span>OCT</span><span>NOV</span><span>DEC</span></div>
                  </div>
                  <div className="col-span-2 flex items-center justify-between gap-3 rounded-2xl bg-[#f4f8f4] p-4">
                    <div className="flex min-w-0 items-center gap-3"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-xs font-semibold text-[#26744e]">NL</div><div className="min-w-0"><p className="truncate text-xs font-semibold text-[#26362d]">Northstar Labs</p><p className="mt-1 truncate text-[10px] text-[#7d8981]">INV-2026-104 · Due in 2 days</p></div></div>
                    <div className="text-right"><p className="text-xs font-semibold text-[#26362d]">$6,500.00</p><p className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-[#26744e]"><span className="h-1.5 w-1.5 rounded-full bg-[#38a36c]"/>On track</p></div>
                  </div>
                </div>
                <div className="border-t border-[#edf0ed] px-5 py-3 text-center text-[10px] text-[#88938c]">Illustrative sample data · Keep every balance in its own currency</div>
              </div>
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
            <PricingGrid plans={planList} />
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
            <Link href="/cookies" className="hover:underline">Cookies</Link>
            <Link href="/dpa" className="hover:underline">DPA</Link>
            <Link href="/refunds" className="hover:underline">Refunds</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
