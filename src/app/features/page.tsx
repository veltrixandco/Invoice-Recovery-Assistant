import { PublicLayout } from "@/components/PublicLayout";
import { BellRing, Calendar, FileSpreadsheet, Globe, Lock, MessageSquareText } from "lucide-react";

const FEATURES = [
  {
    icon: Globe,
    title: "Multi-Currency Receivables",
    desc: "Issue and track invoices in USD, EUR, GBP, INR, CAD, AUD, SGD, AED, and JPY with consolidated base-currency reporting.",
  },
  {
    icon: BellRing,
    title: "Automated Reminder Cadences",
    desc: "Schedule pre-due, due-date, and overdue email reminders with automatic deduplication and dispute pauses.",
  },
  {
    icon: MessageSquareText,
    title: "Client Response Portal",
    desc: "Every invoice gets a secure portal link so clients can commit to a Promise to Pay date, request an extension, or flag a dispute.",
  },
  {
    icon: FileSpreadsheet,
    title: "CSV Import & Export",
    desc: "Import open invoices from spreadsheets or export full AR aging reports without connecting a bank account.",
  },
  {
    icon: Calendar,
    title: "Follow-Up Calendar & Partial Payments",
    desc: "Record partial payments, track remaining balances, and view upcoming due dates and promised payment dates in one place.",
  },
  {
    icon: Lock,
    title: "5-Tier Role-Based Access Control",
    desc: "Separate permissions for Organisation Owners, Administrators, Finance Managers, Team Members, and Read-Only stakeholders.",
  },
];

export default function FeaturesPage() {
  return (
    <PublicLayout>
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
        <h1 className="text-3xl sm:text-4xl font-bold text-slate-900">
          Built for disciplined accounts receivable recovery
        </h1>
        <p className="mt-3 text-lg text-slate-600 max-w-2xl">
          Everything freelancers, agencies, and B2B service companies need to
          follow up consistently and get paid on time.
        </p>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="rounded-xl border border-slate-200 bg-white p-6"
              >
                <Icon className="h-6 w-6 text-indigo-600 mb-3" />
                <h2 className="font-semibold text-slate-900">{f.title}</h2>
                <p className="mt-2 text-sm text-slate-600">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>
    </PublicLayout>
  );
}
