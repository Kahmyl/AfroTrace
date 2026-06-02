# AfroTrace Backup and Restore Runbook

## Scope

Production backups must cover Postgres, Redis persistence, user media/object storage, deployment configuration, and operational audit records. Secrets must be backed up through the secret manager or encrypted vault, not committed to the repository.

## Backup Cadence

- Postgres: logical `pg_dump --format=custom` at least daily, with point-in-time recovery enabled by the managed database provider when available.
- Redis: enable append-only file or managed snapshots for BullMQ state. Redis is recoverable operational state, but losing it can delay jobs and retries.
- Media/object storage: enable bucket versioning or provider snapshots for original artwork media and generated derivatives.
- Environment/secrets: export encrypted secret-manager snapshots after every production configuration change.
- Retention: default to `BACKUP_RETENTION_DAYS=30`; increase for compliance or business requirements.

## Verification

- Run `scripts/backup-postgres.sh --dry-run` in CI or release checks to validate required tools and environment variables.
- Restore the latest backup into an isolated staging database at least monthly.
- After restore, run migrations, start API/worker against staging, and verify `/api/v1/health/ready`.
- Confirm audit logs, idempotency records, outbox events, users, orders, payments, provenance, and blockchain transaction rows are present.

## Restore Checklist

1. Freeze writes or put the API into maintenance mode.
2. Provision a clean Postgres instance.
3. Restore the selected custom dump with `pg_restore --clean --if-exists --no-owner`.
4. Restore media/object storage from bucket versioning or snapshot.
5. Restore Redis snapshot only when preserving queue state is required; otherwise replay from durable database/outbox state.
6. Reconfigure API and worker secrets from the secret manager.
7. Run readiness checks and smoke-test auth, artwork reads, order reads, payment records, mint-intent reads, and admin ops endpoints.
8. Record the restore operation in the audit system as `backup.restored`.

## Failure Notes

- Never restore production secrets into developer machines.
- Never use production backup files in lower environments without access controls and data handling approval.
- Prefer restoring Postgres first; queues and workers can be recovered from database truth through outbox/manual requeue workflows.
