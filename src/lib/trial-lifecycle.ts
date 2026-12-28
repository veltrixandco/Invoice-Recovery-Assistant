import { prisma } from "./prisma";
import { dispatchViaProvider } from "./email-provider";

const DAY_MS = 86_400_000;

function isUniqueConflict(error: unknown) {
  return Boolean(
    error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2002"
  );
}

export async function runTrialLifecycle(now = new Date()) {
  const trials = await prisma.organization.findMany({
    where: {
      OR: [
        {
          subscriptionStatus: "TRIALING",
          planTier: { in: ["STARTER", "GROWTH", "TEAM"] },
          trialEndsAt: { not: null },
        },
        { cancelAtPeriodEnd: true, currentPeriodEnd: { not: null } },
      ],
    },
    select: {
      id: true,
      name: true,
      planTier: true,
      trialEndsAt: true,
      cancelAtPeriodEnd: true,
      currentPeriodEnd: true,
    },
  });

  let expired = 0;
  let canceled = 0;
  let notified = 0;
  for (const trial of trials) {
    if (trial.cancelAtPeriodEnd && trial.currentPeriodEnd && trial.currentPeriodEnd <= now) {
      const eventId = `subscription-canceled:${trial.id}:${trial.currentPeriodEnd.toISOString()}`;
      try {
        const didCancel = await prisma.$transaction(async (tx) => {
          const changed = await tx.organization.updateMany({
            where: {
              id: trial.id,
              cancelAtPeriodEnd: true,
              currentPeriodEnd: trial.currentPeriodEnd,
            },
            data: {
              planTier: "FREE",
              subscriptionStatus: "CANCELED",
              cancelAtPeriodEnd: false,
              currentPeriodEnd: null,
            },
          });
          if (!changed.count) return false;
          await tx.billingEvent.create({
            data: {
              provider: "INTERNAL",
              externalEventId: eventId,
              eventType: "SUBSCRIPTION_CANCELED",
              organizationId: trial.id,
            },
          });
          await tx.notification.create({
            data: {
              organizationId: trial.id,
              category: "SUBSCRIPTION_CANCELED",
              title: `${trial.name} subscription ended`,
              message: `Your paid subscription ended. Your workspace is now on the permanent Free plan.`,
              link: "/settings",
            },
          });
          return true;
        });
        if (didCancel) canceled += 1;
      } catch (error) {
        if (!isUniqueConflict(error)) throw error;
      }
      continue;
    }

    if (trial.cancelAtPeriodEnd) continue;
    const endsAt = trial.trialEndsAt;
    if (!endsAt) continue;
    const eventDate = endsAt.toISOString();

    if (endsAt <= now) {
      const eventId = `trial-expired:${trial.id}:${eventDate}`;
      let didExpire = false;
      try {
        didExpire = await prisma.$transaction(async (tx) => {
          const changed = await tx.organization.updateMany({
            where: {
              id: trial.id,
              subscriptionStatus: "TRIALING",
              trialEndsAt: endsAt,
            },
            data: {
              planTier: "FREE",
              subscriptionStatus: "EXPIRED",
              currentPeriodEnd: null,
            },
          });
          if (!changed.count) return false;
          await tx.billingEvent.create({
            data: {
              provider: "INTERNAL",
              externalEventId: eventId,
              eventType: "TRIAL_EXPIRED",
              organizationId: trial.id,
            },
          });
          await tx.notification.create({
            data: {
              organizationId: trial.id,
              category: "TRIAL_EXPIRED",
              title: `${trial.name} trial ended`,
              message: `Your ${trial.planTier} trial ended. Your workspace is now on the permanent Free plan. No payment was taken.`,
              link: "/settings",
            },
          });
          return true;
        });
      } catch (error) {
        if (!isUniqueConflict(error)) throw error;
      }
      if (didExpire) expired += 1;
      continue;
    }

    const daysLeft = Math.ceil((endsAt.getTime() - now.getTime()) / DAY_MS);
    const reminderWindow = daysLeft <= 1 ? 1 : daysLeft <= 3 ? 3 : null;
    if (reminderWindow === null) continue;

    const eventId = `trial-reminder:${trial.id}:${eventDate}:${reminderWindow}d`;
    let claimed = false;
    try {
      claimed = await prisma.$transaction(async (tx) => {
        await tx.billingEvent.create({
          data: {
            provider: "INTERNAL",
            externalEventId: eventId,
            eventType: "TRIAL_EXPIRING",
            organizationId: trial.id,
          },
        });
        await tx.notification.create({
          data: {
            organizationId: trial.id,
            category: "TRIAL_EXPIRING",
            title: `${trial.planTier} trial ends in ${reminderWindow} day${reminderWindow === 1 ? "" : "s"}`,
            message: `Your ${trial.planTier} trial ends ${endsAt.toISOString().slice(0, 10)}. You will not be charged automatically; choose a paid checkout to continue this plan. Otherwise your workspace returns to Free.`,
            link: "/settings",
          },
        });
        return true;
      });
    } catch (error) {
      if (!isUniqueConflict(error)) throw error;
    }
    if (!claimed) continue;
    notified += 1;

    const owner = await prisma.membership.findFirst({
      where: { organizationId: trial.id, role: "OWNER" },
      orderBy: { createdAt: "asc" },
      select: { user: { select: { email: true, name: true } } },
    });
    if (owner) {
      await dispatchViaProvider({
        to: owner.user.email,
        orgName: trial.name,
        subject: `${trial.planTier} trial ends in ${reminderWindow} day${reminderWindow === 1 ? "" : "s"}`,
        text: `Hi ${owner.user.name},\n\nYour ${trial.planTier} trial for ${trial.name} ends on ${endsAt.toISOString().slice(0, 10)}. You will not be charged automatically. Choose a paid checkout in Billing if you want to continue this plan; otherwise your workspace moves to the permanent Free plan.\n\nManage billing: ${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/settings`,
      });
    }
  }
  return { checked: trials.length, expired, canceled, notified };
}
