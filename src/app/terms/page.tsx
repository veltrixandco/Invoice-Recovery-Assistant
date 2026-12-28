import { PublicLayout } from "@/components/PublicLayout";

export default function TermsPage() {
  return (
    <PublicLayout>
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16 space-y-4">
        <h1 className="text-3xl font-bold text-slate-900">Terms of Service</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          By creating an organization on Invoice Recovery Assistant, you agree
          to use automated payment reminders only for legitimate business
          receivables and to comply with applicable anti-spam and data
          protection regulations.
        </p>
      </section>
    </PublicLayout>
  );
}
