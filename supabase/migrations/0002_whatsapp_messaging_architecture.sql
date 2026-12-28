-- Phase 1 only: tenant-safe messaging architecture. No Meta account is connected
-- and no provider credential is inserted by this migration.

ALTER TABLE public.customers
  ADD COLUMN preferred_channel TEXT NOT NULL DEFAULT 'EMAIL'
    CHECK (preferred_channel IN ('EMAIL', 'WHATSAPP', 'BOTH')),
  ADD COLUMN whatsapp_number TEXT,
  ADD COLUMN whatsapp_opted_out BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN whatsapp_opted_out_at TIMESTAMPTZ;

CREATE TABLE public.customer_channel_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('EMAIL', 'WHATSAPP')),
  message_category TEXT NOT NULL CHECK (message_category IN ('TRANSACTIONAL', 'MARKETING', 'OTHER')),
  decision TEXT NOT NULL CHECK (decision IN ('GRANTED', 'REVOKED')),
  source TEXT NOT NULL CHECK (length(trim(source)) > 0),
  captured_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  captured_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  evidence_reference TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX idx_customer_channel_consents_customer
  ON public.customer_channel_consents(organization_id, customer_id, channel, captured_at DESC);

CREATE TABLE public.whatsapp_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  integration_id UUID NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  provider_template_id TEXT NOT NULL,
  template_name TEXT NOT NULL,
  language_code TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('UTILITY', 'MARKETING', 'AUTHENTICATION', 'UNKNOWN')),
  approval_status TEXT NOT NULL CHECK (approval_status IN ('APPROVED', 'PENDING', 'REJECTED', 'PAUSED', 'DISABLED', 'DELETED', 'UNKNOWN')),
  quality_rating TEXT,
  components JSONB NOT NULL DEFAULT '[]'::jsonb,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, provider_template_id, language_code)
);
CREATE INDEX idx_whatsapp_templates_ready
  ON public.whatsapp_templates(organization_id, approval_status, category);

ALTER TABLE public.reminder_rules
  ADD COLUMN channel TEXT NOT NULL DEFAULT 'EMAIL'
    CHECK (channel IN ('EMAIL', 'WHATSAPP', 'BOTH')),
  ADD COLUMN whatsapp_template_id UUID REFERENCES public.whatsapp_templates(id) ON DELETE SET NULL;

CREATE TABLE public.integration_credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  integration_id UUID NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  credential_kind TEXT NOT NULL,
  ciphertext BYTEA NOT NULL,
  encryption_key_version TEXT NOT NULL,
  expires_at TIMESTAMPTZ,
  rotated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (integration_id, credential_kind)
);
CREATE INDEX idx_integration_credentials_org ON public.integration_credentials(organization_id, integration_id);

CREATE TABLE public.outbound_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  invoice_id UUID REFERENCES public.invoices(id) ON DELETE SET NULL,
  rule_id UUID REFERENCES public.reminder_rules(id) ON DELETE SET NULL,
  integration_id UUID REFERENCES public.integrations(id) ON DELETE SET NULL,
  channel TEXT NOT NULL CHECK (channel IN ('EMAIL', 'WHATSAPP')),
  provider TEXT NOT NULL,
  direction TEXT NOT NULL DEFAULT 'OUTBOUND' CHECK (direction IN ('OUTBOUND', 'INBOUND')),
  idempotency_key TEXT NOT NULL,
  provider_message_id TEXT,
  recipient TEXT NOT NULL,
  template_id UUID REFERENCES public.whatsapp_templates(id) ON DELETE SET NULL,
  template_name TEXT,
  subject TEXT,
  rendered_body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'QUEUED' CHECK (status IN ('QUEUED', 'SENDING', 'SENT', 'DELIVERED', 'READ', 'BOUNCED', 'REJECTED', 'SUPPRESSED', 'FAILED', 'CANCELED')),
  fallback_of_message_id UUID REFERENCES public.outbound_messages(id) ON DELETE SET NULL,
  error_code TEXT,
  error_message TEXT,
  provider_cost NUMERIC(14,6),
  provider_cost_currency CHAR(3),
  queued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, idempotency_key)
);
CREATE UNIQUE INDEX idx_outbound_provider_message
  ON public.outbound_messages(provider, provider_message_id) WHERE provider_message_id IS NOT NULL;
CREATE INDEX idx_outbound_org_timeline ON public.outbound_messages(organization_id, customer_id, created_at DESC);
CREATE INDEX idx_outbound_invoice_timeline ON public.outbound_messages(organization_id, invoice_id, created_at DESC);
CREATE INDEX idx_outbound_reconcile ON public.outbound_messages(organization_id, status, updated_at);

CREATE TABLE public.message_delivery_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  outbound_message_id UUID REFERENCES public.outbound_messages(id) ON DELETE SET NULL,
  provider TEXT NOT NULL,
  provider_event_key TEXT NOT NULL,
  event_type TEXT NOT NULL,
  occurred_at TIMESTAMPTZ,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at TIMESTAMPTZ,
  process_attempts INT NOT NULL DEFAULT 0,
  processing_error TEXT,
  payload_digest TEXT NOT NULL,
  sanitized_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (provider, provider_event_key)
);
CREATE INDEX idx_message_events_pending ON public.message_delivery_events(received_at) WHERE processed_at IS NULL;
CREATE INDEX idx_message_events_message ON public.message_delivery_events(organization_id, outbound_message_id, received_at);

ALTER TABLE public.integrations
  ADD COLUMN connected_at TIMESTAMPTZ,
  ADD COLUMN last_verified_at TIMESTAMPTZ,
  ADD COLUMN health_status TEXT NOT NULL DEFAULT 'UNKNOWN'
    CHECK (health_status IN ('UNKNOWN', 'HEALTHY', 'ACTION_REQUIRED', 'DISCONNECTED'));
CREATE INDEX idx_integrations_org_provider ON public.integrations(organization_id, provider);

ALTER TABLE public.customer_channel_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outbound_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_delivery_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY customer_channel_consents_select ON public.customer_channel_consents FOR SELECT
  USING (public.is_org_member(organization_id));
CREATE POLICY customer_channel_consents_insert ON public.customer_channel_consents FOR INSERT
  WITH CHECK (public.has_org_role(organization_id, ARRAY['OWNER','ADMIN','FINANCE_MANAGER']));
CREATE POLICY customer_channel_consents_no_update ON public.customer_channel_consents FOR UPDATE
  USING (FALSE);
CREATE POLICY customer_channel_consents_no_delete ON public.customer_channel_consents FOR DELETE
  USING (FALSE);

CREATE POLICY whatsapp_templates_select ON public.whatsapp_templates FOR SELECT
  USING (public.is_org_member(organization_id));
CREATE POLICY integration_credentials_server_only ON public.integration_credentials FOR ALL
  USING (FALSE) WITH CHECK (FALSE);
CREATE POLICY outbound_messages_select ON public.outbound_messages FOR SELECT
  USING (public.is_org_member(organization_id));
CREATE POLICY outbound_messages_server_only ON public.outbound_messages FOR ALL
  USING (FALSE) WITH CHECK (FALSE);
CREATE POLICY message_delivery_events_server_only ON public.message_delivery_events FOR ALL
  USING (FALSE) WITH CHECK (FALSE);

-- The server uses its service role for credential and delivery writes. Browser
-- clients receive read access only to tenant-scoped message history and templates.
