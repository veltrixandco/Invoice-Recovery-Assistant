# Invoice Recovery Assistant — Architecture & Operations

## 1. Modular Monolith Architecture
- **Frontend & API:** Next.js 16 (App Router, TypeScript, Tailwind CSS) with Route Handlers (`src/app/api/**`) and Zod input validation.
- **Domain Services (`src/lib/`):**
  - `ar.ts` — Integer minor-unit (`cents`) invoice totals, derived `OVERDUE` status, ageing buckets, and strict per-currency AR summaries.
  - `rbac.ts` — 5-tier RBAC (`OWNER`, `ADMIN`, `FINANCE_MANAGER`, `MEMBER`, `READ_ONLY`) + database-level `invoiceAccessWhere()` scoping.
  - `reminders.ts` — Idempotent (`rem:<invoiceId>:<ruleId>`) reminder engine with stop conditions, suppression lists, DST-safe `datetime.ts` sending windows, and owner approval gate.
  - `billing-provider.ts` & `plans.ts` — Configuration-driven plans (`FREE`, `STARTER`, `GROWTH`, `TEAM`) with `SANDBOX`, `PADDLE` (Merchant of Record), and `STRIPE` adapters + `BillingEvent` idempotency.

## 2. Database & Production PostgreSQL / Supabase Migration
- Local zero-config development uses SQLite via Prisma (`prisma/schema.prisma`).
- Production PostgreSQL + Supabase RLS schema is provided in `supabase/migrations/0001_postgresql_rls_schema.sql` with:
  - `UUID` primary keys (`gen_random_uuid()`), `NUMERIC(14,2)` money columns, `CHAR(3)` ISO 4217 currency codes, and `deleted_at` soft-delete columns.
  - `ENABLE ROW LEVEL SECURITY` and role-based `CREATE POLICY` rules across all tenant-owned tables and attachments.

## 3. Security, Backups & Monitoring
- **Auth & Sessions:** `bcryptjs` password hashing, HMAC-SHA256 `HttpOnly` cookies, optional TOTP MFA (`src/lib/totp.ts`), `sessionVersion` invalidation on password reset, and sliding-window rate limiting (`src/lib/rate-limit.ts`).
- **Headers & Uploads:** Security headers in `next.config.ts`; MIME/size upload validation in `src/lib/upload.ts`.
- **Data Portability & Deletion:** `GET /api/organization/export` (full JSON export) and `DELETE /api/organization` (`OWNER` only).
- **Backup Strategy:** Enable automated daily PostgreSQL snapshots + Point-in-Time Recovery (PITR) on Supabase/managed Postgres in production.
- **Monitoring & Audits:** Wire `SENTRY_DSN` and `POSTHOG_KEY` in production; run `npm audit` in CI before releases.
