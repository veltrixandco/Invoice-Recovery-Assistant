# Security Architecture

- **Authentication:** `bcryptjs` password hashing, HMAC-SHA256 signed `HttpOnly; SameSite=Lax` session cookies, `sessionVersion` invalidation on password reset, and optional TOTP MFA (`src/lib/totp.ts`).
- **Authorization:** 5-tier server-side RBAC (`src/lib/rbac.ts`) + database-level `invoiceAccessWhere()` scoping + PostgreSQL RLS policies (`supabase/migrations/0001_postgresql_rls_schema.sql`).
- **Abuse & Upload Protection:** Sliding-window rate limiting (`src/lib/rate-limit.ts`), HTTP security headers (`next.config.ts`), and strict MIME/size upload validation (`src/lib/upload.ts`).
- **Data Portability & Deletion:** `GET /api/organization/export` and `DELETE /api/organization` (`OWNER` only).
- **Operator Privacy:** `/admin` exposes only aggregate/usage metadata and audit logs—never private customer financial amounts.

