# Database Architecture

- **Local Development:** SQLite via Prisma (`prisma/schema.prisma`) for zero-config execution and automated tests.
- **Production PostgreSQL & Supabase:** Full normalized DDL and Row Level Security policies are in `supabase/migrations/0001_postgresql_rls_schema.sql`.
- **Money & Currency Rules:**
  - All monetary values in the application layer use integer minor units (`cents`) or PostgreSQL `NUMERIC(14,2)`.
  - Every invoice and payment stores an explicit ISO 4217 currency code.
  - Currencies are never added together into a single misleading total.

