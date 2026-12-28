import crypto from "crypto";
import Stripe from "stripe";
import { BillingInterval, getPlanPriceCents, PlanTier } from "./plans";

export type BillingProviderName = "SANDBOX" | "PADDLE" | "STRIPE";

export interface CheckoutResult {
  provider: BillingProviderName;
  mode: "REDIRECT" | "SANDBOX_DIRECT";
  checkoutUrl?: string;
}

export interface ParsedWebhookEvent {
  externalEventId: string;
  eventType:
    | "SUBSCRIPTION_ACTIVATED"
    | "SUBSCRIPTION_PAST_DUE"
    | "SUBSCRIPTION_CANCELED"
    | "IGNORED";
  organizationId?: string;
  planTier?: PlanTier;
  billingInterval?: BillingInterval;
  customerId?: string;
  subscriptionId?: string;
}

export function detectActiveBillingProvider(): BillingProviderName {
  if (process.env.PADDLE_API_KEY && process.env.PADDLE_WEBHOOK_SECRET) {
    return "PADDLE";
  }
  if (
    process.env.STRIPE_SECRET_KEY &&
    process.env.STRIPE_PRICE_STARTER &&
    process.env.STRIPE_PRICE_GROWTH &&
    process.env.STRIPE_PRICE_TEAM
  ) {
    return "STRIPE";
  }
  return "SANDBOX";
}

export function verifyPaddleSignature(
  rawBody: string,
  signatureHeader: string,
  secret: string
): boolean {
  // Paddle-Signature format: ts=1671552777;h1=<hex>
  const parts = Object.fromEntries(
    signatureHeader.split(";").map((kv) => kv.split("="))
  );
  if (!parts.ts || !parts.h1) return false;
  const signedPayload = `${parts.ts}:${rawBody}`;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(signedPayload)
    .digest("hex");
  try {
    return crypto.timingSafeEqual(
      Buffer.from(expected, "hex"),
      Buffer.from(parts.h1, "hex")
    );
  } catch {
    return false;
  }
}

export async function createProviderCheckout(params: {
  provider: BillingProviderName;
  organizationId: string;
  userEmail: string;
  planTier: PlanTier;
  billingInterval: BillingInterval;
}): Promise<CheckoutResult> {
  if (params.provider === "STRIPE" && params.planTier !== "FREE") {
    const stripeKey = process.env.STRIPE_SECRET_KEY!;
    const priceEnvMap: Record<string, string | undefined> = {
      STARTER: params.billingInterval === "ANNUAL" ? process.env.STRIPE_PRICE_STARTER_ANNUAL : process.env.STRIPE_PRICE_STARTER,
      GROWTH: params.billingInterval === "ANNUAL" ? process.env.STRIPE_PRICE_GROWTH_ANNUAL : process.env.STRIPE_PRICE_GROWTH,
      TEAM: params.billingInterval === "ANNUAL" ? process.env.STRIPE_PRICE_TEAM_ANNUAL : process.env.STRIPE_PRICE_TEAM,
    };
    const priceId = priceEnvMap[params.planTier];
    if (priceId) {
      const stripe = new Stripe(stripeKey);
      await assertStripePriceMatchesPlan(stripe, priceId, params.planTier, params.billingInterval);
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
      const session = await stripe.checkout.sessions.create({
        mode: "subscription",
        line_items: [{ price: priceId, quantity: 1 }],
        customer_email: params.userEmail,
        metadata: {
          organizationId: params.organizationId,
          planTier: params.planTier,
          billingInterval: params.billingInterval,
        },
        subscription_data: {
          metadata: {
            organizationId: params.organizationId,
            planTier: params.planTier,
            billingInterval: params.billingInterval,
          },
        },
        success_url: `${appUrl}/settings?billing=success`,
        cancel_url: `${appUrl}/settings?billing=canceled`,
      });
      return {
        provider: "STRIPE",
        mode: "REDIRECT",
        checkoutUrl: session.url || undefined,
      };
    }
  }

  return {
    provider: params.provider,
    mode: "SANDBOX_DIRECT",
  };
}

function getStripePriceId(tier: PlanTier, interval: BillingInterval) {
  if (tier === "FREE") return null;
  const key = `STRIPE_PRICE_${tier}${interval === "ANNUAL" ? "_ANNUAL" : ""}`;
  return process.env[key] || null;
}

async function assertStripePriceMatchesPlan(
  stripe: Stripe,
  priceId: string,
  tier: PlanTier,
  interval: BillingInterval
) {
  const price = await stripe.prices.retrieve(priceId);
  const expectedInterval = interval === "ANNUAL" ? "year" : "month";
  if (
    !price.active ||
    price.currency !== "usd" ||
    price.unit_amount !== getPlanPriceCents(tier, interval) ||
    price.recurring?.interval !== expectedInterval ||
    price.recurring.interval_count !== 1
  ) {
    throw new Error(`Configured Stripe price does not match the published ${tier} ${interval.toLowerCase()} price`);
  }
}

export async function updateStripeSubscription(params: {
  subscriptionId: string;
  organizationId: string;
  planTier: PlanTier;
  billingInterval: BillingInterval;
}) {
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const priceId = getStripePriceId(params.planTier, params.billingInterval);
  if (!stripeKey || !priceId) throw new Error("Stripe price is not configured for this plan and billing interval");
  const stripe = new Stripe(stripeKey);
  await assertStripePriceMatchesPlan(stripe, priceId, params.planTier, params.billingInterval);
  const existing = await stripe.subscriptions.retrieve(params.subscriptionId);
  const item = existing.items.data[0];
  if (!item) throw new Error("Stripe subscription has no billable item");
  const updated = await stripe.subscriptions.update(params.subscriptionId, {
    items: [{ id: item.id, price: priceId }],
    proration_behavior: "none",
    cancel_at_period_end: false,
    metadata: {
      organizationId: params.organizationId,
      planTier: params.planTier,
      billingInterval: params.billingInterval,
    },
  });
  return {
    currentPeriodEnd: updated.items.data[0]?.current_period_end
      ? new Date(updated.items.data[0].current_period_end * 1000)
      : null,
  };
}

export async function scheduleStripeCancellation(subscriptionId: string) {
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) throw new Error("Stripe is not configured");
  const stripe = new Stripe(stripeKey);
  const updated = await stripe.subscriptions.update(subscriptionId, {
    cancel_at_period_end: true,
  });
  return updated.cancel_at
    ? new Date(updated.cancel_at * 1000)
    : updated.items.data[0]?.current_period_end
      ? new Date(updated.items.data[0].current_period_end * 1000)
      : null;
}
