import { prisma } from "./prisma";

export async function seedDefaultReminderRules(organizationId: string, limit = 6) {
  const existingCount = await prisma.reminderRule.count({
    where: { organizationId },
  });
  if (existingCount > 0) return;

  await prisma.reminderRule.createMany({
    data: [
      {
        organizationId,
        name: "Friendly upcoming reminder",
        triggerType: "BEFORE_DUE",
        offsetDays: 3,
        channel: "EMAIL",
        subjectTemplate: "A friendly reminder: invoice {{invoice_number}} is due soon",
        bodyTemplate:
          "Hello {{customer_name}},\n\nA friendly reminder that invoice {{invoice_number}} for {{invoice_amount}} is due on {{due_date}}.\n\nView your invoice: {{payment_link}}\n\n{{business_signature}}",
        isActive: true,
        sortOrder: 1,
      },
      {
        organizationId,
        name: "Payment due today",
        triggerType: "ON_DUE",
        offsetDays: 0,
        channel: "EMAIL",
        subjectTemplate:
          "Invoice {{invoice_number}} is due today",
        bodyTemplate:
          "Hello {{customer_name}},\n\nInvoice {{invoice_number}} for {{invoice_amount}} is due today.\n\nYou can view the invoice here: {{payment_link}}\n\nThank you,\n{{business_signature}}",
        isActive: true,
        sortOrder: 2,
      },
      {
        organizationId,
        name: "First overdue reminder",
        triggerType: "AFTER_DUE",
        offsetDays: 3,
        channel: "EMAIL",
        subjectTemplate:
          "A polite follow-up on invoice {{invoice_number}}",
        bodyTemplate:
          "Hello {{customer_name}},\n\nOur records show invoice {{invoice_number}} for {{remaining_balance}} was due on {{due_date}}. If payment is already underway, please disregard this note.\n\nInvoice details: {{payment_link}}\n\nKind regards,\n{{business_signature}}",
        isActive: true,
        sortOrder: 3,
      },
      {
        organizationId,
        name: "Second overdue reminder",
        triggerType: "AFTER_DUE",
        offsetDays: 7,
        channel: "EMAIL",
        subjectTemplate:
          "Following up again on invoice {{invoice_number}}",
        bodyTemplate:
          "Hello {{customer_name}},\n\nInvoice {{invoice_number}} still shows a balance of {{remaining_balance}}. Please let us know if you have questions or if anything needs correcting.\n\nInvoice details: {{payment_link}}\n\nKind regards,\n{{business_signature}}",
        isActive: true,
        sortOrder: 4,
      },
      {
        organizationId,
        name: "Third overdue reminder",
        triggerType: "AFTER_DUE",
        offsetDays: 14,
        channel: "EMAIL",
        subjectTemplate:
          "Third reminder: Invoice {{invoice_number}} is 14 days overdue",
        bodyTemplate:
          "Hello {{customer_name}},\n\nInvoice {{invoice_number}} for {{remaining_balance}} is now 14 days past due (originally due {{due_date}}). Please confirm your payment date or reply if anything needs attention.\n\nInvoice details: {{payment_link}}\n\nKind regards,\n{{business_signature}}",
        isActive: true,
        sortOrder: 5,
      },
      {
        organizationId,
        name: "Final polite follow-up",
        triggerType: "AFTER_DUE",
        offsetDays: 30,
        channel: "EMAIL",
        subjectTemplate:
          "Final follow-up regarding invoice {{invoice_number}}",
        bodyTemplate:
          "Hello {{customer_name}},\n\nThis is a final polite follow-up regarding invoice {{invoice_number}}, with a remaining balance of {{remaining_balance}}. If you have already paid, thank you and please disregard this message. Otherwise, please contact us if you need assistance.\n\nInvoice details: {{payment_link}}\n\nKind regards,\n{{business_signature}}",
        isActive: true,
        sortOrder: 6,
      },
    ].slice(0, limit),
  });
}
