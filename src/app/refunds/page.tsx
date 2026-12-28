import Link from "next/link";
import { PublicLayout } from "@/components/PublicLayout";

export const metadata = {
  title: "Refund & Cancellation Policy | Invoice Recovery Assistant",
  description:
    "How free trials, subscription renewals, cancellations, and refunds are handled for Invoice Recovery Assistant.",
};

export default function RefundsPage() {
  return (
    <PublicLayout>
      <article className="max-w-3xl mx-auto px-4 sm:px-6 py-16 space-y-8 text-sm text-slate-700 leading-relaxed">
        <header className="space-y-3 border-b border-slate-200 pb-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            Billing &amp; Legal
          </p>
          <h1 className="text-3xl font-bold text-slate-900">
            Refund &amp; Cancellation Policy
          </h1>
          <p className="text-xs text-slate-500">
            Effective date: <span className="font-mono">[EFFECTIVE DATE]</span>{" "}
            &middot; Last updated:{" "}
            <span className="font-mono">[LAST UPDATED DATE]</span>
          </p>
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <strong>Legal Review Notice:</strong> Final refund eligibility
            windows, statutory consumer cooling-off rights, and regional tax
            handling must be reviewed and confirmed by qualified legal counsel
            and matched to your payment provider settings before launch.
          </div>
        </header>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            1. Free Plan &amp; Trial Period
          </h2>
          <p>
            Invoice Recovery Assistant provides a permanent{" "}
            <strong>Free</strong> plan with no expiration date.
          </p>
          <p>
            Starter, Growth, and Team each include a one-time 7-day trial. No
            payment method is required and the trial does not charge
            automatically. If you do not confirm paid checkout, the workspace
            returns to Free when the trial ends.
          </p>
          <p>
            When your trial ends without selecting a paid checkout, your
            workspace automatically moves back to the permanent Free plan.
            Automated reminder execution stops on the Free plan, while your
            existing workspace data remains intact (subject to Free plan limits
            for creating new records).
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            2. Canceling a Paid Subscription
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              Organization Owners can cancel at any time inside{" "}
              <strong>Settings &rarr; Billing</strong>.
            </li>
            <li>
              <strong>During a trial:</strong> Canceling immediately ends the
              trial and returns your workspace to the Free plan with no charge.
            </li>
            <li>
              <strong>During a paid Stripe subscription:</strong> Cancellation
              is scheduled for the end of your current billing period (
              <code className="font-mono">cancel_at_period_end</code>). You keep
              access to paid features until the period ends, and you will not be
              billed for the next period.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            3. Refund Conditions
          </h2>
          <p>
            Because trials do not require a payment method and do not auto-bill,
            no charge occurs unless you explicitly complete paid checkout. For
            completed paid charges:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Billing errors or duplicate charges:</strong> Verified
              duplicate or erroneous charges will be refunded in full via the
              original payment method.
            </li>
            <li>
              <strong>Monthly &amp; annual renewals:</strong>{" "}
              <span className="font-mono">
                [INSERT REFUND POLICY — e.g., NO PARTIAL-PERIOD REFUNDS OR
                SPECIFIED GOODWILL WINDOW]
              </span>
              .
            </li>
            <li>
              <strong>Statutory rights:</strong> Nothing in this policy limits
              any non-waivable refund or cancellation rights under applicable
              local law.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">
            4. How to Request a Refund or Billing Help
          </h2>
          <p>
            Email <span className="font-mono">[BILLING / SUPPORT EMAIL]</span>{" "}
            from your organization owner email address with your workspace name,
            invoice date, and reason for the request. Target response time:{" "}
            <span className="font-mono">[RESPONSE TIMEFRAME, e.g., 3 BUSINESS DAYS]</span>.
          </p>
          <p>
            Related policies:{" "}
            <Link href="/terms" className="text-emerald-700 hover:underline">
              Terms of Service
            </Link>{" "}
            &middot;{" "}
            <Link href="/privacy" className="text-emerald-700 hover:underline">
              Privacy Policy
            </Link>
            .
          </p>
        </section>
      </article>
    </PublicLayout>
  );
}
