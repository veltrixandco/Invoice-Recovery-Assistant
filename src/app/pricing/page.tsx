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
          Start free on Starter with a 14-day onboarding trial. Upgrade or
          downgrade anytime as your receivables volume changes.
        </p>
        <PricingGrid plans={plans} />
      </section>
    </PublicLayout>
  );
}
