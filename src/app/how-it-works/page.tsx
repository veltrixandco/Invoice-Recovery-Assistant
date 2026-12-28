import Link from "next/link";
import { PublicLayout } from "@/components/PublicLayout";

const STEPS = [
  {
    num: "01",
    title: "Set up your workspace in 2 minutes",
    desc: "Create your organization, pick your default currency and working hours, and customize your email signature—no bank or accounting sync required.",
  },
  {
    num: "02",
    title: "Add or CSV-import your open invoices",
    desc: "Enter invoices manually or upload a CSV from your existing spreadsheet. Overdue statuses and AR aging buckets are computed automatically.",
  },
  {
    num: "03",
    title: "Automate polite, personalized follow-ups",
    desc: "Your pre-due, due-date, and overdue reminder rules run on schedule and include a unique Client Portal link on every message.",
  },
  {
    num: "04",
    title: "Track client promises, disputes, and partial payments",
    desc: "Clients log promised payment dates or questions in the portal, reminders pause automatically on disputes, and your team records payments until settled.",
  },
];

export default function HowItWorksPage() {
  return (
    <PublicLayout>
      <section className="max-w-4xl mx-auto px-4 sm:px-6 py-16">
        <h1 className="text-3xl sm:text-4xl font-bold text-slate-900">
          How Invoice Recovery Assistant works
        </h1>
        <div className="mt-10 space-y-6">
          {STEPS.map((s) => (
            <div
              key={s.num}
              className="rounded-xl border border-slate-200 bg-white p-6 flex gap-5"
            >
              <div className="text-xl font-bold font-mono text-indigo-600 shrink-0">
                {s.num}
              </div>
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  {s.title}
                </h2>
                <p className="mt-1.5 text-sm text-slate-600">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-10">
          <Link
            href="/register"
            className="inline-block rounded-lg bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Start your free workspace
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
