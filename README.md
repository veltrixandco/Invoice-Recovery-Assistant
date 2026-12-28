# Invoice Recovery Assistant

Multi-tenant, multi-currency accounts receivable and payment follow-up management platform for freelancers, digital agencies, consultants, and small B2B service businesses.

## Core Capabilities
- **Accounts Receivable Dashboard:** Strict per-currency summaries (never mixing currencies), AR ageing buckets, 6-month invoiced vs. collected trends, customer payment promises, and date/currency filters.
- **Invoice Management:** Line items, discounts, configurable tax labels, derived `OVERDUE` status, controlled draft-only deletion, archive/void/write-off/duplicate actions, audit timeline, and A4 PDF generation (`pdf-lib`).
- **6-Step CSV Import:** Upload, column mapping, 5-row preview, row/column validation, import history, and downloadable skipped-row error reports.
- **Record-Only Payment Tracking:** Full, partial, multiple partial payments, overpayments, reversals, refunds, and manual adjustments with mandatory reasons and audit logs.
- **Automated Payment Reminders:** Configurable 6-step default sequence, `idempotencyKey` duplicate protection, stop conditions (paid, disputed, void, written off, do-not-contact, suppression list), DST-safe timezone windows, reminder preview, and explicit owner approval.
- **Shareable Client Response Portal (`/portal/[token]`):** Debtors can submit Promises to Pay, Extension Requests, or Disputes.
- **5-Tier RBAC & Multi-Org:** `OWNER`, `ADMIN`, `FINANCE_MANAGER`, `MEMBER` (assigned invoices only), and `READ_ONLY`.
- **SaaS Operator Admin (`/admin`):** Protected operator console excluding private customer financial records.

## Quick Start

```powershell
npm.cmd install
npx.cmd prisma db push
npm.cmd run dev
```

Open `http://localhost:3000`.

## Verification

```powershell
npm.cmd test
npm.cmd run build
```
