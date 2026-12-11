# Changelog

All notable changes to BusinessBackup are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Fixed

- Schedules now honour the job's timezone (previously the timezone was stored
  but the scheduler always used UTC). The jobs form now has a timezone field,
  and invalid IANA names are rejected by validation.
- MySQL dumps now stream to disk instead of buffering stdout in memory, so
  databases larger than ~1 MB no longer fail.
- Decryption and backup downloads now stream instead of loading whole files
  into memory.
- The CI workflow now runs on both `main` and `master` (the repository's
  default branch is `master`), and now includes an `npm audit` step.
- Fixed Prettier formatting so `npm run format` passes.

### Security

- Next.js upgraded from 14.2.13 to 14.2.35 (fixes CVE-2025-29927 and other
  2025 issues in the 14.2 line).
- The example values from `.env.example` are now rejected as
  `SESSION_SECRET` / `CRON_SECRET` — a deployment copied from the example
  can no longer use a publicly known secret.
- Added `.dockerignore` so `.env`, the database, and other local files are
  never sent to the Docker build context.

## [0.1.0] — 2026-12-12

### Added

- First MVP release.
- Dashboard: backup health, last success / failure, storage used, next scheduled run, recent jobs.
- Backup jobs for files / folders and databases (PostgreSQL via `pg_dump`, MySQL via `mysqldump`, SQLite via `sqlite3 .dump` or a clearly labelled file-copy fallback).
- Manual run and cron-style scheduling with a `POST /api/cron/tick` endpoint (bearer `CRON_SECRET`).
- Destinations: local disk (real) and S3-compatible storage (real, via the AWS SDK v3 S3 client).
- AES-256-GCM encryption with a key from the environment; SHA-256 checksum verification after every backup and before every restore.
- Restore with dry-run, and download of backup files.
- Retention: keep the last N backups and/or the last N days, pruning only verified newer backups.
- Logs and audit trail for every job run.
- Single-admin login (scrypt hashing, HMAC-signed session cookie, CSRF protection, login rate limiting).
- Responsive, accessible UI with dark mode.
- Project Brief, deployment and PostgreSQL migration docs, and a manual test record.
- GitHub publication pack: README, CONTRIBUTING, MIT licence, Code of Conduct, Security Policy, CI workflow, issue and pull-request templates.

### Known limitations

- Single admin only; no multi-user RBAC yet.
- No built-in alerting (email / Slack) for failed backups.
- Full backups only; no incremental backup yet.
- No object-lock / immutability mode yet.
