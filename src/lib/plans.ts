export type PlanTier = "FREE" | "STARTER" | "GROWTH" | "TEAM";
export type BillingInterval = "MONTHLY" | "ANNUAL";

export interface PlanDefinition {
  tier: PlanTier;
  name: string;
  monthlyPriceUsd: number;
  annualPriceUsd: number;
  tagline: string;
  limits: {
    maxActiveInvoices: number;
    maxCustomers: number;
    maxReminderRules: number;
    maxTeamMembers: number;
    automatedReminders: boolean;
    csvImport: boolean;
    csvExport: boolean;
    advancedReports: boolean;
    advancedPermissions: boolean;
    customSenderIdentity: boolean;
  };
  features: string[];
}

const DEFAULT_PLANS: Record<PlanTier, PlanDefinition> = {
  FREE: {
    tier: "FREE",
    name: "Free",
    monthlyPriceUsd: 0,
    annualPriceUsd: 0,
    tagline: "For solo freelancers testing structured invoice follow-ups",
    limits: {
      maxActiveInvoices: 10,
      maxCustomers: 10,
      maxReminderRules: 3,
      maxTeamMembers: 1,
      automatedReminders: false,
      csvImport: false,
      csvExport: false,
      advancedReports: false,
      advancedPermissions: false,
      customSenderIdentity: false,
    },
    features: [
      "Up to 10 active invoices & 10 customers",
      "1 user seat",
      "Basic AR dashboard & manual reminders",
      "Shareable client response portal",
    ],
  },
  STARTER: {
    tier: "STARTER",
    name: "Starter",
    monthlyPriceUsd: 19,
    annualPriceUsd: 180,
    tagline: "For independent consultants automating payment follow-ups",
    limits: {
      maxActiveInvoices: 50,
      maxCustomers: 50,
      maxReminderRules: 6,
      maxTeamMembers: 1,
      automatedReminders: true,
      csvImport: false,
      csvExport: true,
      advancedReports: false,
      advancedPermissions: false,
      customSenderIdentity: false,
    },
    features: [
      "Up to 50 active invoices & 50 customers",
      "Automated 6-step reminder workflows",
      "Full customer profiles & payment records",
      "Basic AR reports & CSV export",
    ],
  },
  GROWTH: {
    tier: "GROWTH",
    name: "Growth",
    monthlyPriceUsd: 49,
    annualPriceUsd: 468,
    tagline: "For agencies managing recurring multi-currency receivables",
    limits: {
      maxActiveInvoices: 300,
      maxCustomers: 300,
      maxReminderRules: 15,
      maxTeamMembers: 5,
      automatedReminders: true,
      csvImport: true,
      csvExport: true,
      advancedReports: true,
      advancedPermissions: false,
      customSenderIdentity: true,
    },
    features: [
      "Up to 300 active invoices & 5 team members",
      "6-step CSV import & email activity tracking",
      "15 reminder rules & custom sender identity",
      "Advanced AR ageing & PDF reports",
    ],
  },
  TEAM: {
    tier: "TEAM",
    name: "Team",
    monthlyPriceUsd: 99,
    annualPriceUsd: 948,
    tagline: "For B2B service teams needing granular permissions and scale",
    limits: {
      maxActiveInvoices: 10000,
      maxCustomers: 10000,
      maxReminderRules: 50,
      maxTeamMembers: 25,
      automatedReminders: true,
      csvImport: true,
      csvExport: true,
      advancedReports: true,
      advancedPermissions: true,
      customSenderIdentity: true,
    },
    features: [
      "Up to 10,000 active invoices & 25 team members",
      "Advanced 5-tier team permissions",
      "50 reminder rules & priority support",
      "Full integrations & cron automation",
    ],
  },
};

function loadConfiguredPlans(): Record<PlanTier, PlanDefinition> {
  const raw = process.env.PLAN_CONFIG_JSON;
  if (!raw) return DEFAULT_PLANS;
  try {
    const parsed = JSON.parse(raw) as Partial<Record<PlanTier, Partial<PlanDefinition>>>;
    return {
      FREE: { ...DEFAULT_PLANS.FREE, ...parsed.FREE, limits: { ...DEFAULT_PLANS.FREE.limits, ...parsed.FREE?.limits } },
      STARTER: { ...DEFAULT_PLANS.STARTER, ...parsed.STARTER, limits: { ...DEFAULT_PLANS.STARTER.limits, ...parsed.STARTER?.limits } },
      GROWTH: { ...DEFAULT_PLANS.GROWTH, ...parsed.GROWTH, limits: { ...DEFAULT_PLANS.GROWTH.limits, ...parsed.GROWTH?.limits } },
      TEAM: { ...DEFAULT_PLANS.TEAM, ...parsed.TEAM, limits: { ...DEFAULT_PLANS.TEAM.limits, ...parsed.TEAM?.limits } },
    };
  } catch {
    return DEFAULT_PLANS;
  }
}

export const PLANS: Record<PlanTier, PlanDefinition> = loadConfiguredPlans();

export function normalizePlanTier(tier: string): PlanTier {
  if (tier === "SCALE") return "TEAM";
  if (tier === "FREE" || tier === "STARTER" || tier === "GROWTH" || tier === "TEAM") {
    return tier;
  }
  return "FREE";
}

export function getPlanDefinition(tier: string): PlanDefinition {
  return PLANS[normalizePlanTier(tier)];
}

export function getPlanPriceCents(
  tier: string,
  interval: BillingInterval
): number {
  const def = getPlanDefinition(tier);
  return interval === "ANNUAL"
    ? def.annualPriceUsd * 100
    : def.monthlyPriceUsd * 100;
}
