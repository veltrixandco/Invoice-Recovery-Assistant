import { NextResponse } from "next/server";
import Stripe from "stripe";
import { verifyPaddleSignature } from "@/lib/billing-provider";
import { normalizePlanTier } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { jsonError } from "@/lib/api-utils";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const stripeSig = request.headers.get("stripe-signature");
  const paddleSig = request.headers.get("paddle-signature");

  // 1. Paddle Merchant of Record Webhook
  if (paddleSig) {
    const paddleSecret = process.env.PADDLE_WEBHOOK_SECRET;
    if (!paddleSecret) return jsonError("Paddle webhook secret not configured", 501);
    if (!verifyPaddleSignature(rawBody, paddleSig, paddleSecret)) {
      return jsonError("Invalid Paddle webhook signature", 400);
    }

    const payload = JSON.parse(rawBody);
    const eventId = String(payload.event_id || "");
    const eventType = String(payload.event_type || "");
    if (!eventId) return jsonError("Missing event_id", 400);

    const existing = await prisma.billingEvent.findUnique({
      where: { externalEventId: eventId },
    });
    if (existing) {
      return NextResponse.json({ received: true, duplicate: true });
    }

    const orgId = payload.data?.custom_data?.organizationId as string | undefined;
    if (orgId && eventType === "subscription.activated") {
      const planTier = normalizePlanTier(
        String(payload.data?.custom_data?.planTier || "STARTER")
      );
      await prisma.organization.update({
        where: { id: orgId },
        data: { planTier, subscriptionStatus: "ACTIVE", cancelAtPeriodEnd: false },
      });
    } else if (orgId && eventType === "subscription.canceled") {
      await prisma.organization.update({
        where: { id: orgId },
        data: { planTier: "FREE", subscriptionStatus: "CANCELED", cancelAtPeriodEnd: false },
      });
    }

    await prisma.billingEvent.create({
      data: {
        provider: "PADDLE",
        externalEventId: eventId,
        eventType,
        organizationId: orgId ?? null,
      },
    });

    return NextResponse.json({ received: true });
  }

  // 2. Stripe Webhook
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripeKey || !webhookSecret || !stripeSig) {
    return jsonError("Billing webhook is not configured", 501);
  }

  const stripe = new Stripe(stripeKey);
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, stripeSig, webhookSecret);
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Invalid webhook signature",
      400
    );
  }

  const existing = await prisma.billingEvent.findUnique({
    where: { externalEventId: event.id },
  });
  if (existing) {
    return NextResponse.json({ received: true, duplicate: true });
  }

  let orgId: string | undefined;
  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    orgId = session.metadata?.organizationId;
    const planTier = normalizePlanTier(session.metadata?.planTier || "STARTER");
    const subscription = typeof session.subscription === "string"
      ? await stripe.subscriptions.retrieve(session.subscription)
      : null;
    if (orgId) {
      await prisma.organization.update({
        where: { id: orgId },
        data: {
          planTier: subscription?.status === "active" || subscription?.status === "trialing" ? planTier : "FREE",
          subscriptionStatus: subscription?.status === "trialing" ? "TRIALING" : subscription?.status === "active" ? "ACTIVE" : "PAST_DUE",
          trialStartedAt: subscription?.status === "trialing" ? new Date() : null,
          trialEndsAt: subscription?.status === "trialing" && subscription.trial_end
            ? new Date(subscription.trial_end * 1000)
            : null,
          currentPeriodEnd: subscription?.items.data[0]?.current_period_end
            ? new Date(subscription.items.data[0].current_period_end * 1000)
            : null,
          cancelAtPeriodEnd: subscription?.cancel_at_period_end ?? false,
          stripeCustomerId:
            typeof session.customer === "string" ? session.customer : null,
          stripeSubscriptionId:
            typeof session.subscription === "string"
              ? session.subscription
              : null,
        },
      });
    }
  } else if (event.type === "invoice.payment_failed") {
    const inv = event.data.object as Stripe.Invoice;
    if (typeof inv.customer === "string") {
      await prisma.organization.updateMany({
        where: { stripeCustomerId: inv.customer },
        data: { subscriptionStatus: "PAST_DUE" },
      });
    }
  } else if (event.type === "customer.subscription.updated") {
    const sub = event.data.object as Stripe.Subscription;
    const planTier = sub.metadata.planTier
      ? normalizePlanTier(sub.metadata.planTier)
      : undefined;
    await prisma.organization.updateMany({
      where: { stripeSubscriptionId: sub.id },
      data: {
        ...(planTier ? { planTier: sub.status === "canceled" ? "FREE" : planTier } : {}),
        ...(sub.metadata.billingInterval ? { billingInterval: sub.metadata.billingInterval === "ANNUAL" ? "ANNUAL" : "MONTHLY" } : {}),
        subscriptionStatus: sub.status === "trialing" ? "TRIALING" : sub.status === "active" ? "ACTIVE" : sub.status === "canceled" ? "CANCELED" : "PAST_DUE",
        cancelAtPeriodEnd: sub.cancel_at_period_end,
        currentPeriodEnd: sub.items.data[0]?.current_period_end
          ? new Date(sub.items.data[0].current_period_end * 1000)
          : null,
      },
    });
  } else if (event.type === "customer.subscription.deleted") {
    const sub = event.data.object as Stripe.Subscription;
    await prisma.organization.updateMany({
      where: { stripeSubscriptionId: sub.id },
      data: {
        planTier: "FREE",
        subscriptionStatus: "CANCELED",
        cancelAtPeriodEnd: false,
        currentPeriodEnd: null,
      },
    });
  }

  await prisma.billingEvent.create({
    data: {
      provider: "STRIPE",
      externalEventId: event.id,
      eventType: event.type,
      organizationId: orgId ?? null,
    },
  });

  return NextResponse.json({ received: true });
}
