import { PublicLayout } from "@/components/PublicLayout";
import { PricingGrid } from "@/components/PricingGrid";
import { PLANS } from "@/lib/plans";

export default function PricingPage() {
  const plans = Object.values(PLANS);
  return (
    <PublicLayout>
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
        <h1 className="text-3xl sm:text-4xl font-bold text-slate-900">
          Simple, predictable monthly pricing
        </h1>
        <p className="mt-3 text-slate-600 max-w-2xl">
          Free is a permanent plan. Starter, Growth, and Team each include a 7-day
          trial with no automatic charge. Billing begins only after you confirm a
          paid checkout. Cancel a paid subscription in Billing before its next
          renewal to stop future charges.
        </p>
        <PricingGrid plans={plans} />
      </section>
    </PublicLayout>
  );
}
