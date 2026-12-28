import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  FileText,
  Globe,
  Lock,
  Mail,
  MessageSquareText,
  Repeat,
  ShieldCheck,
} from "lucide-react";
import { PLANS } from "@/lib/plans";
import { ProductPreview } from "@/components/ProductPreview";
import { PricingGrid } from "@/components/PricingGrid";

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Add, import, or repeat invoices",
    desc: "Create line-item invoices, import spreadsheets with the 6-step CSV wizard, or spin up the next billing cycle in one click.",
  },
  {
    step: "02",
    title: "Track due dates and balances",
    desc: "Monitor open, partially paid, disputed, and overdue balances separately for every currency without misleading conversions.",
  },
  {
    step: "03",
    title: "Send reminders with PDF attached",
    desc: "Approve your schedule once. Pre-due and overdue follow-ups send via Resend, Postmark, or SMTP with the branded PDF invoice attached.",
  },
  {
    step: "04",
    title: "Get paid & review weekly digest",
    desc: "Clients pay via the portal Pay Now button or Bank/UPI instructions, while your team gets a Monday morning cashflow digest.",
  },
];

const NEW_HIGHLIGHTS = [
  {
    icon: FileText,
    badge: "Included",
    title: "Branded PDF attached to every reminder",
    desc: "Automated and manual reminder emails automatically attach a clean A4 PDF copy of the invoice with line items, taxes, balance due, and payment details.",
  },
  {
    icon: CreditCard,
    badge: "Client Portal",
    title: "Pay Now button & Bank/UPI copy",
    desc: "Share a secure invoice link where clients can pay online, copy your Bank/UPI instructions, submit a Promise to Pay date, or raise a dispute.",
  },
  {
    icon: Mail,
    badge: "Every Monday",
    title: "Weekly cashflow digest email",
    desc: "Owners and Admins receive an automatic Monday snapshot of overdue balances, payments collected in the last 7 days, upcoming promises, and active disputes.",
  },
  {
    icon: Repeat,
    badge: "1-Click",
    title: "Recurring next-cycle invoices",
    desc: "Clone any invoice for Weekly, Bi-weekly, Monthly, Quarterly, or Yearly billing—dates shift forward automatically while preserving items and payment details.",
  },
];

const SECURITY_PILLARS = [
  {
    title: "Organisation-level isolation & RLS",
    desc: "Every customer, invoice, payment, and reminder is strictly scoped to its organisation on the server, backed by PostgreSQL Row Level Security.",
  },
  {
    title: "Protected financial & customer records",
    desc: "Issued invoices cannot be deleted, customers with invoices must be archived, and payment reversals keep a full audit trail.",
  },
  {
    title: "Duplicate & concurrency protection",
    desc: "Atomic transactions prevent double-counted payments and idempotency keys stop duplicate reminder sends.",
  },
  {
    title: "5-tier RBAC & optional TOTP MFA",
    desc: "Owner, Administrator, Finance Manager, Team Member, and Read-Only roles enforce least-privilege access alongside session revocation and MFA.",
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

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <Link href="/features" className="hover:text-slate-900">
              Features
            </Link>
            <Link href="/how-it-works" className="hover:text-slate-900">
              How it works
            </Link>
            <Link href="/pricing" className="hover:text-slate-900">
              Pricing
            </Link>
            <Link href="/integrations" className="hover:text-slate-900">
              Integrations
            </Link>
          </nav>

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
              Start free
              <ArrowRight className="h-4 w-4 hidden sm:inline" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-[#e5eae5] bg-[#f5f6f2]">
          <div
            aria-hidden="true"
            className="absolute -right-36 -top-40 h-[34rem] w-[34rem] rounded-full bg-[#dcefe2] blur-3xl opacity-70"
          />
          <div className="relative max-w-7xl mx-auto px-4 sm:px-7 py-16 sm:py-24 lg:py-24 grid items-center gap-12 lg:grid-cols-[1.02fr_.98fr]">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#cfe5d6] bg-white/85 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[.12em] text-[#176b49] mb-6 shadow-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-[#36a66c]" />
                14-day free trial · No credit card required
              </div>
              <h1 className="text-[2.6rem] sm:text-5xl lg:text-[4rem] font-semibold tracking-[-.05em] text-[#15221d] leading-[1.05]">
                Get paid on time.{" "}
                <span className="text-[#21815a]">Keep the relationship.</span>
              </h1>
              <p className="mt-6 max-w-xl text-base sm:text-lg text-[#5b6b62] leading-8">
                Track multi-currency invoices, attach branded PDFs to automated
                reminders, collect faster with a Pay Now client portal, and
                start every week with a cashflow digest in your inbox.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#167653] px-5 py-3.5 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(22,118,83,.18)] hover:bg-[#0e5c40] transition-colors"
                >
                  Start 14-day free trial
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/how-it-works"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#dce3dd] bg-white/85 px-5 py-3.5 text-sm font-semibold text-[#25352d] hover:bg-white transition-colors"
                >
                  See how it works
                </Link>
              </div>
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#64756c]">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#21815a]" /> Permanent
                  Free plan available
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-[#21815a]" /> Multi-tenant
                  RLS security
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="h-4 w-4 text-[#21815a]" /> Multi-currency by
                  design
                </span>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[610px] lg:ml-auto">
              <div className="absolute -inset-4 rounded-[2rem] bg-white/55 blur-xl" />
              <div className="relative overflow-hidden rounded-[1.6rem] border border-[#dce4dd] bg-white shadow-[0_28px_80px_rgba(25,52,37,.13)]">
                <div className="flex items-center justify-between border-b border-[#edf0ed] px-5 py-4 sm:px-6">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#eaf5ef] text-[#167653]">
                      <FileCheck2 className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[#15221d]">
                        Receivables overview
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#7b8881]">
                        Sample workspace · This month
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full border border-[#dce9df] bg-[#f4faf6] px-2.5 py-1 text-[10px] font-semibold text-[#26744e]">
                    SAMPLE
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 p-4 sm:gap-4 sm:p-6">
                  <div className="rounded-2xl bg-[#f7f9f6] p-4 sm:p-5">
                    <p className="text-[11px] font-medium text-[#758179]">
                      Open balance
                    </p>
                    <p className="mt-2 text-2xl sm:text-[1.8rem] font-semibold tracking-[-.045em] text-[#17251f]">
                      $42,850
                    </p>
                    <p className="mt-2 text-[11px] text-[#748078]">
                      Across 14 open invoices
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[#f7f9f6] p-4 sm:p-5">
                    <p className="text-[11px] font-medium text-[#758179]">
                      Collected this month
                    </p>
                    <p className="mt-2 text-2xl sm:text-[1.8rem] font-semibold tracking-[-.045em] text-[#167653]">
                      $18,900
                    </p>
                    <p className="mt-2 text-[11px] text-[#748078]">
                      Weekly digest sent Mondays
                    </p>
                  </div>
                  <div className="col-span-2 rounded-2xl border border-[#edf0ed] p-4 sm:p-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-semibold text-[#26362d]">
                          Cash flow trend
                        </p>
                        <p className="mt-1 text-[10px] text-[#86918b]">
                          Invoiced and collected · USD
                        </p>
                      </div>
                      <span className="rounded-lg bg-[#f5f7f4] px-2 py-1 text-[10px] text-[#68766e]">
                        6 months
                      </span>
                    </div>
                    <div className="mt-5 flex h-28 items-end gap-3 border-b border-[#e9eee9] px-1 sm:gap-5">
                      {[44, 61, 54, 78, 68, 91].map((height, index) => (
                        <div
                          key={index}
                          className="flex flex-1 items-end justify-center gap-1.5 h-full"
                        >
                          <span
                            style={{ height: `${height}%` }}
                            className="w-2.5 rounded-t-md bg-[#d7e8dc] sm:w-3"
                          />
                          <span
                            style={{ height: `${Math.max(18, height - 23)}%` }}
                            className="w-2.5 rounded-t-md bg-[#25845b] sm:w-3"
                          />
                        </div>
                      ))}
                    </div>
                    <div className="mt-2 flex justify-between text-[9px] font-medium text-[#94a098]">
                      <span>JUL</span>
                      <span>AUG</span>
                      <span>SEP</span>
                      <span>OCT</span>
                      <span>NOV</span>
                      <span>DEC</span>
                    </div>
                  </div>
                  <div className="col-span-2 flex items-center justify-between gap-3 rounded-2xl bg-[#f4f8f4] p-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-xs font-semibold text-[#26744e]">
                        NL
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#26362d]">
                          Northstar Labs
                        </p>
                        <p className="mt-1 truncate text-[10px] text-[#7d8981]">
                          INV-2026-104 · PDF attached · Pay Now active
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-semibold text-[#26362d]">
                        $6,500.00
                      </p>
                      <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-[#26744e]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#38a36c]" />
                        On track
                      </p>
                    </div>
                  </div>
                </div>
                <div className="border-t border-[#edf0ed] px-5 py-3 text-center text-[10px] text-[#88938c]">
                  Illustrative sample data · Keep every balance in its own
                  currency
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* New High-Impact Highlights */}
        <section className="border-b border-[#e5eae5] bg-white py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-7">
            <div className="max-w-2xl">
              <div className="text-xs font-semibold uppercase tracking-[.12em] text-[#167653]">
                Built for faster collections
              </div>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900">
                Everything your customers need to pay without back-and-forth
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Remove friction at every step—from sending the reminder to
                confirming payment and starting next month&apos;s billing cycle.
              </p>
            </div>
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {NEW_HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-2xl border border-[#e5eae5] bg-[#f9faf8] p-6 flex flex-col"
                  >
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e3f3e9] text-[#167653]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="rounded-full border border-[#cfe5d6] bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#176b49]">
                        {item.badge}
                      </span>
                    </div>
                    <h3 className="font-semibold text-slate-900 text-sm">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Product Preview */}
        <ProductPreview />

        {/* How It Works */}
        <section className="border-t border-[#e5eae5] bg-white py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-7">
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
                  className="rounded-2xl border border-[#e5eae5] bg-[#f5f6f2]/70 p-5"
                >
                  <div className="text-sm font-bold font-mono text-[#167653]">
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
        <section className="border-t border-[#e5eae5] bg-[#f5f6f2]/60 py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-7">
            <h2 className="text-2xl font-bold text-slate-900">
              Complete accounts receivable toolkit
            </h2>
            <p className="mt-2 text-sm text-slate-600 max-w-2xl">
              Every capability below is wired end-to-end with server-side
              validation, database persistence, and audit logging.
            </p>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-[#e5eae5] bg-white p-6">
                <Globe className="h-6 w-6 text-[#167653] mb-3" />
                <h3 className="font-semibold text-slate-900">
                  Multi-Currency AR
                </h3>
                <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                  <li>• USD, EUR, GBP, INR, CAD, AUD, SGD, AED, JPY</li>
                  <li>• Tracks balances separately by currency</li>
                  <li>• Currency-based ageing &amp; PDF/CSV reports</li>
                  <li>• Never mixes currencies into misleading totals</li>
                </ul>
              </div>
              <div className="rounded-2xl border border-[#e5eae5] bg-white p-6">
                <BellRing className="h-6 w-6 text-[#167653] mb-3" />
                <h3 className="font-semibold text-slate-900">
                  Automated Follow-Ups
                </h3>
                <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                  <li>• Pre-due &amp; overdue reminder sequences</li>
                  <li>• Branded PDF attached on every send</li>
                  <li>• Idempotent duplicate-send protection</li>
                  <li>• Auto-pauses on full payment &amp; disputes</li>
                </ul>
              </div>
              <div className="rounded-2xl border border-[#e5eae5] bg-white p-6">
                <MessageSquareText className="h-6 w-6 text-[#167653] mb-3" />
                <h3 className="font-semibold text-slate-900">
                  Client Response Portal
                </h3>
                <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                  <li>• Pay Now link + Bank / UPI copy box</li>
                  <li>• Promise to Pay date commitments</li>
                  <li>• Payment extension requests</li>
                  <li>• Dispute flagging &amp; response history</li>
                </ul>
              </div>
              <div className="rounded-2xl border border-[#e5eae5] bg-white p-6">
                <CalendarClock className="h-6 w-6 text-[#167653] mb-3" />
                <h3 className="font-semibold text-slate-900">
                  Delivery Channels
                </h3>
                <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                  <li>
                    • Email via Resend, Postmark, or SMTP{" "}
                    <span className="font-semibold text-[#167653]">
                      (Active)
                    </span>
                  </li>
                  <li>• Delivery &amp; bounce webhook tracking</li>
                  <li>• Weekly Monday cashflow digest email</li>
                  <li>
                    • WhatsApp Cloud API{" "}
                    <span className="font-semibold text-amber-700">
                      (Coming Soon)
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section className="py-16 border-t border-[#e5eae5] bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-7">
            <div className="max-w-2xl">
              <div className="text-xs font-semibold uppercase tracking-[.12em] text-[#167653]">
                Simple Pricing
              </div>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900">
                Start free, try any paid plan for 14 days
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                No payment method is collected for the 14-day trial and you are
                never charged automatically. If you don&apos;t choose paid
                checkout, your workspace moves cleanly back to the permanent
                Free plan.
              </p>
            </div>
            <PricingGrid plans={planList} />
          </div>
        </section>

        {/* Security & Reliability */}
        <section className="border-t border-[#e5eae5] bg-[#f5f6f2] py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-7">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.12em] text-[#167653]">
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
                  className="rounded-2xl border border-[#e5eae5] bg-white p-6 flex gap-4"
                >
                  <FileCheck2 className="h-5 w-5 text-[#167653] shrink-0 mt-0.5" />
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

        {/* Bottom CTA */}
        <section className="border-t border-[#e5eae5] bg-[#17251f] text-white py-16">
          <div className="max-w-4xl mx-auto px-4 sm:px-7 text-center">
            <h2 className="text-2xl sm:text-4xl font-semibold tracking-[-.03em]">
              Ready to stop chasing overdue invoices manually?
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-xl mx-auto">
              Create your workspace in under a minute. Try Starter, Growth, or
              Team free for 14 days—no card required.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-[#b9e6c9] px-5 py-3 text-sm font-semibold text-[#123a2a] hover:bg-[#d4f1df] transition-colors"
              >
                Start 14-day free trial
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-5 py-3 text-sm font-medium text-white hover:bg-white/10 transition-colors"
              >
                Talk to us
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-slate-50 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-600">
          <div className="font-semibold text-slate-900">
            Invoice Recovery Assistant
          </div>
          <div className="flex flex-wrap gap-4">
            <Link href="/features" className="hover:underline">
              Features
            </Link>
            <Link href="/how-it-works" className="hover:underline">
              How it works
            </Link>
            <Link href="/pricing" className="hover:underline">
              Pricing
            </Link>
            <Link href="/integrations" className="hover:underline">
              Integrations
            </Link>
            <Link href="/contact" className="hover:underline">
              Contact
            </Link>
            <Link href="/help" className="hover:underline">
              Help
            </Link>
            <Link href="/privacy" className="hover:underline">
              Privacy
            </Link>
            <Link href="/terms" className="hover:underline">
              Terms
            </Link>
            <Link href="/cookies" className="hover:underline">
              Cookies
            </Link>
            <Link href="/dpa" className="hover:underline">
              DPA
            </Link>
            <Link href="/refunds" className="hover:underline">
              Refunds
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
