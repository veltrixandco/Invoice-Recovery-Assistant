import { prisma } from "./prisma";

export type NotificationCategory =
  | "INVOICE_DUE_SOON"
  | "INVOICE_OVERDUE"
  | "PAYMENT_RECORDED"
  | "REMINDER_SENT"
  | "EMAIL_FAILED"
  | "PAYMENT_PROMISE"
  | "SEQUENCE_PAUSED"
  | "IMPORT_COMPLETED"
  | "IMPORT_FAILED"
  | "TEAM_INVITATION";

const CATEGORY_TO_PREF: Record<
  NotificationCategory,
  | "invoiceDueSoon"
  | "invoiceOverdue"
  | "paymentRecorded"
  | "reminderSent"
  | "emailFailed"
  | "paymentPromise"
  | "sequencePaused"
  | "importCompleted"
  | "importFailed"
  | "teamInvitation"
> = {
  INVOICE_DUE_SOON: "invoiceDueSoon",
  INVOICE_OVERDUE: "invoiceOverdue",
  PAYMENT_RECORDED: "paymentRecorded",
  REMINDER_SENT: "reminderSent",
  EMAIL_FAILED: "emailFailed",
  PAYMENT_PROMISE: "paymentPromise",
  SEQUENCE_PAUSED: "sequencePaused",
  IMPORT_COMPLETED: "importCompleted",
  IMPORT_FAILED: "importFailed",
  TEAM_INVITATION: "teamInvitation",
};

export async function createOrgNotification(params: {
  organizationId: string;
  userId?: string | null;
  category: NotificationCategory;
  title: string;
  message: string;
  link?: string | null;
}) {
  try {
    if (params.userId) {
      const pref = await prisma.notificationPreference.findUnique({
        where: { userId: params.userId },
      });
      const field = CATEGORY_TO_PREF[params.category];
      if (pref && pref[field] === false) {
        return null;
      }
    }

    return await prisma.notification.create({
      data: {
        organizationId: params.organizationId,
        userId: params.userId ?? null,
        category: params.category,
        title: params.title,
        message: params.message,
        link: params.link ?? null,
      },
    });
  } catch {
    return null;
  }
}
