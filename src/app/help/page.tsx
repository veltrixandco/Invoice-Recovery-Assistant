import { PublicLayout } from "@/components/PublicLayout";

const FAQS = [
  {
    q: "Do I need to connect my bank account or accounting software?",
    a: "No. You can create invoices directly or import them from CSV files. Bank or accounting connections are never required.",
  },
  {
    q: "How do clients submit a Promise to Pay or flag a dispute?",
    a: "Every invoice automatically gets a secure, unguessable Client Portal URL (/portal/[token]) that you can include in reminder emails using {{portal_link}}.",
  },
  {
    q: "What happens when a client flags an invoice as Disputed?",
    a: "The invoice status updates to DISPUTED and automated reminders are immediately paused so you never send awkward follow-ups while resolving an issue.",
  },
  {
    q: "How do team roles work?",
    a: "Organizations support 5 roles: Organisation Owner, Administrator, Finance Manager, Team Member (assigned invoices only), and Read-Only Member.",
  },
];

export default function HelpPage() {
  return (
    <PublicLayout>
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <h1 className="text-3xl font-bold text-slate-900">Help Centre</h1>
        <p className="mt-2 text-slate-600">
          Practical guides for managing receivables, reminders, and team
          permissions.
        </p>
        <div className="mt-8 space-y-4">
          {FAQS.map((item) => (
            <div
              key={item.q}
              className="rounded-xl border border-slate-200 bg-white p-5"
            >
              <h2 className="font-semibold text-slate-900">{item.q}</h2>
              <p className="mt-1.5 text-sm text-slate-600">{item.a}</p>
            </div>
          ))}
        </div>
      </section>
    </PublicLayout>
  );
}
