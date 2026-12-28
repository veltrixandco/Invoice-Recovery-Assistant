import Link from "next/link";
import { PublicLayout } from "@/components/PublicLayout";

export const metadata = {
  title: "Data Processing Agreement | Invoice Recovery Assistant",
  description:
    "Draft Data Processing Agreement framework outlining processing roles, controls, and sub-processors.",
};

export default function DpaPage() {
  return (
    <PublicLayout>
      <article className="max-w-3xl mx-auto px-4 sm:px-6 py-16 space-y-8 text-sm text-slate-700 leading-relaxed">
        <header className="space-y-3 border-b border-slate-200 pb-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            Legal &amp; Data Protection
          </p>
          <h1 className="text-3xl font-bold text-slate-900">
            Data Processing Agreement (DPA) Framework
          </h1>
          <p className="text-xs text-slate-500">
            Effective date: <span className="font-mono">[EFFECTIVE DATE]</span>{" "}
            &middot; Last updated:{" "}
            <span className="font-mono">[LAST UPDATED DATE]</span>
          </p>
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <strong>Legal Review Notice:</strong> This DPA framework is a draft
            template describing implemented technical controls. It does not by
            itself establish compliance with GDPR, UK GDPR, CCPA/CPRA, or other
            laws. Jurisdiction-specific mechanisms (such as EU Standard
            Contractual Clauses, UK IDTA, or CCPA Service Provider addenda) must
            be finalized by qualified legal counsel before commercial execution.
          </div>
        </header>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            1. Roles &amp; Scope
          </h2>
          <p>
            For customer and invoice personal data uploaded by a subscribing
            organization (&ldquo;Customer&rdquo; / Controller),{" "}
            <span className="font-mono">[LEGAL ENTITY NAME]</span>{" "}
            (&ldquo;Processor&rdquo;) processes personal data solely to provide
            and maintain the Invoice Recovery Assistant Service in accordance
            with Customer&apos;s instructions, our{" "}
            <Link href="/terms" className="text-emerald-700 hover:underline">
              Terms of Service
            </Link>
            , and our{" "}
            <Link href="/privacy" className="text-emerald-700 hover:underline">
              Privacy Policy
            </Link>
            .
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            2. Subject Matter &amp; Categories of Data
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Subject Matter:</strong> Accounts receivable tracking,
              invoice management, payment logging, client response portal, and
              automated/manual reminder delivery.
            </li>
            <li>
              <strong>Data Subjects:</strong> Customer&apos;s end-client
              contacts and Customer&apos;s authorized workspace users.
            </li>
            <li>
              <strong>Personal Data Categories:</strong> Contact names, company
              names, email addresses, optional phone/WhatsApp numbers and
              consent/opt-out records, billing addresses, tax identifiers,
              invoice/payment records, portal responses, and reminder logs.
            </li>
            <li>
              <strong>Special Category Data:</strong> The Service is not
              designed for special category / sensitive personal data.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            3. Implemented Technical &amp; Organizational Measures
          </h2>
          <p>
            The following controls are implemented in the application codebase
            (not a claim of third-party audit certification):
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              Multi-tenant organization isolation with server-side RBAC (Owner,
              Admin, Finance Manager, Member, Read-Only) and organization-scoped
              queries.
            </li>
            <li>
              Password hashing with bcrypt, HS256-signed HttpOnly session
              cookies, optional TOTP MFA, and session version revocation.
            </li>
            <li>
              No storage of raw payment card numbers or bank login credentials.
            </li>
            <li>
              HMAC webhook signature verification where configured (Stripe,
              Paddle, email webhooks, and Meta webhooks).
            </li>
            <li>
              AES-256-GCM encryption for stored WhatsApp Business credentials if
              that optional integration is enabled.
            </li>
            <li>
              Audit logging of administrative actions and time-limited,
              explicitly authorized support access grants.
            </li>
            <li>
              Self-service organization JSON export and permanent deletion for
              Owners.
            </li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-slate-900">
            4. Sub-Processors
          </h2>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">Provider</th>
                  <th className="px-4 py-3 font-semibold">Region / Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-4 py-3">Hosting &amp; Cron</td>
                  <td className="px-4 py-3">Vercel</td>
                  <td className="px-4 py-3 font-mono">[CONFIRM REGION]</td>
                </tr>
                <tr>
                  <td className="px-4 py-3">Database</td>
                  <td className="px-4 py-3">PostgreSQL / Supabase</td>
                  <td className="px-4 py-3 font-mono">[CONFIRM REGION]</td>
                </tr>
                <tr>
                  <td className="px-4 py-3">Email Delivery</td>
                  <td className="px-4 py-3">
                    Configured provider (Resend / Postmark / SMTP)
                  </td>
                  <td className="px-4 py-3 font-mono">[CONFIRM PROVIDER &amp; REGION]</td>
                </tr>
                <tr>
                  <td className="px-4 py-3">Billing</td>
                  <td className="px-4 py-3">Stripe (or Paddle)</td>
                  <td className="px-4 py-3">Subscription billing only</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-500">
            Notice period for adding/changing sub-processors:{" "}
            <span className="font-mono">[e.g., 30 DAYS PRIOR WRITTEN NOTICE]</span>.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            5. Personal Data Breach Notification &amp; Assistance
          </h2>
          <p>
            If Processor becomes aware of a confirmed personal data breach
            affecting Customer data, Processor will notify Customer without
            undue delay and within{" "}
            <span className="font-mono">[NOTIFICATION WINDOW, e.g., 72 HOURS]</span>{" "}
            to support Customer&apos;s legal obligations.
          </p>
          <p>
            Cross-border transfer mechanism (SCCs / IDTA / adequacy framework):{" "}
            <span className="font-mono">[INSERT APPLICABLE TRANSFER MECHANISM]</span>.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            6. Data Return, Deletion &amp; Contact
          </h2>
          <p>
            Upon termination, Customer Owners may export organization data in
            JSON format and permanently delete their organization from Settings.
            To request an executed copy of this DPA, contact{" "}
            <span className="font-mono">[PRIVACY / LEGAL CONTACT EMAIL]</span>.
          </p>
        </section>
      </article>
    </PublicLayout>
  );
}
