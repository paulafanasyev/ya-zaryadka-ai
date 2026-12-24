'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const sql = fs.readFileSync(path.join(__dirname, '..', 'migrations', '001_family_account_foundation.sql'), 'utf8');

test('family foundation contains the required account, consent and organization tables', () => {
  for (const name of [
    'yz_guardians','yz_families','yz_family_guardians','yz_child_profiles',
    'yz_consent_records','yz_organizations','yz_cohorts',
    'yz_organization_memberships','yz_invite_codes','yz_family_enrollments','yz_audit_events'
  ]) assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS ' + name), 'missing table ' + name);
});

test('child profile uses age bands and excludes direct contact/school fields', () => {
  const start = sql.indexOf('CREATE TABLE IF NOT EXISTS yz_child_profiles');
  const end = sql.indexOf('\n);', start);
  assert.ok(start >= 0 && end > start);
  const block = sql.slice(start, end);
  assert.ok(block.includes("age_band TEXT NOT NULL CHECK (age_band IN ('5-7','8-11','12-15','16-18'))"));
  for (const forbidden of ['email', 'phone', 'address', 'school', 'medical', 'diagnosis']) {
    assert.ok(!block.toLowerCase().includes(forbidden), 'unexpected field: ' + forbidden);
  }
});

test('invite codes are stored as hashes and bounded by expiry and use count', () => {
  assert.ok(sql.includes('code_hash BYTEA NOT NULL UNIQUE'));
  assert.ok(sql.includes('expires_at TIMESTAMPTZ NOT NULL'));
  assert.ok(sql.includes('CHECK (use_count <= max_uses)'));
});

test('consent is purpose-specific, versioned and revocable', () => {
  assert.ok(sql.includes('policy_version TEXT NOT NULL'));
  assert.ok(sql.includes('revoked_at TIMESTAMPTZ'));
  assert.ok(sql.includes('camera_pose_processing'));
});

test('migration is transactional and contains no destructive statements', () => {
  assert.ok(sql.trimStart().startsWith('--'));
  assert.ok(sql.includes('\nBEGIN;'));
  assert.ok(sql.trimEnd().endsWith('COMMIT;'));
  assert.ok(!/DROP TABLE|TRUNCATE|DELETE FROM/i.test(sql));
});
