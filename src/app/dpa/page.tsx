import { PublicLayout } from "@/components/PublicLayout";

export default function DpaPage() {
  return (
    <PublicLayout>
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16 space-y-5">
        <h1 className="text-3xl font-bold text-slate-900">
          Data Processing Agreement (DPA) Framework
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          This framework outlines how Invoice Recovery Assistant processes
          customer accounts receivable records on behalf of subscribing
          organizations. Jurisdiction-specific requirements (such as GDPR
          Standard Contractual Clauses, UK IDTA, or CCPA addenda) should be
          reviewed by qualified legal counsel prior to commercial execution.
        </p>
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3 text-sm text-slate-700">
          <h2 className="font-semibold text-slate-900">
            Technical &amp; Organizational Controls
          </h2>
          <ul className="list-disc pl-5 space-y-1.5 text-xs">
            <li>Multi-tenant organization isolation with server-side RBAC and PostgreSQL Row Level Security.</li>
            <li>No storage of raw payment card numbers or bank login credentials.</li>
            <li>Time-limited, explicitly authorized, and audited operator support access.</li>
            <li>Self-service organization JSON data export and permanent organization deletion for Owners.</li>
          </ul>
        </div>
      </section>
    </PublicLayout>
  );
}
