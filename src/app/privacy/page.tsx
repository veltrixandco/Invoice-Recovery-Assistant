import Link from "next/link";
import { PublicLayout } from "@/components/PublicLayout";

export const metadata = {
  title: "Privacy Policy | Invoice Recovery Assistant",
  description:
    "How Invoice Recovery Assistant collects, uses, stores, and deletes account and accounts receivable data.",
};

export default function PrivacyPage() {
  return (
    <PublicLayout>
      <article className="max-w-3xl mx-auto px-4 sm:px-6 py-16 space-y-8 text-sm text-slate-700 leading-relaxed">
        <header className="space-y-3 border-b border-slate-200 pb-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            Legal &amp; Privacy
          </p>
          <h1 className="text-3xl font-bold text-slate-900">Privacy Policy</h1>
          <p className="text-xs text-slate-500">
            Effective date: <span className="font-mono">[EFFECTIVE DATE]</span>{" "}
            &middot; Last updated:{" "}
            <span className="font-mono">[LAST UPDATED DATE]</span>
          </p>
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <strong>Legal Review Notice:</strong> This policy is a working draft
            aligned with the current application architecture. Business identity
            fields marked in brackets (<span className="font-mono">[...]</span>)
            must be completed, and all provisions—including privacy rights,
            international transfers, and retention timelines—must be reviewed by
            a qualified legal professional before relying on this policy for
            commercial launch or asserting compliance with any specific law.
          </div>
        </header>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            1. Who We Are &amp; Scope
          </h2>
          <p>
            Invoice Recovery Assistant (&ldquo;the Service&rdquo;) is operated
            by <span className="font-mono">[LEGAL ENTITY NAME]</span>,
            registered at{" "}
            <span className="font-mono">[REGISTERED BUSINESS ADDRESS]</span>{" "}
            (registration number:{" "}
            <span className="font-mono">[COMPANY REGISTRATION NUMBER]</span>).
          </p>
          <p>
            This Privacy Policy explains how we handle personal information when
            you visit our website, create an organization workspace, manage
            invoices and customer records, or interact with our client response
            portal. It should be read alongside our{" "}
            <Link href="/terms" className="text-emerald-700 hover:underline">
              Terms of Service
            </Link>
            ,{" "}
            <Link href="/cookies" className="text-emerald-700 hover:underline">
              Cookie Policy
            </Link>
            , and{" "}
            <Link href="/dpa" className="text-emerald-700 hover:underline">
              Data Processing Agreement (DPA)
            </Link>
            .
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            2. Information We Collect
          </h2>
          <p>Based on the current application data model, we may process:</p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Account &amp; Profile Data:</strong> Full name, email
              address, bcrypt-hashed password, email verification status,
              optional country, timezone, preferred language, and optional TOTP
              multi-factor authentication (MFA) configuration.
            </li>
            <li>
              <strong>Organization &amp; Team Data:</strong> Business name,
              slug, base currency, timezone, sending identity details (sender
              name, sender/reply-to email, signature), team memberships, and
              role permissions (Owner, Admin, Finance Manager, Member, Read-Only).
            </li>
            <li>
              <strong>Customer &amp; Invoice Data (Submitted by You):</strong>{" "}
              Customer company name, contact name, email addresses, phone
              number, optional WhatsApp number and consent/opt-out timestamps,
              billing address, tax ID, notes, invoice line items, amounts, due
              dates, payment records, attachments, customer portal responses,
              and reminder logs.
            </li>
            <li>
              <strong>Billing &amp; Subscription Metadata:</strong> Selected
              plan tier, billing interval, subscription status, trial dates,
              invoice history, and provider references (such as Stripe customer
              or subscription IDs). The application does <strong>not</strong>{" "}
              store raw payment card numbers or bank login credentials.
            </li>
            <li>
              <strong>Security, Audit &amp; Support Logs:</strong> Audit log
              entries for sensitive workspace actions, support requests (and
              optional time-limited support access grants), and strictly
              necessary session cookies.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            3. How Customer &amp; Invoice Data Is Processed
          </h2>
          <p>
            When you upload or create customer and invoice records, you act as
            the controller (or equivalent role) of that data and instruct us to
            process it to provide the Service—specifically to track balances,
            calculate aging metrics, generate shareable client portal links,
            record payment updates, and dispatch authorized reminders.
          </p>
          <p>
            We enforce organization-level data isolation in application queries
            and API authorization checks. Platform administrators cannot browse
            customer financial records without explicit, time-limited, and
            audited support authorization.
          </p>
          <p>
            <strong>Messaging Channels:</strong> Email reminders are dispatched
            only through configured email providers (Resend, Postmark, or SMTP)
            and honor suppression lists and do-not-contact flags. WhatsApp
            Business Platform integration is currently{" "}
            <strong>not active / Coming Soon</strong> by default and does not
            send messages unless formally enabled with your own authorized Meta
            WhatsApp Business account and active customer consent.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            4. Third-Party Service Providers
          </h2>
          <p>
            Depending on deployment configuration, the Service integrates with
            the following categories of infrastructure and service providers:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Hosting &amp; Compute:</strong> Vercel (application
              hosting and scheduled cron execution).
            </li>
            <li>
              <strong>Database Storage:</strong> PostgreSQL database provider
              (configured via Supabase/PostgreSQL connection strings).
            </li>
            <li>
              <strong>Email Delivery:</strong> Configured transactional email
              provider (Resend, Postmark, or custom SMTP host) used to deliver
              verification emails, password resets, and invoice reminders.
            </li>
            <li>
              <strong>Subscription Billing:</strong> Stripe (or Paddle, if
              configured) for paid subscription checkout and webhook updates.
            </li>
            <li>
              <strong>Optional Future Messaging:</strong> Meta Platforms
              (WhatsApp Business Platform Cloud API) only if and when enabled by
              both the platform and the subscribing organization.
            </li>
          </ul>
          <p className="text-xs text-slate-500">
            Review required: <span className="font-mono">[INSERT FINAL SUB-PROCESSOR LIST, HOSTING REGIONS, AND DPA LINKS]</span>.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            5. Data Storage, Retention &amp; Deletion
          </h2>
          <p>
            Workspace data is stored in PostgreSQL and retained while your
            organization account remains active. Organization Owners can:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Export data</strong> in JSON format via the self-service
              organization export endpoint.
            </li>
            <li>
              <strong>Delete individual customers or invoices</strong> where
              permitted by workspace roles.
            </li>
            <li>
              <strong>Permanently delete an organization</strong> through the
              organization deletion control (cascades associated clients,
              invoices, payments, rules, logs, and memberships).
            </li>
          </ul>
          <p>
            Residual backup retention period, statutory tax/accounting log
            retention, and deletion SLA timelines:{" "}
            <span className="font-mono">[DEFINE BACKUP &amp; RETENTION SCHEDULE WITH LEGAL COUNSEL]</span>.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            6. Security Measures
          </h2>
          <p>
            Technical measures implemented in the codebase include bcrypt
            password hashing, HS256-signed HttpOnly session cookies, optional
            TOTP MFA, session version revocation, role-based access control
            (RBAC), HMAC signature verification for supported webhooks, and
            AES-256-GCM encryption for stored WhatsApp credentials if used.
          </p>
          <p>
            No online system can guarantee absolute security. We do not claim
            SOC 2, ISO 27001, HIPAA, or other independent certifications unless
            explicitly obtained and documented.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            7. Your Rights &amp; Contact Procedures
          </h2>
          <p>
            Depending on your jurisdiction, you may have rights to access,
            correct, export, restrict, or delete personal data, or object to
            certain processing. We make no blanket legal compliance assertion
            for GDPR, CCPA/CPRA, or other regional frameworks prior to formal
            legal verification.
          </p>
          <p>
            To exercise data rights, ask privacy questions, or report a security
            concern, contact:{" "}
            <span className="font-mono">[PRIVACY CONTACT EMAIL]</span> (Data
            Protection contact, if applicable:{" "}
            <span className="font-mono">[DPO NAME / EMAIL]</span>). Expected
            response window:{" "}
            <span className="font-mono">[RESPONSE TIMEFRAME, e.g., 30 DAYS]</span>.
          </p>
          <p>
            If you are a customer of a business that uses Invoice Recovery
            Assistant to send you an invoice reminder, please contact that
            business directly regarding your invoice data or opt-out request.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            8. Changes to This Policy
          </h2>
          <p>
            We may update this Privacy Policy as the Service evolves. Material
            changes should be communicated through the application or to the
            account owner email address prior to taking effect.
          </p>
        </section>
      </article>
    </PublicLayout>
  );
}
