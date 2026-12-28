-- Я-Зарядка AI: accounts, children, sync, live streams and acquiring.
-- Apply once to the PostgreSQL instance hosted in the approved Russian Federation data center.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS parents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  password_salt text NOT NULL,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS parent_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id uuid NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
  token_hash char(64) NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);
CREATE INDEX IF NOT EXISTS parent_sessions_active_idx ON parent_sessions(token_hash, expires_at) WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS children (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id uuid NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  age smallint NOT NULL CHECK (age BETWEEN 4 AND 16),
  consent_at timestamptz NOT NULL,
  consent_version text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz
);
CREATE INDEX IF NOT EXISTS children_parent_idx ON children(parent_id) WHERE archived_at IS NULL;

CREATE TABLE IF NOT EXISTS device_pair_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id uuid NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  code_hash char(64) NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  used_at timestamptz
);

CREATE TABLE IF NOT EXISTS child_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id uuid NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  token_hash char(64) NOT NULL UNIQUE,
  device_label text NOT NULL DEFAULT 'Android',
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);
CREATE INDEX IF NOT EXISTS child_devices_active_idx ON child_devices(token_hash) WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS workout_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id uuid NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  client_session_id text NOT NULL,
  occurred_at timestamptz NOT NULL,
  program text NOT NULL,
  repetitions integer NOT NULL CHECK (repetitions BETWEEN 0 AND 10000),
  accuracy smallint NOT NULL CHECK (accuracy BETWEEN 0 AND 100),
  precision_score smallint NOT NULL CHECK (precision_score BETWEEN 0 AND 100),
  consistency smallint NOT NULL CHECK (consistency BETWEEN 0 AND 100),
  hearts integer NOT NULL DEFAULT 0 CHECK (hearts BETWEEN 0 AND 100),
  synced_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(child_id, client_session_id)
);
CREATE INDEX IF NOT EXISTS workout_sessions_child_date_idx ON workout_sessions(child_id, occurred_at DESC);

CREATE TABLE IF NOT EXISTS streams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  stream_url text NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz,
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('draft','scheduled','live','ended','cancelled')),
  created_by uuid REFERENCES parents(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS streams_status_start_idx ON streams(status, starts_at);

CREATE TABLE IF NOT EXISTS stream_attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stream_id uuid NOT NULL REFERENCES streams(id) ON DELETE CASCADE,
  child_id uuid NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  first_joined_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  join_count integer NOT NULL DEFAULT 1,
  UNIQUE(stream_id, child_id)
);
CREATE INDEX IF NOT EXISTS stream_attendance_child_idx ON stream_attendance(child_id, last_seen_at DESC);

CREATE TABLE IF NOT EXISTS payment_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  amount_kopeks integer NOT NULL CHECK (amount_kopeks > 0),
  currency char(3) NOT NULL DEFAULT 'RUB',
  period_days integer NOT NULL DEFAULT 30 CHECK (period_days BETWEEN 1 AND 3660),
  active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS payment_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id uuid NOT NULL REFERENCES parents(id) ON DELETE RESTRICT,
  child_id uuid REFERENCES children(id) ON DELETE SET NULL,
  plan_id uuid NOT NULL REFERENCES payment_plans(id) ON DELETE RESTRICT,
  provider text NOT NULL CHECK (provider IN ('tbank','alfa')),
  provider_order_id text,
  amount_kopeks integer NOT NULL CHECK (amount_kopeks > 0),
  currency char(3) NOT NULL DEFAULT 'RUB',
  status text NOT NULL DEFAULT 'created' CHECK (status IN ('created','pending','paid','failed','cancelled','refunded')),
  payment_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz
);
CREATE INDEX IF NOT EXISTS payment_orders_parent_idx ON payment_orders(parent_id, created_at DESC);
CREATE INDEX IF NOT EXISTS payment_orders_provider_idx ON payment_orders(provider, provider_order_id);

CREATE TABLE IF NOT EXISTS payment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES payment_orders(id) ON DELETE CASCADE,
  provider text NOT NULL,
  event_type text NOT NULL,
  provider_event_id text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(provider, provider_event_id)
);

CREATE TABLE IF NOT EXISTS child_entitlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id uuid NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  order_id uuid NOT NULL UNIQUE REFERENCES payment_orders(id) ON DELETE RESTRICT,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS child_entitlements_active_idx ON child_entitlements(child_id, ends_at DESC);

-- Payment plans are intentionally NOT seeded: prices and legal product descriptions
-- must be approved by the operator before they are offered to parents.
