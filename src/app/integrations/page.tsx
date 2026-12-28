import { PublicLayout } from "@/components/PublicLayout";

const INTEGRATIONS = [
  {
    name: "SMTP Email Delivery (Nodemailer)",
    status: "Supported",
    desc: "Connect any standard SMTP provider (Postmark, SendGrid, AWS SES, Google Workspace) via environment configuration for live reminder delivery.",
  },
  {
    name: "Stripe Billing & Webhooks",
    status: "Supported",
    desc: "Subscription checkout and webhook synchronization for Growth and Scale monthly plans.",
  },
  {
    name: "CSV Invoice Import & AR Export",
    status: "Supported",
    desc: "Bring invoices in from Excel, Google Sheets, or any accounting export, and download clean AR aging CSVs.",
  },
  {
    name: "Scheduled Cron API (/api/reminders/run)",
    status: "Supported",
    desc: "Trigger automated reminder evaluation across all active organizations using a Bearer CRON_SECRET.",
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
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-slate-900">{item.name}</h2>
                <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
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
