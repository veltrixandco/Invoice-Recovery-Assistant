import { PublicLayout } from "@/components/PublicLayout";

export default function PrivacyPage() {
  return (
    <PublicLayout>
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16 space-y-4">
        <h1 className="text-3xl font-bold text-slate-900">Privacy Policy</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Invoice Recovery Assistant isolates every organization&apos;s
          accounts receivable data at the database and API layer. Platform
          administrators cannot casually browse customer financial records; any
          support access must be explicitly authorized and audited.
        </p>
      </section>
    </PublicLayout>
  );
}
