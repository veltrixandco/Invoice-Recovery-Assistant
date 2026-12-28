export type ReminderTone = "FRIENDLY" | "PROFESSIONAL" | "POLITE" | "FIRM";

export const SUPPORTED_TEMPLATE_VARIABLES = [
  "{{customer_name}}",
  "{{company_name}}",
  "{{invoice_number}}",
  "{{invoice_amount}}",
  "{{currency}}",
  "{{remaining_balance}}",
  "{{due_date}}",
  "{{days_overdue}}",
  "{{payment_link}}",
  "{{business_signature}}",
] as const;

export interface DefaultTemplatePreset {
  key: string;
  label: string;
  tone: ReminderTone;
  subject: string;
  body: string;
}

export const DEFAULT_REMINDER_TEMPLATES: DefaultTemplatePreset[] = [
  {
    key: "UPCOMING",
    label: "Friendly upcoming reminder",
    tone: "FRIENDLY",
    subject: "Upcoming invoice {{invoice_number}} due {{due_date}} ({{remaining_balance}})",
    body: "Hi {{customer_name}},\n\nJust a friendly heads-up that invoice {{invoice_number}} for {{remaining_balance}} is due on {{due_date}}.\n\nYou can view the invoice or confirm payment here:\n{{payment_link}}\n\n{{business_signature}}",
  },
  {
    key: "DUE_TODAY",
    label: "Payment due today",
    tone: "PROFESSIONAL",
    subject: "Invoice {{invoice_number}} is due today ({{remaining_balance}})",
    body: "Hi {{customer_name}},\n\nThis is a reminder that invoice {{invoice_number}} for {{remaining_balance}} ({{currency}}) is due today ({{due_date}}).\n\nPlease use the link below to confirm payment or share an update:\n{{payment_link}}\n\n{{business_signature}}",
  },
  {
    key: "OVERDUE_1",
    label: "First overdue reminder",
    tone: "POLITE",
    subject: "Follow-up: Invoice {{invoice_number}} ({{remaining_balance}})",
    body: "Hi {{customer_name}},\n\nInvoice {{invoice_number}} for {{remaining_balance}} was due on {{due_date}} ({{days_overdue}} days ago). If payment has already been sent, please disregard this note.\n\nOtherwise, you can update us directly here:\n{{payment_link}}\n\n{{business_signature}}",
  },
  {
    key: "OVERDUE_2",
    label: "Second overdue reminder",
    tone: "PROFESSIONAL",
    subject: "Second reminder: Invoice {{invoice_number}} is {{days_overdue}} days overdue",
    body: "Hi {{customer_name}},\n\nWe are following up on invoice {{invoice_number}} with a remaining balance of {{remaining_balance}}, now {{days_overdue}} days past due.\n\nPlease confirm your expected payment date or flag any question:\n{{payment_link}}\n\n{{business_signature}}",
  },
  {
    key: "FINAL_FOLLOWUP",
    label: "Final polite follow-up",
    tone: "FIRM",
    subject: "Action requested: Invoice {{invoice_number}} ({{remaining_balance}})",
    body: "Hi {{customer_name}},\n\nInvoice {{invoice_number}} for {{remaining_balance}} remains unpaid {{days_overdue}} days after the {{due_date}} due date. Please let us know today when we can expect settlement or if there is an issue to resolve:\n{{payment_link}}\n\n{{business_signature}}",
  },
  {
    key: "PAYMENT_CONFIRMED",
    label: "Payment confirmation",
    tone: "FRIENDLY",
    subject: "Payment received for invoice {{invoice_number}}",
    body: "Hi {{customer_name}},\n\nThank you! We have recorded your payment for invoice {{invoice_number}} ({{invoice_amount}}). Remaining balance is {{remaining_balance}}.\n\n{{business_signature}}",
  },
  {
    key: "PARTIAL_PAYMENT_CONFIRMED",
    label: "Partial payment confirmation",
    tone: "PROFESSIONAL",
    subject: "Partial payment received on invoice {{invoice_number}}",
    body: "Hi {{customer_name}},\n\nThank you for your recent payment on invoice {{invoice_number}} ({{invoice_amount}}). The remaining balance is {{remaining_balance}}, due {{due_date}}.\n\n{{payment_link}}\n\n{{business_signature}}",
  },
  {
    key: "PROMISE_CONFIRMED",
    label: "Payment promise confirmation",
    tone: "POLITE",
    subject: "Payment schedule noted for invoice {{invoice_number}}",
    body: "Hi {{customer_name}},\n\nThank you for confirming your payment schedule for invoice {{invoice_number}} ({{remaining_balance}}). You can review the details anytime:\n{{payment_link}}\n\n{{business_signature}}",
  },
];

export function validateTemplateVariables(text: string): {
  valid: boolean;
  unknownVariables: string[];
} {
  const matches = text.match(/\{\{\s*[a-zA-Z0-9_]+\s*\}\}/g) || [];
  const allowed = new Set<string>(SUPPORTED_TEMPLATE_VARIABLES);
  const legacyAllowed = new Set([
    "{{client_name}}",
    "{{amount_due}}",
    "{{portal_link}}",
    "{{organization_name}}",
  ]);
  const unknown: string[] = [];
  for (const m of matches) {
    const normalized = m.replace(/\s+/g, "").toLowerCase();
    if (!allowed.has(normalized) && !legacyAllowed.has(normalized)) {
      unknown.push(m);
    }
  }
  return { valid: unknown.length === 0, unknownVariables: unknown };
}
