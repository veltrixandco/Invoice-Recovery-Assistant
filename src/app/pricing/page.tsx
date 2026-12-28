import Link from "next/link";
import { PublicLayout } from "@/components/PublicLayout";
import { PLANS } from "@/lib/plans";
import { CheckCircle2 } from "lucide-react";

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
        <div className="mt-10 grid gap-6 lg:grid-cols-4">
          {plans.map((plan) => (
            <div
              key={plan.tier}
              className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-slate-900">
                    {plan.name}
                  </h2>
                  <span className="text-2xl font-bold text-slate-900">
                    ${plan.monthlyPriceUsd}
                    <span className="text-xs font-normal text-slate-500">
                      /mo
                    </span>
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-600">{plan.tagline}</p>
                <ul className="mt-5 space-y-2.5">
                  {plan.features.map((f) => (
                    <li
                      key={f}
                      className="flex items-start gap-2 text-sm text-slate-700"
                    >
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                href={plan.tier === "FREE" ? "/register" : `/register?plan=${plan.tier}`}
                className="mt-6 block w-full rounded-lg bg-slate-900 py-2.5 text-center text-sm font-medium text-white hover:bg-slate-800"
              >
                {plan.tier === "FREE" ? "Start free workspace" : `Get started with ${plan.name}`}
              </Link>
            </div>
          ))}
        </div>
      </section>
    </PublicLayout>
  );
}
