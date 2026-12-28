import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-[#f5f6f2] text-slate-900">
      <header className="border-b border-[#e5eae5] bg-white/90 backdrop-blur-xl sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <div className="h-9 w-9 rounded-xl bg-[#d4f1df] text-[#153c2c] font-bold text-sm flex items-center justify-center">
              IR
            </div>
            <span className="font-semibold text-slate-900 tracking-tight">
              Invoice Recovery Assistant
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-slate-600">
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
            <Link href="/help" className="hover:text-slate-900">
              Help
            </Link>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/login"
              className="text-sm font-medium text-slate-600 hover:text-slate-900 px-3 py-2"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#167653] px-4 py-2 text-sm font-medium text-white hover:bg-[#0e5c40] shadow-sm"
            >
              Start free
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-slate-200 bg-slate-50 py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid gap-8 sm:grid-cols-2 lg:grid-cols-4 text-sm">
          <div>
            <div className="font-semibold text-slate-900">
              Invoice Recovery Assistant
            </div>
            <p className="mt-2 text-xs text-slate-600">
              Never lose track of an outstanding invoice or payment follow-up.
            </p>
          </div>
          <div className="space-y-2 text-xs text-slate-600">
            <div className="font-semibold text-slate-900">Product</div>
            <div><Link href="/features" className="hover:underline">Features</Link></div>
            <div><Link href="/how-it-works" className="hover:underline">How it works</Link></div>
            <div><Link href="/pricing" className="hover:underline">Pricing</Link></div>
            <div><Link href="/integrations" className="hover:underline">Integrations</Link></div>
          </div>
          <div className="space-y-2 text-xs text-slate-600">
            <div className="font-semibold text-slate-900">Company &amp; Support</div>
            <div><Link href="/about" className="hover:underline">About</Link></div>
            <div><Link href="/contact" className="hover:underline">Contact</Link></div>
            <div><Link href="/help" className="hover:underline">Help centre</Link></div>
          </div>
          <div className="space-y-2 text-xs text-slate-600">
            <div className="font-semibold text-slate-900">Legal</div>
            <div><Link href="/privacy" className="hover:underline">Privacy policy</Link></div>
            <div><Link href="/terms" className="hover:underline">Terms of service</Link></div>
            <div><Link href="/cookies" className="hover:underline">Cookie policy</Link></div>
            <div><Link href="/dpa" className="hover:underline">DPA framework</Link></div>
            <div><Link href="/refunds" className="hover:underline">Refund &amp; cancellation</Link></div>
          </div>
        </div>
      </footer>
    </div>
  );
}
