# Family account foundation — Я-Зарядка AI

**Status:** additive PostgreSQL migration and static contract tests authored. Not production-ready. No database was provisioned, migration applied, or family/child data collected.

## Included in this increment
- Guardian identity is represented by the authentication provider's stable subject; passwords and sessions remain outside these tables.
- A family supports multiple guardians and child profiles, with one owner.
- Child profile stores only optional nickname and age band.
- Purpose-specific, versioned parent consent includes local camera/pose processing.
- Associations, cohorts, organization roles, parent enrollments and hashed invite codes are separate.
- Volunteers/coordinators have no implicit family membership.
- Audit events support operational traceability without child contact details.

## Data minimization
Do not store a child's legal name, email, phone, home address, school, precise birth date, diagnosis, raw camera frames, pose video or biometric template in this foundation. The camera consent record stores the parent's choice only; it does not authorize uploading camera content. Age bands are 5–7, 8–11, 12–15 and 16–18.

## Authorization boundary
The authentication provider owns password hashes, sessions, email verification and recovery. Each API request must authenticate the guardian, then authorize family access through the family-guardian relation. A valid login alone must never expose another family. Coordinator/volunteer organization membership must never grant access to child profiles.

## Offline and sync compatibility
The next Sync Engine increment should use client-generated UUID event IDs and an append-only activity event log. Server-owned family/child IDs cannot be reassigned by clients. Replayed events must be idempotent and authorized against the authenticated family after reconnect.

## Migration and verification
Migration: db/migrations/001_family_account_foundation.sql (PostgreSQL 14+). It is transactional and additive. It is not automatically executed by the Express server. Static checks: node --test db/tests/family-schema-contract.test.cjs. These checks inspect schema text only; they do not prove PostgreSQL accepts or executes it. A disposable PostgreSQL migration test remains pending.

## Acceptance gates
1. PostgreSQL applies migration on a clean disposable database.
2. Duplicate family owner is rejected.
3. Volunteers/coordinators cannot read family or child rows.
4. Guardian cannot read a family they do not belong to.
5. Expired/revoked/exhausted invite codes cannot enroll families.
6. Consent revocation is auditable and blocks future processing where required.
7. Authentication provider, database credentials, production deployment, data residency and legal review remain NOT PROVEN.
