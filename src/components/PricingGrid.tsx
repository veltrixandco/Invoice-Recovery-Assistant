"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import type { PlanDefinition, PlanTier } from "@/lib/plans";

export function PricingGrid({ plans }: { plans: PlanDefinition[] }) {
  const [selectedTier, setSelectedTier] = useState<PlanTier>("GROWTH");

  return (
    <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {plans.map((plan) => {
        const isActive = plan.tier === selectedTier;
        const isRecommended = plan.tier === "GROWTH";
        return (
          <div
            key={plan.tier}
            onMouseEnter={() => setSelectedTier(plan.tier)}
            onClick={() => setSelectedTier(plan.tier)}
            className={`rounded-xl bg-white p-6 flex flex-col justify-between transition-all cursor-pointer ${
              isActive
                ? "border-2 border-indigo-600 shadow-md -translate-y-0.5"
                : "border border-slate-200 hover:border-indigo-400 hover:shadow-sm"
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-semibold text-slate-900">
                  {plan.name}
                </h3>
                <span className="text-2xl font-bold text-slate-900">
                  ${plan.monthlyPriceUsd}
                  <span className="text-xs font-normal text-slate-500">/mo</span>
                </span>
              </div>
              {isRecommended && (
                <span className="mt-2 inline-block rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700">
                  Recommended for agencies
                </span>
              )}
              <p className="mt-2 text-xs font-medium text-indigo-700">
                {plan.tier === "FREE"
                  ? "Free forever · no trial expiry"
                  : "7-day free trial · no automatic charge"}
              </p>
              <p className="mt-2 text-sm text-slate-600">{plan.tagline}</p>
              <ul className="mt-5 space-y-2.5">
                {plan.features.map((feat) => (
                  <li
                    key={feat}
                    className="flex items-start gap-2 text-sm text-slate-700"
                  >
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    {feat}
                  </li>
                ))}
              </ul>
            </div>
            <Link
              href={
                plan.tier === "FREE"
                  ? "/register"
                  : `/register?plan=${plan.tier}`
              }
              className={`mt-6 block w-full rounded-lg py-2.5 text-center text-sm font-medium transition-colors ${
                isActive
                  ? "bg-indigo-600 text-white hover:bg-indigo-700"
                  : "border border-slate-300 bg-slate-900 text-white hover:bg-slate-800"
              }`}
            >
              {plan.tier === "FREE"
                ? "Start permanent Free plan"
                : `Start 7-day ${plan.name} trial`}
            </Link>
          </div>
        );
      })}
    </div>
  );
}
