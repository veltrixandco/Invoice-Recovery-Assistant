import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateInvoiceTotals,
  computeBalanceCents,
  computeCurrencySummaries,
  computeDashboardMetrics,
  computeEffectiveStatus,
  getAgingBucket,
} from "../ar";
import { convertCents, formatMoney } from "../currencies";
import {
  buildReminderIdempotencyKey,
  isRuleDueForInvoice,
  isSuppressedEmail,
  renderReminderTemplate,
} from "../reminders";
import { getPlanDefinition, getPlanPriceCents, PAID_TRIAL_DAYS } from "../plans";
import { isWithinSendingWindow } from "../datetime";
import { translate, getLocaleDirection } from "../i18n";
import crypto from "node:crypto";
import { decryptWhatsAppToken, encryptWhatsAppToken, normalizeWhatsAppNumber, verifyMetaWebhook } from "../whatsapp";
import { checkRateLimit } from "../rate-limit";
import { validateAttachmentUpload } from "../upload";
import { validateTemplateVariables } from "../email-templates";
import {
  buildPlatformSenderAddress,
  verifyEmailWebhookSignature,
} from "../email-provider";
import { hasPermission, invoiceAccessWhere } from "../rbac";
import {
  buildOtpAuthUri,
  generateBase32Secret,
  generateTotpCode,
  verifyTotpCode,
} from "../totp";
import { validateReminderTemplate } from "../reminders";
import { hashPassword, verifyPassword, signSessionToken, verifySessionToken } from "../auth";
import { verifyPaddleSignature } from "../billing-provider";

test("computeBalanceCents and computeEffectiveStatus handle partial and overdue invoices", () => {
  const now = new Date("2026-06-15T12:00:00Z");

  const overdueInv = {
    id: "1",
    currency: "USD",
    totalCents: 10000,
    paidCents: 2500,
    dueDate: new Date("2026-06-01T00:00:00Z"),
    status: "SENT",
  };
  assert.equal(computeBalanceCents(overdueInv), 7500);
  assert.equal(computeEffectiveStatus(overdueInv, now), "OVERDUE");

  const partialFutureInv = {
    id: "2",
    currency: "USD",
    totalCents: 10000,
    paidCents: 4000,
    dueDate: new Date("2026-06-25T00:00:00Z"),
    status: "PARTIALLY_PAID",
  };
  assert.equal(computeEffectiveStatus(partialFutureInv, now), "PARTIALLY_PAID");

  const paidInv = {
    id: "3",
    currency: "USD",
    totalCents: 10000,
    paidCents: 10000,
    dueDate: new Date("2026-06-01T00:00:00Z"),
    status: "SENT",
  };
  assert.equal(computeEffectiveStatus(paidInv, now), "PAID");
});

test("getAgingBucket classifies due dates accurately", () => {
  const now = new Date("2026-06-15T00:00:00Z");
  assert.equal(getAgingBucket(new Date("2026-06-20T00:00:00Z"), now), "CURRENT");
  assert.equal(getAgingBucket(new Date("2026-06-01T00:00:00Z"), now), "DAYS_1_30");
  assert.equal(getAgingBucket(new Date("2026-05-01T00:00:00Z"), now), "DAYS_31_60");
  assert.equal(getAgingBucket(new Date("2026-04-01T00:00:00Z"), now), "DAYS_61_90");
  assert.equal(getAgingBucket(new Date("2026-01-01T00:00:00Z"), now), "DAYS_90_PLUS");
});

test("computeDashboardMetrics consolidates multi-currency AR correctly", () => {
  const now = new Date("2026-06-15T00:00:00Z");
  const invoices = [
    {
      id: "1",
      currency: "USD",
      totalCents: 100000, // $1000
      paidCents: 20000,   // $200
      dueDate: new Date("2026-06-01T00:00:00Z"),
      status: "SENT",
    },
    {
      id: "2",
      currency: "EUR",
      totalCents: 50000,  // €500 -> $540 at 1.08
      paidCents: 50000,   // paid
      dueDate: new Date("2026-06-10T00:00:00Z"),
      status: "PAID",
    },
  ];

  const metrics = computeDashboardMetrics(invoices, "USD", now);
  assert.equal(metrics.totalOutstandingCents, 80000);
  assert.equal(metrics.overdueCents, 80000);
  assert.equal(metrics.collectedTotalCents, 20000 + convertCents(50000, "EUR", "USD"));
  assert.equal(metrics.openInvoicesCount, 1);
  assert.equal(metrics.overdueInvoicesCount, 1);
  assert.equal(formatMoney(150000, "USD"), "$1,500.00");
});

test("isRuleDueForInvoice and renderReminderTemplate evaluate triggers and placeholders", () => {
  const dueDate = new Date("2026-06-15T00:00:00Z");
  assert.equal(
    isRuleDueForInvoice(
      { triggerType: "BEFORE_DUE", offsetDays: 3 },
      dueDate,
      new Date("2026-06-12T00:00:00Z")
    ),
    true
  );
  assert.equal(
    isRuleDueForInvoice(
      { triggerType: "BEFORE_DUE", offsetDays: 3 },
      dueDate,
      new Date("2026-06-10T00:00:00Z")
    ),
    false
  );
  assert.equal(
    isRuleDueForInvoice(
      { triggerType: "AFTER_DUE", offsetDays: 7 },
      dueDate,
      new Date("2026-06-22T00:00:00Z")
    ),
    true
  );

  const rendered = renderReminderTemplate(
    "Hello {{client_name}}, invoice {{invoice_number}} is {{amount_due}}",
    {
      clientName: "Sarah",
      companyName: "Acme",
      invoiceNumber: "INV-101",
      amountDue: "$500.00",
      dueDate: "2026-06-15",
      portalLink: "http://localhost:3000/portal/abc",
      organizationName: "Studio",
    }
  );
  assert.equal(rendered, "Hello Sarah, invoice INV-101 is $500.00");
});

test("RBAC enforces 5-tier role permissions and database-level invoice scoping", () => {
  assert.equal(hasPermission("OWNER", "org:delete"), true);
  assert.equal(hasPermission("OWNER", "org:manage_billing"), true);

  assert.equal(hasPermission("ADMIN", "org:manage_team"), true);
  assert.equal(hasPermission("ADMIN", "org:delete"), false);
  assert.equal(hasPermission("ADMIN", "org:manage_billing"), false);

  assert.equal(hasPermission("FINANCE_MANAGER", "payments:record"), true);
  assert.equal(hasPermission("FINANCE_MANAGER", "org:manage_team"), false);

  assert.equal(hasPermission("MEMBER", "notes:add"), true);
  assert.equal(hasPermission("MEMBER", "payments:record"), false);
  assert.equal(hasPermission("MEMBER", "invoices:read_all"), false);

  assert.equal(hasPermission("READ_ONLY", "invoices:read_all"), true);
  assert.equal(hasPermission("READ_ONLY", "payments:record"), false);
  assert.equal(hasPermission("READ_ONLY", "notes:add"), false);

  assert.deepEqual(invoiceAccessWhere("org_1", "user_1", "MEMBER"), {
    organizationId: "org_1",
    assignedToId: "user_1",
  });
  assert.deepEqual(invoiceAccessWhere("org_1", "user_1", "FINANCE_MANAGER"), {
    organizationId: "org_1",
  });
});

test("TOTP MFA generates valid 6-digit codes and rejects invalid codes", () => {
  const secret = generateBase32Secret();
  const now = 1_750_000_000_000;
  const code = generateTotpCode(secret, now);
  assert.match(code, /^\d{6}$/);
  assert.equal(verifyTotpCode(secret, code, now), true);
  assert.equal(verifyTotpCode(secret, "000000", now), code === "000000");
  assert.ok(
    buildOtpAuthUri({ email: "ops@studio.com", secret }).startsWith(
      "otpauth://totp/"
    )
  );
});

test("computeCurrencySummaries keeps USD and EUR totals strictly separate", () => {
  const now = new Date("2026-06-15T00:00:00Z");
  const rangeStart = new Date("2026-06-01T00:00:00Z");
  const summaries = computeCurrencySummaries(
    [
      {
        id: "1",
        clientId: "c1",
        currency: "USD",
        totalCents: 100000,
        paidCents: 0,
        dueDate: new Date("2026-06-10T00:00:00Z"),
        status: "SENT",
      },
      {
        id: "2",
        clientId: "c2",
        currency: "EUR",
        totalCents: 50000,
        paidCents: 10000,
        dueDate: new Date("2026-06-18T00:00:00Z"),
        status: "PARTIALLY_PAID",
      },
    ],
    [
      { amountCents: 10000, currency: "EUR", paidAt: new Date("2026-06-12T00:00:00Z") },
    ],
    rangeStart,
    now,
    now
  );

  assert.equal(summaries.length, 2);
  const usd = summaries.find((s) => s.currency === "USD")!;
  const eur = summaries.find((s) => s.currency === "EUR")!;
  assert.equal(usd.totalOutstandingCents, 100000);
  assert.equal(usd.overdueCents, 100000);
  assert.equal(eur.totalOutstandingCents, 40000);
  assert.equal(eur.dueThisWeekCents, 40000);
  assert.equal(eur.collectedThisMonthCents, 10000);
});

test("calculateInvoiceTotals computes line items, discount clamping, and tax accurately", () => {
  const calc = calculateInvoiceTotals(
    [
      { description: "Design", quantity: 2, unitPriceCents: 50000 },
      { description: "Dev", quantity: 1.5, unitPriceCents: 100000 },
    ],
    20000,
    15000
  );
  assert.equal(calc.subtotalCents, 250000);
  assert.equal(calc.discountCents, 20000);
  assert.equal(calc.taxCents, 15000);
  assert.equal(calc.totalCents, 245000);
});

test("isSuppressedEmail and buildReminderIdempotencyKey enforce stop conditions and deduplication", () => {
  assert.equal(
    isSuppressedEmail("OptOut@Client.com", "bounce@a.com, optout@client.com"),
    true
  );
  assert.equal(
    isSuppressedEmail("active@client.com", "bounce@a.com, optout@client.com"),
    false
  );
  assert.equal(
    buildReminderIdempotencyKey("inv_123", "rule_456"),
    "rem:inv_123:rule_456"
  );
});

test("Plans, timezone sending window, and i18n helpers work as expected", () => {
  assert.equal(PAID_TRIAL_DAYS, 7);
  assert.equal(getPlanDefinition("FREE").monthlyPriceUsd, 0);
  assert.equal(getPlanDefinition("STARTER").monthlyPriceUsd, 19);
  assert.equal(getPlanDefinition("GROWTH").monthlyPriceUsd, 49);
  assert.equal(getPlanDefinition("TEAM").monthlyPriceUsd, 99);
  assert.equal(getPlanDefinition("FREE").limits.maxReminderRules, 3);
  assert.equal(getPlanDefinition("TEAM").tier, "TEAM");
  assert.equal(getPlanPriceCents("STARTER", "ANNUAL"), 18000);
  assert.equal(getPlanPriceCents("GROWTH", "ANNUAL"), 46800);
  assert.equal(getPlanPriceCents("TEAM", "ANNUAL"), 94800);

  // Monday 14:00 UTC -> 10:00 AM EDT in America/New_York (inside 9..18 window)
  const monAfternoonUtc = new Date("2026-06-15T14:00:00Z");
  assert.equal(
    isWithinSendingWindow({
      now: monAfternoonUtc,
      timeZone: "America/New_York",
      workingDays: "MON,TUE,WED,THU,FRI",
      sendingHoursStart: 9,
      sendingHoursEnd: 18,
      weekendBehavior: "SKIP",
    }),
    true
  );

  // Sunday -> skipped when weekendBehavior === SKIP
  const sundayUtc = new Date("2026-06-14T14:00:00Z");
  assert.equal(
    isWithinSendingWindow({
      now: sundayUtc,
      timeZone: "UTC",
      workingDays: "MON,TUE,WED,THU,FRI",
      sendingHoursStart: 9,
      sendingHoursEnd: 18,
      weekendBehavior: "SKIP",
    }),
    false
  );

  assert.equal(getLocaleDirection("ar"), "rtl");
  assert.equal(translate("es", "invoicesTitle"), "Facturas");
});

test("Rate limiter and attachment upload validation enforce security bounds", () => {
  const key = `test-rl-${Date.now()}`;
  assert.equal(checkRateLimit(key, 2, 60_000).allowed, true);
  assert.equal(checkRateLimit(key, 2, 60_000).allowed, true);
  assert.equal(checkRateLimit(key, 2, 60_000).allowed, false);

  assert.equal(
    validateAttachmentUpload({
      fileName: "invoice.pdf",
      mimeType: "application/pdf",
      byteSize: 50_000,
    }).valid,
    true
  );
  assert.equal(
    validateAttachmentUpload({
      fileName: "script.exe",
      mimeType: "application/x-msdownload",
      byteSize: 1000,
    }).valid,
    false
  );
  assert.equal(
    validateAttachmentUpload({
      fileName: "huge.pdf",
      mimeType: "application/pdf",
      byteSize: 2_000_000,
    }).valid,
    false
  );
});

test("Email template validation, platform sender identity, and webhook HMAC verification work", () => {
  assert.equal(
    validateTemplateVariables("Hi {{customer_name}}, balance {{remaining_balance}}").valid,
    true
  );
  assert.equal(
    validateTemplateVariables("Hi {{unknown_var}}").valid,
    false
  );

  const sender = buildPlatformSenderAddress("Northstar Studio");
  assert.ok(sender.fromAddress.includes("via Invoice Recovery"));

  const payload = JSON.stringify({ event: "BOUNCED" });
  const secret = "whsec_test_123";
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  assert.equal(verifyEmailWebhookSignature(payload, sig, secret), true);
  assert.equal(verifyEmailWebhookSignature(payload, "deadbeef", secret), false);
});

test("authentication password hashing and session tokens round-trip securely", async () => {
  const hash = await hashPassword("correct horse battery staple");
  assert.notEqual(hash, "correct horse battery staple");
  assert.equal(await verifyPassword("correct horse battery staple", hash), true);
  assert.equal(await verifyPassword("wrong password", hash), false);
  const token = await signSessionToken({ userId: "u1", organizationId: "orgA", role: "OWNER" });
  assert.deepEqual(await verifySessionToken(token), {
    userId: "u1", organizationId: "orgA", role: "OWNER", sessionVersion: 1,
  });
  assert.equal(await verifySessionToken(`${token}tampered`), null);
});

test("email template variables are allowlisted and inserted values are escaped", () => {
  assert.equal(validateReminderTemplate("Invoice {{invoice_number}} for {{remaining_balance}}"), true);
  assert.equal(validateReminderTemplate("Hello {{customer_email_password}}"), false);
  assert.equal(validateReminderTemplate("Hello {{customer_name"), false);
  assert.equal(renderReminderTemplate("Hi {{customer_name}}", {
    clientName: "<img src=x>", companyName: "Acme", invoiceNumber: "1", amountDue: "$2",
    dueDate: "2026-01-01", portalLink: "https://example.test", organizationName: "Studio",
  }), "Hi &lt;img src=x&gt;");
});

test("Paddle webhook signatures accept the authentic payload and reject edits", () => {
  const secret = "test-webhook-secret";
  const timestamp = "1760000000";
  const body = '{"event_id":"evt_1"}';
  const h1 = crypto.createHmac("sha256", secret).update(`${timestamp}:${body}`).digest("hex");
  assert.equal(verifyPaddleSignature(body, `ts=${timestamp};h1=${h1}`, secret), true);
  assert.equal(verifyPaddleSignature(`${body} `, `ts=${timestamp};h1=${h1}`, secret), false);
  assert.equal(verifyPaddleSignature(body, "malformed", secret), false);
});

test("invoice balances and reminders stop for paid and disputed invoices", () => {
  const now = new Date("2026-06-15T12:00:00Z");
  const base = { id: "x", currency: "USD", totalCents: 10000, paidCents: 10000, dueDate: new Date("2026-06-01"), status: "SENT" };
  assert.equal(computeBalanceCents(base), 0);
  assert.equal(computeEffectiveStatus(base, now), "PAID");
  assert.equal(computeEffectiveStatus({ ...base, paidCents: 0, status: "DISPUTED" }, now), "DISPUTED");
  assert.equal(buildReminderIdempotencyKey("invA", "rule1"), buildReminderIdempotencyKey("invA", "rule1"));
});

test("tenant and read-only permissions constrain finance operations", () => {
  assert.deepEqual(invoiceAccessWhere("orgA", "userA", "OWNER"), { organizationId: "orgA" });
  assert.deepEqual(invoiceAccessWhere("orgA", "userA", "MEMBER"), { organizationId: "orgA", assignedToId: "userA" });
  assert.equal(hasPermission("READ_ONLY", "invoices:write"), false);
  assert.equal(hasPermission("READ_ONLY", "payments:record"), false);
  assert.equal(hasPermission("MEMBER", "org:manage_team"), false);
});

test("WhatsApp credentials encrypt at rest and Meta webhooks require a valid HMAC", () => {
  const previous = process.env.WHATSAPP_TOKEN_ENCRYPTION_KEY;
  process.env.WHATSAPP_TOKEN_ENCRYPTION_KEY = "unit-test-key-that-is-at-least-32-characters";
  try {
    const token = "EAAB-meta-secret-token";
    const encrypted = encryptWhatsAppToken(token);
    assert.notEqual(encrypted, token);
    assert.equal(decryptWhatsAppToken(encrypted), token);
    const secret = "meta-app-secret";
    const body = '{"object":"whatsapp_business_account"}';
    const signature = `sha256=${crypto.createHmac("sha256", secret).update(body).digest("hex")}`;
    assert.equal(verifyMetaWebhook(body, signature, secret), true);
    assert.equal(verifyMetaWebhook(`${body} `, signature, secret), false);
    assert.equal(normalizeWhatsAppNumber("+1 (555) 010-1234"), "15550101234");
  } finally {
    if (previous === undefined) delete process.env.WHATSAPP_TOKEN_ENCRYPTION_KEY;
    else process.env.WHATSAPP_TOKEN_ENCRYPTION_KEY = previous;
  }
});
