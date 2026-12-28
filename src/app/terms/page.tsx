import Link from "next/link";
import { PublicLayout } from "@/components/PublicLayout";

export const metadata = {
  title: "Terms of Service | Invoice Recovery Assistant",
  description:
    "Terms governing use of Invoice Recovery Assistant, accounts, trials, subscriptions, and acceptable use.",
};

export default function TermsPage() {
  return (
    <PublicLayout>
      <article className="max-w-3xl mx-auto px-4 sm:px-6 py-16 space-y-8 text-sm text-slate-700 leading-relaxed">
        <header className="space-y-3 border-b border-slate-200 pb-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            Legal &amp; Terms
          </p>
          <h1 className="text-3xl font-bold text-slate-900">Terms of Service</h1>
          <p className="text-xs text-slate-500">
            Effective date: <span className="font-mono">[EFFECTIVE DATE]</span>{" "}
            &middot; Last updated:{" "}
            <span className="font-mono">[LAST UPDATED DATE]</span>
          </p>
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <strong>Legal Review Notice:</strong> Bracketed details (
            <span className="font-mono">[...]</span>) are placeholders. Terms
            governing liability limits, indemnities, arbitration/venue, trial
            length, and refund obligations must be reviewed and finalized by a
            qualified legal professional before commercial release.
          </div>
        </header>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            1. Agreement &amp; Operator Details
          </h2>
          <p>
            These Terms of Service (&ldquo;Terms&rdquo;) govern your access to
            and use of Invoice Recovery Assistant (&ldquo;the Service&rdquo;),
            provided by <span className="font-mono">[LEGAL ENTITY NAME]</span>,{" "}
            <span className="font-mono">[REGISTERED BUSINESS ADDRESS]</span>{" "}
            (registration number:{" "}
            <span className="font-mono">[COMPANY REGISTRATION NUMBER]</span>).
            By creating an account or using the Service, you agree to these
            Terms.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            2. Accounts, Security &amp; User Responsibilities
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              You must provide accurate registration information and maintain
              the confidentiality of your password and optional MFA credentials.
            </li>
            <li>
              You are responsible for all activity occurring under your
              organization workspace, including roles assigned to team members
              and any reminder messages configured or approved by your team.
            </li>
            <li>
              Notify us promptly at{" "}
              <span className="font-mono">[SECURITY / SUPPORT EMAIL]</span> if
              you suspect unauthorized access to your account.
            </li>
            <li>
              The Service is intended for business use. Minimum age or legal
              authority requirements:{" "}
              <span className="font-mono">[CONFIRM ELIGIBILITY REQUIREMENT]</span>.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            3. Acceptable Use &amp; Reminder Compliance
          </h2>
          <p>
            You agree to use Invoice Recovery Assistant solely for legitimate
            business accounts receivable tracking and payment follow-ups. You
            must not:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              Send unsolicited spam, deceptive messages, harassment, or unlawful
              debt-collection communications.
            </li>
            <li>
              Send reminders to recipients who have opted out, requested not to
              be contacted, or disputed an invoice in bad faith.
            </li>
            <li>
              Use unofficial messaging automation or bypass recipient consent
              requirements on any channel (including WhatsApp Business Platform
              when available).
            </li>
            <li>
              Attempt to bypass multi-tenant isolation, probe unauthorized
              endpoints, upload malicious files, or disrupt service availability.
            </li>
          </ul>
          <p>
            You remain solely responsible for ensuring that your reminder
            content, frequency, sender identity, and legal notices comply with
            applicable laws in your and your customers&apos; jurisdictions.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            4. Subscription Plans, Trial &amp; Cancellation
          </h2>
          <p>
            The Service offers a permanent <strong>Free</strong> plan and paid
            subscription tiers (<strong>Starter</strong>,{" "}
            <strong>Growth</strong>, and <strong>Team</strong>) billed monthly
            or annually through Stripe where paid checkout is configured.
          </p>
          <p>
            Starter, Growth, and Team each include one 7-day trial per account.
            No payment method is collected for the trial and no automatic
            charge occurs at expiration. Billing starts only after the account
            owner confirms a paid checkout and its displayed price. If no paid
            checkout is confirmed, the workspace moves to Free at trial end.
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Trial Expiration:</strong> When a trial expires without an
              active paid checkout, the organization automatically reverts to
              the Free plan and automated reminder execution stops.
            </li>
            <li>
              <strong>Cancellation:</strong> Organization Owners may cancel a
              paid subscription in workspace Settings. Paid Stripe subscriptions
              are scheduled to cancel at the end of the current billing period.
            </li>
            <li>
              <strong>Refunds:</strong> See our{" "}
              <Link href="/refunds" className="text-emerald-700 hover:underline">
                Refund &amp; Cancellation Policy
              </Link>
              .
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            5. Customer Data &amp; Service Availability
          </h2>
          <p>
            You retain ownership of all customer, invoice, payment, and template
            data you submit to the Service. You grant us a limited license to
            host, process, and transmit that data as necessary to operate the
            Service as described in our{" "}
            <Link href="/privacy" className="text-emerald-700 hover:underline">
              Privacy Policy
            </Link>{" "}
            and{" "}
            <Link href="/dpa" className="text-emerald-700 hover:underline">
              DPA
            </Link>
            .
          </p>
          <p>
            Email and messaging delivery depends on third-party providers,
            recipient mail servers, DNS authentication, and valid environment
            configuration. Features labeled <strong>Coming Soon</strong> (such
            as WhatsApp Business Platform messaging) are not currently active
            and are not guaranteed as part of your subscription until generally
            released.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            6. Termination &amp; Data Export
          </h2>
          <p>
            You may export your organization&apos;s data or permanently delete
            your workspace at any time from Settings (Owner role required). We
            may suspend or terminate access for material breach of these Terms,
            abusive sending behavior, or unlawful use, with notice where
            reasonably practicable.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            7. Disclaimers &amp; Limitation of Liability
          </h2>
          <p>
            To the maximum extent permitted by applicable law, the Service is
            provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo; without
            warranties of uninterrupted availability or guaranteed invoice
            collection outcomes. The Service does not provide legal, tax, or
            accounting advice.
          </p>
          <p className="text-xs text-slate-500">
            Placeholder for legal counsel:{" "}
            <span className="font-mono">[INSERT LIABILITY CAP, EXCLUDED DAMAGES, AND INDEMNIFICATION CLAUSES]</span>.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            8. Governing Law &amp; Contact
          </h2>
          <p>
            These Terms are governed by the laws of{" "}
            <span className="font-mono">[GOVERNING LAW / JURISDICTION]</span>,
            and disputes shall be resolved in{" "}
            <span className="font-mono">[VENUE / COURTS]</span>.
          </p>
          <p>
            Questions regarding these Terms may be sent to{" "}
            <span className="font-mono">[LEGAL / SUPPORT EMAIL]</span>.
          </p>
        </section>
      </article>
    </PublicLayout>
  );
}
