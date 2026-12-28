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
        data: { planTier, subscriptionStatus: "ACTIVE" },
      });
    } else if (orgId && eventType === "subscription.canceled") {
      await prisma.organization.update({
        where: { id: orgId },
        data: { planTier: "FREE", subscriptionStatus: "CANCELED" },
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
    if (orgId) {
      await prisma.organization.update({
        where: { id: orgId },
        data: {
          planTier,
          subscriptionStatus: "ACTIVE",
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
  } else if (event.type === "customer.subscription.deleted") {
    const sub = event.data.object as Stripe.Subscription;
    await prisma.organization.updateMany({
      where: { stripeSubscriptionId: sub.id },
      data: {
        planTier: "FREE",
        subscriptionStatus: "CANCELED",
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
