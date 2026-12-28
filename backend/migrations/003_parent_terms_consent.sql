-- Store the parent's acceptance of the current terms and privacy policy version.
ALTER TABLE parents ADD COLUMN IF NOT EXISTS terms_accepted_at timestamptz;
ALTER TABLE parents ADD COLUMN IF NOT EXISTS terms_version text;
