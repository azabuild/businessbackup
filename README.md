# BusinessBackup

**Automated backup dashboard for small businesses — files and databases, verified, encrypted, and restorable.**

BusinessBackup is a self-hosted, open-source web app. You tell it what matters — a folder of invoices, a customer database — and it backs it up on a schedule, encrypts it, checks that the backup is intact, and lets you restore it when something goes wrong. Every backup is checksum-verified, and a failed backup is shown as failed — never as a success.

> **By Aza Ashraful (@azabuild) — Founder & Developer.** MIT licensed. No telemetry, no vendor lock-in, no account needed. Your data stays on your own server.

## Who it is for

Small businesses, freelancers and startups (roughly 1–50 people) with no dedicated IT team, who store invoices, customer data, documents, photos, websites and databases — and cannot afford to lose them.

## What it does

- **Dashboard** — backup health at a glance: last success / failure, storage used, next scheduled run, recent jobs.
- **Backup jobs** — files / folders and databases (PostgreSQL, MySQL, SQLite) with a cron-style schedule, timezone-aware.
- **Real backups, honestly reported** — PostgreSQL uses `pg_dump`, MySQL uses `mysqldump`, SQLite uses `sqlite3 .dump` (or a clearly labelled file-copy fallback). If a tool is missing, the job fails with a clear message telling you how to fix it. Nothing is ever reported as successful when it was not.
- **Encryption** — AES-256-GCM, with the key from an environment variable only. Lose the key and the backup cannot be decrypted — the app says so plainly.
- **Verification** — SHA-256 checksum after every backup, and again before every restore. A dry-run restore lists what would be restored without writing anything.
- **Destinations** — local disk out of the box, plus S3-compatible storage (real uploads via the AWS SDK). If S3 is not configured, the job fails clearly instead of pretending to work.
- **Retention** — keep the last N backups and/or the last N days; older backups are pruned only after a newer one is verified.
- **Restore** — verify, then restore to a folder you choose, or download the backup file.
- **Logs and audit trail** — every job run is logged; logins, job changes and restores are audited.
- **Auth** — single-admin login, scrypt password hashing, HMAC-signed session cookie, CSRF protection, and login rate limiting.
- **Accessible, responsive UI** — keyboard navigation, labels, focus states, loading / empty / success / failure states, and a dark mode toggle.

## What it does not do (yet)

- No auto-trading, no price predictions, no paid signals — this is a backup tool.
- No multi-user accounts (single admin; the RBAC path is documented in the Project Brief).
- No built-in email / SMS / Slack alerts — failures are shown in the dashboard and audit log.
- No incremental backups — the MVP does full backups per job.
- No object-lock / immutability mode yet.

See `docs/PROJECT_BRIEF.md` for the full brief, architecture, data model, security plan and milestones.

## Quick start (Docker, recommended)

```bash
cp .env.example .env
# Edit .env: set SESSION_SECRET, CRON_SECRET, BACKUP_ENCRYPTION_KEY,
# and generate an admin password hash (see below).
docker compose up -d
# Open http://localhost:3000 and log in.
```

## Quick start (local development)

```bash
npm install
cp .env.example .env
# Edit .env (see below), then:
npm run db:push
npm run dev
# Open http://localhost:3000
```

### Set the admin password

```bash
npm run hash-password
# Paste the output into .env as ADMIN_PASSWORD_HASH.
```

In development only, if no `ADMIN_PASSWORD_HASH` is set, the login is `admin` / `changeme-dev-only`. **Change it before any real use.**

### Generate the secrets

```bash
openssl rand -hex 32   # use the output for SESSION_SECRET
openssl rand -hex 32   # use the output for CRON_SECRET
openssl rand -hex 32   # use the output for BACKUP_ENCRYPTION_KEY (64 hex chars)
```

## How backups work

1. Create a job: pick a folder (under an allowed source root, default `./data/sources`) or a database, choose a schedule such as `0 2 * * *` (02:00 daily), and pick a destination.
2. Run it manually, or let the scheduler run it. The host calls `POST /api/cron/tick` with `Authorization: Bearer $CRON_SECRET` (for example from cron or systemd) — see `docs/DEPLOYMENT.md`.
3. The engine compresses (files) or dumps (databases) the data, optionally encrypts it, checksums it, stores it, then reads it back and compares the checksum. Only then is the backup marked verified.
4. To restore, open **Backups**, verify the backup, and restore it to a folder — or run a dry-run first to see what would be restored.

## Configuration

All configuration is in `.env` — see `.env.example` for every variable. Secrets are never committed: `.env` is git-ignored, and no secret is ever written to a log.

| Variable                                                                                | Purpose                                                                             |
| --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `DATABASE_URL`                                                                          | SQLite file (default `file:../data/businessbackup.db`, relative to `prisma/`)       |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD_HASH`                                                | Admin login                                                                         |
| `SESSION_SECRET`                                                                        | Signs session cookies (long random value)                                           |
| `BACKUP_ENCRYPTION_KEY`                                                                 | 64 hex chars; required when a job has encryption on                                 |
| `CRON_SECRET`                                                                           | Bearer token for `POST /api/cron/tick`                                              |
| `BACKUP_ROOT` / `RESTORE_ROOT`                                                          | Where backups and restores live                                                     |
| `ALLOWED_SOURCE_ROOTS`                                                                  | Comma-separated folders jobs may back up (comma-separated, relative to the project) |
| `S3_ENDPOINT` / `S3_REGION` / `S3_BUCKET` / `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | Optional S3-compatible destination                                                  |

## API

All routes return `{ "ok": true, "data": … }` or `{ "ok": false, "error": { "code", "message" } }`. See `docs/PROJECT_BRIEF.md` §10 for the full table, including `/api/health`, `/api/jobs`, `/api/backups`, `/api/backups/[id]/verify`, `/api/backups/[id]/restore`, `/api/destinations`, and `/api/cron/tick`.

## Development

```bash
npm run dev          # start the dev server
npm test             # run the Vitest suite
npm run typecheck    # TypeScript
npm run lint         # ESLint
npm run format       # Prettier check
npm run build        # production build (also runs prisma generate)
```

## Deployment

See `docs/DEPLOYMENT.md` for Docker, reverse-proxy / HTTPS, the production checklist, and upgrades. See `docs/POSTGRES_MIGRATION.md` if you outgrow SQLite.

## Testing

```bash
npm test
```

The suite covers encryption round-trips (and wrong-key failure), SHA-256 checksums, cron matching, retention pruning, path-traversal rejection, and Zod validation. Integration coverage is documented in `docs/PROJECT_BRIEF.md` §14 and `docs/MANUAL_TEST.md` — including what was verified by hand and what was not.

## Contributing

Contributions are welcome. Please read `CONTRIBUTING.md` first, and see `SECURITY.md` if you find a security issue — please report it privately, not in a public issue.

## Licence

MIT — see `LICENSE`.

## Changelog

See `CHANGELOG.md`.
