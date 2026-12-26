-- Historical reminder rows remain readable with their original channel and status.
CREATE TABLE sms_reminder_settings (
    tenant_id uuid PRIMARY KEY REFERENCES tenant(id) ON DELETE CASCADE,
    enabled boolean NOT NULL,
    email_fallback boolean NOT NULL,
    day_offsets integer[] NOT NULL,
    starts_at time NOT NULL,
    ends_at time NOT NULL CHECK (ends_at > starts_at),
    daily_segments integer NOT NULL CHECK (daily_segments > 0),
    monthly_segments integer NOT NULL CHECK (monthly_segments >= daily_segments),
    max_per_invoice integer NOT NULL CHECK (max_per_invoice BETWEEN 1 AND 10),
    max_retries integer NOT NULL CHECK (max_retries BETWEEN 0 AND 5),
    unit_price_vnd numeric(14,2) CHECK (unit_price_vnd > 0),
    monthly_budget_vnd numeric(16,2) CHECK (monthly_budget_vnd > 0),
    upcoming_template varchar(250) NOT NULL,
    due_template varchar(250) NOT NULL,
    overdue_template varchar(250) NOT NULL,
    CHECK (monthly_budget_vnd IS NULL OR unit_price_vnd IS NOT NULL)
);

CREATE TABLE sms_reminder_contact (
    tenant_id uuid NOT NULL REFERENCES tenant(id) ON DELETE CASCADE,
    parent_id uuid NOT NULL,
    phone_e164 varchar(16),
    approved_email varchar(254),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (tenant_id, parent_id),
    FOREIGN KEY (tenant_id, parent_id) REFERENCES phu_huynh(tenant_id,id) ON DELETE CASCADE
);

CREATE TABLE sms_reminder_event (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL REFERENCES tenant(id) ON DELETE CASCADE,
    invoice_id uuid NOT NULL,
    parent_id uuid,
    period text NOT NULL,
    milestone text NOT NULL,
    due_on date NOT NULL,
    amount_due numeric(12,2) NOT NULL,
    reminder_day date NOT NULL,
    preview_hash char(64),
    state text NOT NULL CHECK (state IN ('PENDING','PROCESSING','SUBMITTED','SENT','DELIVERED',
        'RETRY_PENDING','FAILED','UNKNOWN','FALLBACK_PENDING','CANCELLED')),
    next_at timestamptz NOT NULL DEFAULT now(),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (tenant_id, invoice_id) REFERENCES hoa_don_hoc_phi(tenant_id,id) ON DELETE CASCADE,
    FOREIGN KEY (tenant_id, parent_id) REFERENCES phu_huynh(tenant_id,id) ON DELETE SET NULL (parent_id),
    UNIQUE (tenant_id,id),
    UNIQUE (tenant_id,invoice_id,period,milestone)
);
CREATE INDEX idx_reminder_event_ready ON sms_reminder_event(tenant_id,next_at,id)
    WHERE state IN ('PENDING','RETRY_PENDING','FALLBACK_PENDING');

CREATE TABLE sms_reminder_attempt (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL REFERENCES tenant(id) ON DELETE CASCADE,
    event_id uuid NOT NULL,
    channel text NOT NULL CHECK (channel IN ('SMS','EMAIL')),
    state text NOT NULL CHECK (state IN ('PROCESSING','SUBMITTED','SENT','DELIVERED','RETRY_PENDING','FAILED','UNKNOWN')),
    seen_recipient text NOT NULL,
    estimated_segments integer NOT NULL DEFAULT 0 CHECK (estimated_segments >= 0),
    estimated_vnd numeric(16,2),
    actual_segments integer,
    actual_price numeric(16,6),
    actual_currency char(3),
    provider_id varchar(100),
    provider_code varchar(45),
    started_at timestamptz NOT NULL DEFAULT now(),
    next_check timestamptz,
    FOREIGN KEY (tenant_id, event_id) REFERENCES sms_reminder_event(tenant_id,id) ON DELETE CASCADE
);
CREATE INDEX idx_reminder_attempt_event ON sms_reminder_attempt(tenant_id,event_id,started_at);
CREATE INDEX idx_reminder_attempt_usage ON sms_reminder_attempt(tenant_id,started_at) WHERE channel='SMS';
CREATE INDEX idx_reminder_attempt_poll ON sms_reminder_attempt(tenant_id,next_check) WHERE next_check IS NOT NULL;
CREATE UNIQUE INDEX uq_reminder_provider_message ON sms_reminder_attempt(provider_id) WHERE provider_id IS NOT NULL;

CALL enable_tenant_rls('sms_reminder_settings', 'tenant_id');
CALL enable_tenant_rls('sms_reminder_contact', 'tenant_id');
CALL enable_tenant_rls('sms_reminder_event', 'tenant_id');
CALL enable_tenant_rls('sms_reminder_attempt', 'tenant_id');
REVOKE DELETE ON sms_reminder_settings, sms_reminder_contact, sms_reminder_event, sms_reminder_attempt FROM edunest_app;
