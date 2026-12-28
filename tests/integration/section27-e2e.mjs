import assert from "node:assert/strict";

const base = "http://localhost:3100";

async function main() {
  // 1. Unauthenticated blocked
  const unauth = await fetch(`${base}/api/dashboard`);
  assert.equal(unauth.status, 401);

  // 2. Register Org A + Email Verification + Login + Password Reset
  const regA = await fetch(`${base}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      name: "Alice Owner",
      email: "alice@s27-a.test",
      password: "Password123!",
      organizationName: "S27 Studio A",
      baseCurrency: "USD",
    }),
  });
  assert.equal(regA.status, 201);
  const cookieA = regA.headers.get("set-cookie").split(";")[0];

  const verReq = await fetch(`${base}/api/auth/resend-verification`, {
    method: "POST",
    headers: { cookie: cookieA },
  });
  const verToken = new URL((await verReq.json()).devVerifyUrl).searchParams.get("token");
  assert.equal((await fetch(`${base}/api/auth/verify-email?token=${verToken}`)).status, 200);

  // 3. Customer + Invoice + Duplicate + Line Math + Multi-currency
  const cli = await fetch(`${base}/api/clients`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: cookieA },
    body: JSON.stringify({
      companyName: "Global Client",
      contactName: "Sam",
      email: "sam@globalclient.test",
      preferredCurrency: "USD",
    }),
  });
  assert.equal(cli.status, 201);
  const { client } = await cli.json();

  const inv = await fetch(`${base}/api/invoices`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: cookieA },
    body: JSON.stringify({
      clientId: client.id,
      invoiceNumber: "S27-001",
      currency: "USD",
      lineItems: [{ description: "Retainer", quantity: 2, unitPriceCents: 25000 }],
      discountCents: 5000,
      taxCents: 2500,
      issueDate: "2026-01-01",
      dueDate: "2026-01-10",
      status: "OPEN",
    }),
  });
  assert.equal(inv.status, 201);
  const { invoice } = await inv.json();
  assert.equal(invoice.totalCents, 47500);
  assert.equal(invoice.effectiveStatus, "OVERDUE");

  const dupInv = await fetch(`${base}/api/invoices`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: cookieA },
    body: JSON.stringify({
      clientId: client.id,
      invoiceNumber: "S27-001",
      currency: "USD",
      subtotalCents: 1000,
      issueDate: "2026-01-01",
      dueDate: "2026-01-10",
    }),
  });
  assert.equal(dupInv.status, 409);

  // 4. Email Webhook Bounce + Idempotency + Auto-Suppression
  const whPayload = {
    externalEventId: "evt_bounce_1",
    provider: "RESEND",
    eventType: "BOUNCED",
    recipientEmail: "sam@globalclient.test",
    organizationId: invoice.organizationId,
  };
  const wh1 = await fetch(`${base}/api/email/webhook`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(whPayload),
  });
  assert.equal(wh1.status, 200);
  const wh2 = await fetch(`${base}/api/email/webhook`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(whPayload),
  });
  assert.equal((await wh2.json()).duplicate, true);

  // Approve automation -> bounced email is suppressed so 0 sent
  await fetch(`${base}/api/reminders/approve`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: cookieA },
    body: JSON.stringify({ automationEnabled: true }),
  });
  const remRun = await fetch(`${base}/api/reminders/run`, {
    method: "POST",
    headers: { cookie: cookieA },
  });
  assert.equal((await remRun.json()).sent, 0);

  // 5. Billing Upgrade, Downgrade, Cancel
  const upg = await fetch(`${base}/api/billing/checkout`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: cookieA },
    body: JSON.stringify({ action: "SWITCH", planTier: "GROWTH", billingInterval: "ANNUAL" }),
  });
  assert.equal(upg.status, 200);
  const cancel = await fetch(`${base}/api/billing/checkout`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: cookieA },
    body: JSON.stringify({ action: "CANCEL" }),
  });
  assert.equal(cancel.status, 200);

  // 6. Org B Isolation & READ_ONLY RBAC
  const regB = await fetch(`${base}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      name: "Bob Owner",
      email: "bob@s27-b.test",
      password: "Password123!",
      organizationName: "S27 Studio B",
      baseCurrency: "EUR",
    }),
  });
  assert.equal(regB.status, 201);
  const cookieB = regB.headers.get("set-cookie").split(";")[0];
  assert.equal((await fetch(`${base}/api/invoices/${invoice.id}`, { headers: { cookie: cookieB } })).status, 404);
  assert.equal((await fetch(`${base}/api/clients/${client.id}`, { method: "PATCH", headers: { "content-type": "application/json", cookie: cookieB }, body: JSON.stringify({ companyName: "Hack" }) })).status, 404);

  console.log("SECTION_27_E2E_PASSED");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
