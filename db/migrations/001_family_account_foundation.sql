-- Family account foundation for Я-Зарядка AI. PostgreSQL 14+.
-- Storage contract only: no database is provisioned and no production writes are enabled.
BEGIN;
CREATE TABLE IF NOT EXISTS yz_guardians (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 auth_subject TEXT NOT NULL UNIQUE,
 status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','deletion_pending','deleted')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS yz_families (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 label TEXT,
 status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','archived','deletion_pending','deleted')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS yz_family_guardians (
 family_id UUID NOT NULL REFERENCES yz_families(id) ON DELETE CASCADE,
 guardian_id UUID NOT NULL REFERENCES yz_guardians(id) ON DELETE RESTRICT,
 role TEXT NOT NULL CHECK (role IN ('owner','guardian')),
 invited_by UUID REFERENCES yz_guardians(id) ON DELETE SET NULL,
 accepted_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 PRIMARY KEY (family_id, guardian_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS yz_family_single_owner ON yz_family_guardians(family_id) WHERE role = 'owner';
CREATE TABLE IF NOT EXISTS yz_child_profiles (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 family_id UUID NOT NULL REFERENCES yz_families(id) ON DELETE CASCADE,
 created_by UUID NOT NULL REFERENCES yz_guardians(id) ON DELETE RESTRICT,
 nickname TEXT CHECK (nickname IS NULL OR length(nickname) <= 32),
 age_band TEXT NOT NULL CHECK (age_band IN ('5-7','8-11','12-15','16-18')),
 status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','archived','deletion_pending','deleted')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS yz_child_profiles_family_idx ON yz_child_profiles(family_id,status);
CREATE TABLE IF NOT EXISTS yz_consent_records (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 family_id UUID NOT NULL REFERENCES yz_families(id) ON DELETE CASCADE,
 child_profile_id UUID REFERENCES yz_child_profiles(id) ON DELETE CASCADE,
 guardian_id UUID NOT NULL REFERENCES yz_guardians(id) ON DELETE RESTRICT,
 purpose TEXT NOT NULL CHECK (purpose IN ('family_account','child_profile','activity_history','camera_pose_processing','organization_enrollment')),
 policy_version TEXT NOT NULL CHECK (length(policy_version) BETWEEN 1 AND 40),
 granted BOOLEAN NOT NULL,
 granted_at TIMESTAMPTZ,
 revoked_at TIMESTAMPTZ,
 source TEXT NOT NULL CHECK (source IN ('parent_portal','mobile_app','web_app')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 CHECK ((granted = TRUE AND granted_at IS NOT NULL) OR (granted = FALSE AND revoked_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS yz_consent_lookup_idx ON yz_consent_records(family_id,child_profile_id,purpose,created_at DESC);
CREATE TABLE IF NOT EXISTS yz_organizations (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 160),
 organization_type TEXT NOT NULL CHECK (organization_type IN ('association','school_partner','nonprofit','other')),
 status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','archived')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS yz_cohorts (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id UUID NOT NULL REFERENCES yz_organizations(id) ON DELETE CASCADE,
 name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
 starts_at TIMESTAMPTZ,
 ends_at TIMESTAMPTZ,
 status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('draft','active','closed','archived')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at)
);
CREATE INDEX IF NOT EXISTS yz_cohorts_org_idx ON yz_cohorts(organization_id,status);
CREATE TABLE IF NOT EXISTS yz_organization_memberships (
 organization_id UUID NOT NULL REFERENCES yz_organizations(id) ON DELETE CASCADE,
 guardian_id UUID NOT NULL REFERENCES yz_guardians(id) ON DELETE RESTRICT,
 role TEXT NOT NULL CHECK (role IN ('coordinator','volunteer')),
 status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('invited','active','suspended','removed')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 PRIMARY KEY (organization_id,guardian_id)
);
CREATE TABLE IF NOT EXISTS yz_invite_codes (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id UUID NOT NULL REFERENCES yz_organizations(id) ON DELETE CASCADE,
 cohort_id UUID REFERENCES yz_cohorts(id) ON DELETE CASCADE,
 code_hash BYTEA NOT NULL UNIQUE,
 created_by UUID NOT NULL REFERENCES yz_guardians(id) ON DELETE RESTRICT,
 expires_at TIMESTAMPTZ NOT NULL,
 max_uses INTEGER NOT NULL DEFAULT 3000 CHECK (max_uses BETWEEN 1 AND 100000),
 use_count INTEGER NOT NULL DEFAULT 0 CHECK (use_count >= 0),
 status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','revoked','expired','exhausted')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 CHECK (use_count <= max_uses)
);
CREATE INDEX IF NOT EXISTS yz_invite_codes_active_idx ON yz_invite_codes(organization_id,expires_at) WHERE status = 'active';
CREATE TABLE IF NOT EXISTS yz_family_enrollments (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 family_id UUID NOT NULL REFERENCES yz_families(id) ON DELETE CASCADE,
 organization_id UUID NOT NULL REFERENCES yz_organizations(id) ON DELETE CASCADE,
 cohort_id UUID REFERENCES yz_cohorts(id) ON DELETE SET NULL,
 invite_code_id UUID REFERENCES yz_invite_codes(id) ON DELETE SET NULL,
 enrolled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','withdrawn'))
);
CREATE UNIQUE INDEX IF NOT EXISTS yz_family_enrollment_cohort_unique
 ON yz_family_enrollments(family_id,organization_id,cohort_id) WHERE cohort_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS yz_family_enrollment_org_unique
 ON yz_family_enrollments(family_id,organization_id) WHERE cohort_id IS NULL;
CREATE TABLE IF NOT EXISTS yz_audit_events (
 id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 actor_guardian_id UUID REFERENCES yz_guardians(id) ON DELETE SET NULL,
 action TEXT NOT NULL CHECK (length(action) BETWEEN 1 AND 80),
 resource_type TEXT NOT NULL CHECK (length(resource_type) BETWEEN 1 AND 80),
 resource_id TEXT,
 request_id TEXT,
 metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS yz_audit_events_created_idx ON yz_audit_events(created_at DESC);
CREATE INDEX IF NOT EXISTS yz_audit_events_actor_idx ON yz_audit_events(actor_guardian_id,created_at DESC);
COMMIT;
