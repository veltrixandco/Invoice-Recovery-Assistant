"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  Users,
  DollarSign,
  BellRing,
  CalendarDays,
  MessageSquareText,
  BarChart3,
  Bell,
  UserCircle,
  Settings,
  ShieldAlert,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  HelpCircle,
} from "lucide-react";

export interface SessionInfo {
  user: {
    id: string;
    name: string;
    email: string;
    isPlatformAdmin?: boolean;
    emailVerified?: string | null;
    mfaEnabled?: boolean;
    country?: string | null;
    timezone?: string;
  };
  organization: {
    id: string;
    name: string;
    baseCurrency: string;
    planTier: string;
    timezone: string;
    senderName: string | null;
    senderEmail: string | null;
    replyToEmail: string | null;
    businessSignature: string | null;
  };
  role: string;
  memberships?: Array<{
    organizationId: string;
    role: string;
    organization: { id: string; name: string };
  }>;
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/invoices", label: "Invoices", icon: FileText },
  { href: "/clients", label: "Customers", icon: Users },
  { href: "/payments", label: "Payments", icon: DollarSign },
  { href: "/automation", label: "Reminders", icon: BellRing },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/responses", label: "Responses", icon: MessageSquareText },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({
  children,
  onSessionLoaded,
}: {
  children: React.ReactNode;
  onSessionLoaded?: (session: SessionInfo) => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [globalQuery, setGlobalQuery] = useState("");
  const onSessionLoadedRef = useRef(onSessionLoaded);

  useEffect(() => {
    onSessionLoadedRef.current = onSessionLoaded;
  });

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me")
      .then(async (res) => {
        if (!res.ok) {
          router.replace("/login");
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (!active || !data) return;
        setSession(data);
        onSessionLoadedRef.current?.(data);
      })
      .catch(() => {
        if (active) router.replace("/login");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  function handleGlobalSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!globalQuery.trim()) return;
    router.push(`/invoices?q=${encodeURIComponent(globalQuery.trim())}`);
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="space-y-3 w-64">
          <div className="h-4 bg-slate-200 rounded animate-pulse" />
          <div className="h-4 bg-slate-200 rounded w-3/4 animate-pulse" />
        </div>
      </div>
    );
  }

  if (!session) return null;

  const sidebarContent = (isCollapsed: boolean) => (
      <div
      className={`flex h-full flex-col justify-between bg-[#17251f] text-slate-100 p-3 transition-all duration-150 ${
        isCollapsed ? "w-16" : "w-60"
      }`}
    >
      <div>
        <div className="flex items-center justify-between px-1.5 py-3 mb-5 border-b border-white/10">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="h-9 w-9 rounded-xl bg-[#b9e6c9] flex items-center justify-center text-[#123a2a] font-bold text-sm shrink-0 shadow-sm">
              <span aria-hidden="true">IR</span>
            </div>
            {!isCollapsed && (
              <div className="min-w-0">
                <div className="text-[13px] font-semibold leading-tight truncate tracking-tight">
                  Invoice Recovery
                </div>
                <div className="text-[10px] text-slate-400 truncate mt-1">
                  RECEIVABLES WORKSPACE
                </div>
              </div>
            )}
          </div>
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden text-slate-400 hover:text-white"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1.5" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                title={isCollapsed ? item.label : undefined}
                className={`flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
                  active
                  ? "bg-[#d4f1df] text-[#153c2c] shadow-sm"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!isCollapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
          {session.user.isPlatformAdmin && (
            <Link
              href="/admin"
              onClick={() => setMobileOpen(false)}
              title={isCollapsed ? "Platform Admin" : undefined}
              className={`flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
                pathname.startsWith("/admin")
                  ? "bg-amber-600 text-white"
                  : "text-amber-300 hover:bg-slate-800 hover:text-amber-200"
              }`}
            >
              <ShieldAlert className="h-4 w-4 shrink-0" />
              {!isCollapsed && <span className="truncate">Platform Admin</span>}
            </Link>
          )}
        </nav>
      </div>

        <div className="border-t border-white/10 pt-3 space-y-2">
        {!isCollapsed && (
            <div className="rounded-xl bg-white/[0.07] px-3 py-3 text-xs border border-white/[0.06]">
            <div className="flex items-center justify-between text-slate-300">
              <span className="flex items-center gap-1.5 font-medium">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                {session.organization.planTier}
              </span>
              <span className="font-mono text-slate-400">
                {session.organization.baseCurrency}
              </span>
            </div>
            <div className="mt-1 text-slate-400 truncate">
              {session.role}
            </div>
          </div>
        )}
          <button
          onClick={handleLogout}
          title={isCollapsed ? "Sign out" : undefined}
          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!isCollapsed && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f5f6f2]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block shrink-0 sticky top-0 h-screen overflow-y-auto">
        {sidebarContent(collapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10">{sidebarContent(false)}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-white/90 backdrop-blur-xl border-b border-[#e5eae5] px-4 sm:px-7 h-[68px]">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden text-slate-700 hover:text-slate-900"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              onClick={() => setCollapsed((c) => !c)}
              className="hidden lg:inline-flex text-slate-500 hover:text-slate-800 p-1 rounded"
              aria-label="Toggle sidebar"
              title="Toggle sidebar"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>

            {session.memberships && session.memberships.length > 1 ? (
              <select
                value={session.organization.id}
                onChange={async (e) => {
                  const res = await fetch("/api/auth/switch-org", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ organizationId: e.target.value }),
                  });
                  if (res.ok) window.location.reload();
                }}
                aria-label="Switch organisation"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800"
              >
                {session.memberships.map((m) => (
                  <option key={m.organizationId} value={m.organizationId}>
                    {m.organization.name} ({m.role})
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-xs font-semibold text-slate-700 hidden sm:inline">
                {session.organization.name}
              </span>
            )}
          </div>

          <form
            onSubmit={handleGlobalSearch}
            className="hidden md:flex items-center relative w-64 lg:w-80"
          >
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3" />
            <input
              type="text"
              value={globalQuery}
              onChange={(e) => setGlobalQuery(e.target.value)}
              placeholder="Search invoices or customers..."
              className="w-full rounded-xl border border-slate-200 bg-[#f7f8f6] pl-8 pr-3 py-2 text-xs focus:bg-white focus:border-indigo-500 focus:outline-none"
            />
          </form>

          <div className="flex items-center gap-2">
            <Link
              href="/notifications"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              title="Notifications"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
            </Link>
            <Link
              href="/help"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              title="Help Centre"
              aria-label="Help Centre"
            >
              <HelpCircle className="h-4 w-4" />
            </Link>
            <Link
              href="/profile"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <UserCircle className="h-4 w-4 text-slate-500" />
              <span className="hidden sm:inline max-w-[120px] truncate">
                {session.user.name}
              </span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-9 max-w-[1480px] w-full mx-auto">
          {children}
        </main>
        <footer className="border-t border-[#e5eae5] px-4 sm:px-6 lg:px-9 py-4 text-[11px] text-slate-500">
          <div className="max-w-[1480px] mx-auto flex flex-wrap items-center justify-between gap-2">
            <span>Invoice Recovery Assistant</span>
            <div className="flex flex-wrap gap-4">
              <Link href="/privacy" className="hover:text-slate-800 hover:underline">Privacy</Link>
              <Link href="/terms" className="hover:text-slate-800 hover:underline">Terms</Link>
              <Link href="/cookies" className="hover:text-slate-800 hover:underline">Cookies</Link>
              <Link href="/dpa" className="hover:text-slate-800 hover:underline">DPA</Link>
              <Link href="/refunds" className="hover:text-slate-800 hover:underline">Refunds</Link>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
