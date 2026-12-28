# WhatsApp Business Platform architecture — Phase 1

## Scope and phase boundary

Phase 1 defines storage, ownership boundaries, rollout checks, and a tenant-safe schema migration. It does not activate a WhatsApp connection or dispatch messages. The Phase 2 connector must remain behind a disabled feature flag until the Meta app is configured, the flow is updated to the current Embedded Signup version, and an authorized Meta test business number passes the acceptance checks below.

The repository currently has two different PostgreSQL schema tracks: the Prisma app schema uses text/CUID identifiers and Prisma-managed names, while the Supabase baseline uses UUID identifiers and snake_case tables. The new SQL migration extends only the Supabase baseline. It must not be applied to the Prisma-managed application database as-is. Before Phase 2 uses these tables from the app, reconcile the schema tracks and select one migration/ORM source of truth. It does not replace existing email reminder tables or change their delivery path.

## Provider-independent architecture

```text
Reminder scheduler
  -> channel policy and consent gate
  -> tenant-scoped messaging outbox (idempotency key)
  -> provider adapter (email or WhatsApp Cloud API)
  -> provider response updates outbox
  -> signed webhook -> durable, deduplicated delivery event -> status reconciliation
  -> audit log and usage/cost record
```

- Scheduling, invoice eligibility, partial balance calculation, pause handling, and idempotency belong to a shared messaging orchestration layer.
- Email and WhatsApp adapters own separate configuration and credentials. The scheduler receives a provider interface and never reads provider secrets.
- One outbound message row is the common lifecycle record. Existing `reminder_executions` remain the email compatibility surface during migration. A Phase 2 adapter can dual-write until email history reads move safely.
- `integrations` stores only provider identity and health metadata. Encrypted secrets live in `integration_credentials`, are decrypted only on the server, and are never returned to browsers or logs.
- `outbound_messages` is the transactional outbox. A unique tenant idempotency key prevents duplicate scheduler retries. Provider message IDs are unique per provider.
- Webhooks are authenticated against the raw body, stored as minimal deduplicated events, and processed idempotently. A status update must not move a message backward from delivered/read. The handler should acknowledge after durable event storage and process reconciliation asynchronously or retry safely.
- `customer_channel_consents` is append-only evidence. Current customer preference columns are a convenient projection and cannot replace evidence history.
- `whatsapp_templates` is a read-only cache of templates returned by Meta. It is not a local template approval mechanism. Sending is permitted only when Meta reports the requested language variant as `APPROVED` and the template is classified as an allowed transactional utility message.
- Tenant-visible settings, message records, and costs are organization-scoped. Raw webhook payloads and access tokens are not exposed to organization users.

## Phase 1 migration contents

Migration `0002_whatsapp_messaging_architecture.sql` adds:

- Customer channel preference and WhatsApp number/opt-out projection fields.
- Append-only consent evidence with category and source.
- A WhatsApp template cache keyed to the provider template ID and language.
- Reminder channel selection and an optional approved-template reference.
- Provider-neutral outbound messages and delivery events, plus provider credential storage.
- Per-message provider cost/usage fields and indexes for tenant timelines and reconciliation.
- RLS policies and tenant-scoped foreign keys.

The migration deliberately creates no connected integration and no seeded Meta templates. Existing email scheduler data stays intact.

## Meta prerequisites and compliance gate

Before Phase 2 can be enabled, the SaaS operator must:

1. Create a Meta developer app with the WhatsApp use case and configure Facebook Login for Business / Embedded Signup v5. Meta currently lists v5 as latest; the existing partial UI still uses v22 SDK configuration and deprecated v2/v3-era extras, so it must not be enabled as-is.
2. Provide HTTPS redirect and webhook URLs, a private Meta app secret, a webhook verification token, and a separate strong encryption key for customer-scoped business tokens.
3. Request `whatsapp_business_management` and `whatsapp_business_messaging` advanced access. Because this SaaS connects accounts owned by other businesses, complete Meta Tech Provider access verification as applicable, separately from App Review. App Review must approve advanced permissions for non-app-role businesses.
4. Complete Meta business verification and any requested app/business review materials before broader customer onboarding. Meta documents a default onboarding allowance of 10 new WhatsApp accounts per rolling 7-day window, increased to 200 after Business Verification, App Review, and Access Verification.
5. For each customer, complete Embedded Signup v5, exchange its code server-to-server, validate the returned messaging-account and phone-number assets, perform post-signup phone registration for standard Cloud API onboarding (skip it for coexistence), subscribe the app to that account's webhook fields, and confirm the applicable Meta billing/payment requirement. Only then mark the integration `CONNECTED`.
6. Configure and verify message webhooks for each customer messaging account. Signatures use the raw request body and the Meta app secret. Deduplication and durable retry behavior are required because Meta retries unacknowledged webhook deliveries.
7. Use an authorized Meta test business number and test recipient first. Validate an approved utility template, opt-out, delivery/read/failure webhooks, retry deduplication, and email fallback. A test phone number and template do not prove production permission or template approval.

Payment reminders must be factual account-specific utility content. Do not add offers, cross-sells, promotional copy, or marketing opt-ins to a utility reminder. Meta's current policy says businesses may contact people only after they have given opt-in permission and requires honoring opt-outs. Keep an auditable record of permission and its source, provide a clear opt-out path, and honor opt-outs immediately. Country-specific law can add requirements. A local checkbox does not itself establish that the customer gave valid permission.

**Eligibility blocker:** Meta's current Business Messaging Policy lists debt collection among prohibited uses. Because this product handles overdue invoice recovery, do not assume that relabeling a message as a utility reminder or obtaining template approval makes it eligible. Before enabling any WhatsApp invoice-recovery or overdue sequence, obtain an authoritative Meta determination that the exact use case is permitted. If it is not permitted, WhatsApp must be limited to eligible, non-collection communications or omitted; email functionality remains available.

## Phase 2 acceptance gates

- Embedded Signup uses Meta's current version and parses only its documented callback/session information.
- The dashboard shows `Connected` only after token exchange, customer asset verification, applicable number registration, and webhook subscription all succeed.
- Template list is synced from Meta and sends reject pending, rejected, paused, disabled, deleted, unknown, or wrong-language templates.
- The test business number confirms sends and callbacks end-to-end. Production send remains off until Meta permissions, business verification, account billing, approved template, consent, and account quality gates pass.
- Email-only customers and existing email reminder scheduling continue to work unchanged when WhatsApp is unavailable or disabled.

