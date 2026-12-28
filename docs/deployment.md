# Deployment Guide

1. **Database:** Provision a PostgreSQL / Supabase instance and apply `supabase/migrations/0001_postgresql_rls_schema.sql` (or switch `provider = "postgresql"` in `prisma/schema.prisma` and run `npx prisma migrate deploy`).
2. **Environment Variables:** Copy `.env.example` to `.env` and configure `DATABASE_URL`, `AUTH_SECRET`, `NEXT_PUBLIC_APP_URL`, `SMTP_*`, `CRON_SECRET`, and billing provider keys (`PADDLE_*` or `STRIPE_*`).
3. **Scheduled Reminders:** Configure a cron job (e.g. every 15 minutes) to `POST /api/reminders/run` with `Authorization: Bearer <CRON_SECRET>`.
4. **Backups & Monitoring:** Enable daily automated PostgreSQL snapshots + Point-in-Time Recovery (PITR), and configure error/product monitoring before commercial launch.

