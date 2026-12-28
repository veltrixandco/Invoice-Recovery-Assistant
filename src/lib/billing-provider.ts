import crypto from "crypto";
import Stripe from "stripe";
import { BillingInterval, PlanTier } from "./plans";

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
    process.env.STRIPE_PRICE_GROWTH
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
      STARTER: process.env.STRIPE_PRICE_STARTER,
      GROWTH: process.env.STRIPE_PRICE_GROWTH,
      TEAM: process.env.STRIPE_PRICE_TEAM,
    };
    const priceId = priceEnvMap[params.planTier];
    if (priceId) {
      const stripe = new Stripe(stripeKey);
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
