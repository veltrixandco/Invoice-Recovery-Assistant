import { PublicLayout } from "@/components/PublicLayout";

export default function AboutPage() {
  return (
    <PublicLayout>
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16 space-y-5">
        <h1 className="text-3xl font-bold text-slate-900">
          About Invoice Recovery Assistant
        </h1>
        <p className="text-slate-600 leading-relaxed">
          Invoice Recovery Assistant is built specifically for freelancers,
          digital agencies, consultants, and small B2B service companies that
          already generate invoices elsewhere—or in spreadsheets—but need a
          disciplined, auditable system to follow up and collect on time.
        </p>
        <p className="text-slate-600 leading-relaxed">
          Our core promise is simple:{" "}
          <strong className="text-slate-900">
            Never lose track of an outstanding invoice or payment follow-up.
          </strong>
        </p>
      </section>
    </PublicLayout>
  );
}
