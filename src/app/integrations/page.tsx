import { PublicLayout } from "@/components/PublicLayout";

const INTEGRATIONS = [
  {
    name: "Email Delivery (Resend, Postmark, or SMTP)",
    status: "Supported",
    active: true,
    desc: "Send invoice reminders using Resend, Postmark, or any standard SMTP provider via environment configuration, with suppression lists and webhook event tracking.",
  },
  {
    name: "Stripe Billing & Webhooks",
    status: "Supported",
    active: true,
    desc: "Subscription checkout, cancellation at period end, and webhook synchronization for paid plans (Starter, Growth, and Team).",
  },
  {
    name: "CSV Invoice Import & AR Export",
    status: "Supported",
    active: true,
    desc: "Bring invoices in from Excel, Google Sheets, or any accounting export, and download clean AR aging CSVs.",
  },
  {
    name: "Scheduled Cron API (/api/reminders/run)",
    status: "Supported",
    active: true,
    desc: "Daily scheduled reminder evaluation across active organizations secured with a Bearer CRON_SECRET.",
  },
  {
    name: "WhatsApp Business Platform (Cloud API)",
    status: "Coming Soon",
    active: false,
    desc: "Planned official Meta Cloud API integration where each organization connects its own authorized WhatsApp Business account with customer consent, approved templates, webhooks, and opt-out handling.",
  },
];

export default function PublicIntegrationsPage() {
  return (
    <PublicLayout>
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-16">
        <h1 className="text-3xl font-bold text-slate-900">Integrations</h1>
        <p className="mt-3 text-slate-600 max-w-2xl">
          Connect your email server, billing, and spreadsheets—without forced
          bank or accounting lock-in.
        </p>
        <div className="mt-8 grid gap-5 sm:grid-cols-2">
          {INTEGRATIONS.map((item) => (
            <div
              key={item.name}
              className="rounded-xl border border-slate-200 bg-white p-6"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold text-slate-900">{item.name}</h2>
                <span
                  className={
                    item.active
                      ? "shrink-0 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-medium text-emerald-700"
                      : "shrink-0 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-medium text-amber-800"
                  }
                >
                  {item.status}
                </span>
              </div>
              <p className="mt-2 text-sm text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </PublicLayout>
  );
}
