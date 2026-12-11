# BusinessBackup — Project Brief

**Owner:** Aza Ashraful (@azabuild) — Founder & Developer
**Version:** 0.1.0 (MVP)
**Status:** MVP implemented locally. Not yet deployed or published.
**Licence:** MIT

## 1. Problem statement

Small businesses lose data every day — and usually discover the loss too late.

- An employee deletes the wrong folder, or overwrites an invoice.
- Ransomware encrypts the only copy of customer records.
- A laptop or server disk fails.
- A database is corrupted during an update.
- A backup _exists_ but nobody has ever tried to restore it, so it turns out to be empty, corrupt, or months out of date.

The result is the same: lost invoices, lost customer data, lost photos and documents, lost trust, and in some cases a business that cannot trade while it rebuilds from scratch.

Existing backup tools do not serve this audience well. Enterprise tools are expensive and need an IT team to run. Consumer tools back up one laptop, not a business's files _and_ databases, on a schedule, to a destination the business controls, with verification that a restore will actually work. Free scripts are fragile: they fail silently, store passwords in plain text, keep no audit trail, and nobody is alerted when a job stops running.

BusinessBackup is a self-hosted, open-source backup dashboard for small businesses: define what matters, schedule it, encrypt it, store it somewhere you control, verify every backup, and restore it when you need it — with a clear log of what happened.

## 2. Target users

**Assumption (stated, because the original request left this blank):** the primary users are small businesses, freelancers and startups with 1–50 people and no dedicated IT team.

They typically:

- Store invoices, contracts, customer data, photos, documents, websites and databases on one or two computers or a small server.
- Know that backups matter, but do not have time to maintain scripts or check logs every day.
- Cannot afford to lose a day of work, let alone a week.
- Want to keep their data under their own control, not locked into one vendor.

Secondary users:

- A freelance developer or IT helper who sets BusinessBackup up for several small clients and checks the dashboard for them.
- A contributor who wants a clear, well-tested codebase to improve.

**Explicitly not the target for the MVP:** large enterprises with compliance teams, multi-region disaster-recovery requirements, or petabyte-scale data. The architecture leaves a path to those users, but the MVP does not pretend to serve them.

## 3. Main use cases

1. **Protect a folder.** A shop owner selects the `Invoices` and `Photos` folders. BusinessBackup copies them every night at 02:00, encrypts the archive, checksums it, and stores it on local disk and (optionally) in S3-compatible storage.
2. **Protect a database.** A café with a website selects its PostgreSQL database. BusinessBackup runs `pg_dump` on schedule, or the documented fallback where the dump tool is unavailable, and stores the dump the same way.
3. **Know at a glance.** The owner opens the dashboard and sees: last success, last failure, storage used, next scheduled run, and recent jobs — green, amber, or red, with no log-reading required.
4. **Restore after a mistake.** A file is deleted. The owner finds the backup from yesterday, verifies its checksum, and restores it to a chosen folder (or downloads it), without overwriting the current data unless they choose to.
5. **Prove a backup works.** Every backup is checksum-verified after it is written. A dry-run restore lists what would be restored without writing anything.
6. **Find out when something breaks.** Every job run is logged, and failures are visible on the dashboard and in the audit trail. A silent failure is treated as a defect, not a normal state.
7. **Keep storage under control.** Retention rules keep the last N backups (or the last N days) and prune older ones safely — only after a newer backup has been verified.

## 4. Proposed solution

A self-hosted web application with three parts:

- **Dashboard (web UI):** create, edit and delete backup jobs; see health, history and storage; run a job manually; restore and verify backups.
- **Backup engine (server):** runs file and database jobs on schedule or on demand, compresses, optionally encrypts with AES-256-GCM, checksums with SHA-256, writes to a destination, verifies, and prunes by retention.
- **API (Next.js route handlers):** a small, validated JSON API used by the dashboard. Every route validates its input with Zod, returns structured errors, and never logs secrets.

Principles:

- **Real backups only.** If a step fails, the job is marked failed and the error is shown. Nothing is reported as successful when it was not.
- **Verify, then trust.** Checksum verification after every backup; verification before every restore.
- **Self-hosted first.** No account, no vendor lock-in, no data sent to a third party by default. S3-compatible storage is an option, not a requirement.
- **Simple to operate.** One admin login for the MVP, sensible defaults, clear empty / loading / error states.

## 5. MVP scope

Included in this MVP:

- Dashboard: backup health, last success / failure, storage used, next scheduled run, recent jobs.
- Backup jobs (CRUD) for (a) files / folders and (b) databases — PostgreSQL, MySQL, SQLite.
  - PostgreSQL via `pg_dump` and MySQL via `mysqldump` when those tools are installed.
  - SQLite via `sqlite3 .dump` when available, otherwise a clearly labelled `sqlite-file-copy` fallback (a consistent file copy, recorded as such in the log — never labelled as a dump).
  - Where a dump tool is missing for PostgreSQL / MySQL, the job fails with a clear, actionable error ("install pg_dump …") rather than a fake success.
- Scheduling: manual run plus a cron-style schedule (minute / hour / day / month / weekday, `*` and `*/n`), timezone-aware, stored per job.
- Destinations: local disk (real) and S3-compatible (real, via the AWS SDK v3 S3 client). The S3 destination is a clean `Destination` interface; if credentials or endpoint are not configured, the job fails with a clear error — never a fake success.
- Encryption: AES-256-GCM, key from an environment variable only, never committed. Encrypted backups are labelled as such.
- Integrity: SHA-256 checksum after every backup; verify before restore.
- Retention: keep the last N backups and/or the last N days; prune only verified newer backups.
- Restore: list backups, verify checksum, restore to a chosen location or download, with a dry-run mode.
- Logs, alerts and audit trail for every job run (dashboard-visible; failures are prominent).
- Auth: single-admin login, password hash from an environment variable, HMAC-signed secure session cookie, CSRF protection, rate limiting on login. Multi-user RBAC is documented as a later step, not built in the MVP.
- Responsive, accessible UI: keyboard navigation, labels, focus states, loading / empty / success / failure states, dark mode toggle.
- API routes with Zod validation, structured errors, no sensitive data in logs, no secrets in code.

## 6. Out of scope (for the MVP)

- Automatic cloud backup to a vendor's own storage (BusinessBackup stores to destinations the user configures).
- Multi-user accounts, roles and permissions (single admin only; RBAC path documented).
- Built-in email / SMS / Slack alerting (failures are shown in the dashboard and audit log; alerting integrations are a later milestone).
- Incremental / block-level / deduplicated backups (MVP does full backups per job).
- Cross-region replication, object-lock / immutability, and ransomware-proof storage modes.
- Automatic restore testing on a schedule (manual verify and dry-run restore are in the MVP; scheduled restore tests are a later milestone).
- Mobile apps. The web UI is responsive, but there is no native app.
- Migration tooling from other backup products.

## 7. Recommended tech stack

| Choice                        | Why                                                                                                                       | Alternatives considered               | Trade-offs                                                                                                                                                                                           |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript                    | Catches whole classes of bugs at compile time; the codebase is small enough that types pay for themselves immediately.    | JavaScript, Go, Python                | More build tooling than Python; worth it for a long-lived dashboard.                                                                                                                                 |
| Next.js 14 App Router + React | One framework for UI and API routes; easy local dev and Docker deployment; large contributor pool.                        | Express + separate frontend; Remix    | Next.js adds framework surface area; accepted because it removes the need for a separate API server in the MVP.                                                                                      |
| Tailwind CSS                  | Fast, consistent styling; responsive and dark-mode support without a custom design system.                                | Plain CSS, MUI                        | Utility classes can be verbose; mitigated with small shared components.                                                                                                                              |
| Node.js                       | Same language as the frontend; direct access to `tar`, `pg_dump`, `mysqldump` and `sqlite3` via child processes.          | Go (better for a backup agent binary) | A Go agent is a good future step; for the MVP, one Node.js codebase is simpler to run, test and contribute to.                                                                                       |
| Prisma + SQLite (MVP)         | Typed database access; SQLite needs no database server, so a small business can run the whole product from one container. | PostgreSQL from day one; raw SQL      | SQLite is the right default for self-hosting. The schema is written so the provider can move to PostgreSQL (see §9 and `docs/POSTGRES_MIGRATION.md`); the migration path is documented, not assumed. |
| Zod                           | Runtime validation that matches the TypeScript types; every API input is validated in one place.                          | Joi, manual checks                    | One more dependency; it removes a large class of bad-input bugs.                                                                                                                                     |
| Vitest                        | Fast unit tests that run with the TypeScript code as written.                                                             | Jest                                  | Vitest is simpler to configure for this stack.                                                                                                                                                       |
| Docker                        | One command to run the product anywhere; the same image is used in CI and in deployment docs.                             | Bare-metal install only               | Docker adds a learning step for non-technical users; the local `npm` path is also documented.                                                                                                        |
| AWS SDK v3 (S3 client)        | Real S3-compatible uploads with a maintained, typed client, instead of hand-rolled signing code.                          | Hand-rolled SigV4                     | Hand-rolled signing is error-prone and hard to test; the SDK is the safer choice.                                                                                                                    |

**Why this stack, in one line:** a single TypeScript codebase, a database that needs no server, and a Docker image that runs anywhere — so a small business can actually install it.

## 8. High-level architecture

```
┌─────────────────────────────────────────────────────────────┐
│  Browser (dashboard)                                         │
│  Next.js App Router pages: / (dashboard), /jobs, /backups,   │
│  /login, /settings — server components + small client islands │
└──────────────────────┬──────────────────────────────────────┘
                       │ fetch (same origin, session cookie)
┌──────────────────────▼──────────────────────────────────────┐
│  API routes (src/app/api/…)                                  │
│  Zod validation → auth check → service → Prisma / engine      │
│  Structured errors, no secrets in logs                        │
└──────┬──────────────────┬───────────────────┬───────────────┘
       │                  │                   │
┌──────▼───────┐  ┌───────▼────────┐  ┌──────▼────────┐
│ Backup engine │  │ Scheduler      │  │ Auth / session │
│ src/lib/      │  │ src/lib/       │  │ src/lib/auth   │
│ backup.ts     │  │ scheduler.ts   │  │ .ts            │
│ destinations  │  │ cron matcher + │  │ scrypt hash,   │
│ .ts           │  │ /api/cron/tick │  │ HMAC cookie,   │
│ encryption /  │  │ (CRON_SECRET)  │  │ CSRF, rate     │
│ checksum      │  │                │  │ limit          │
└──────┬────────┘  └────────────────┘  └───────────────┘
       │
┌──────▼──────────────────────────────────────────────────────┐
│ Storage                                                       │
│ SQLite (Prisma) — jobs, backups, logs, audit trail           │
│ Local disk destination — backup files                         │
│ S3-compatible destination — optional, via AWS SDK v3          │
└─────────────────────────────────────────────────────────────┘
```

Key design decisions:

- **The engine is a library, not a framework.** `src/lib/backup.ts` exposes `runBackupJob(job)` and returns a typed result. API routes, the scheduler and tests all call the same function, so there is one code path to test.
- **Destinations are an interface.** `Destination` has `put`, `get`, `delete`, `list`. Local disk is the real implementation today; S3 is the second. A new destination (for example Google Drive) is a new implementation of the same interface, not a rewrite.
- **The database is the source of truth for metadata; the filesystem / object store is the source of truth for backup bytes.** A backup row without a file is an error state, and verification catches it.
- **Scheduling is deliberately boring.** A cron matcher plus a tick endpoint that can be called by the host's cron, `systemd`, or the in-process interval in a long-running server. There is no separate job queue in the MVP; that is a documented scale step.

## 9. Data model

Prisma schema: `prisma/schema.prisma`. SQLite in the MVP, PostgreSQL as the documented migration path.

```
User            id, username (unique), passwordHash, createdAt
                — single admin in the MVP; the model allows more users later.

Destination     id, name, type (LOCAL | S3), path, endpoint, bucket,
                region, accessKeyId (no secret stored in the DB),
                createdAt, updatedAt
                — S3 secret comes from the environment, never the database.

BackupJob       id, name, type (FILE | DATABASE),
                sourcePath (files) / dbType, dbHost, dbPort, dbName,
                dbUser (databases), scheduleCron, timezone,
                destinationId → Destination, retentionCount,
                retentionDays, encryptionEnabled, enabled,
                createdAt, updatedAt

Backup          id, jobId → BackupJob, status
                (PENDING | RUNNING | SUCCESS | FAILED | VERIFIED),
                method (e.g. tar-gz, pg_dump, sqlite-dump,
                sqlite-file-copy), startedAt, finishedAt,
                sizeBytes, checksum (SHA-256), checksumVerified,
                filePath, destinationName, error, createdAt

BackupLog       id, backupId? → Backup, jobId? → BackupJob,
                level (INFO | WARN | ERROR), message, createdAt
                — one row per meaningful event in a run.

AuditLog        id, userId? → User, action, entityType, entityId,
                detail, ipAddress?, createdAt
                — who did what, when (login, create / run / restore).
```

Indexes: `Backup.jobId + createdAt` (history), `BackupLog.backupId + createdAt` (per-run logs), `AuditLog.createdAt` (recent activity).

PostgreSQL migration path (documented in `docs/POSTGRES_MIGRATION.md`): change the Prisma provider and `DATABASE_URL`, run `prisma migrate deploy`, and move the SQLite data with a documented export/import. No application code change is required for the provider switch, because all data access goes through Prisma.

## 10. API design

Base: `/api`. All routes return JSON. Success: `{ "ok": true, "data": … }`. Errors: `{ "ok": false, "error": { "code": "…", "message": "…" } }` with the matching HTTP status. No stack traces or secrets in error responses.

| Route                        | Method               | Purpose                                                                                     | Auth              |
| ---------------------------- | -------------------- | ------------------------------------------------------------------------------------------- | ----------------- |
| `/api/health`                | GET                  | Liveness: `{ ok, version, time }`                                                           | No                |
| `/api/auth/login`            | POST                 | `{ username, password }` → session cookie                                                   | No (rate-limited) |
| `/api/auth/logout`           | POST                 | Clears the session cookie                                                                   | Session           |
| `/api/auth/me`               | GET                  | Current admin, or 401                                                                       | Session           |
| `/api/jobs`                  | GET / POST           | List / create a job (Zod-validated)                                                         | Session           |
| `/api/jobs/[id]`             | GET / PATCH / DELETE | Read / update / delete a job                                                                | Session           |
| `/api/jobs/[id]/run`         | POST                 | Run a job now (async result in the response; long runs are recorded as a Backup row)        | Session + CSRF    |
| `/api/backups`               | GET                  | List backups, newest first, with job name                                                   | Session           |
| `/api/backups/[id]`          | GET                  | One backup with its logs                                                                    | Session           |
| `/api/backups/[id]/verify`   | POST                 | Re-verify the checksum of a stored backup                                                   | Session + CSRF    |
| `/api/backups/[id]/restore`  | POST                 | `{ targetPath }` or `{ download: true }`; dry-run supported                                 | Session + CSRF    |
| `/api/backups/[id]/download` | GET                  | Stream the backup file (decrypted on the fly only if the caller supplies the key — see §11) | Session           |
| `/api/destinations`          | GET / POST           | List / create a destination                                                                 | Session           |
| `/api/cron/tick`             | POST                 | Run due jobs; `Authorization: Bearer <CRON_SECRET>`                                         | Cron secret       |
| `/api/dashboard`             | GET                  | Aggregated health: counts, last success/failure, storage used, next run                     | Session           |

Validation: every POST / PATCH body is parsed with a Zod schema in `src/lib/validation.ts`. Invalid input returns 400 with the field-level errors. Unknown fields are stripped, not stored.

## 11. Authentication and authorization plan

MVP — single admin:

- One admin account, created from environment variables: `ADMIN_USERNAME` and `ADMIN_PASSWORD_HASH`.
- The hash is produced by `npm run hash-password` (Node `scrypt`, per-user salt, 64-byte key) and stored only in `.env`. The plain password is never stored, logged, or committed. A development default exists only when no hash is configured, is clearly labelled as development-only, and must be changed before any real use (the README and `SECURITY.md` say so in plain language).
- Login sets an HTTP-only, `SameSite=Lax`, `Secure` (in production) session cookie: `userId . expiresAt . HMAC-SHA256(userId, expiresAt, SESSION_SECRET)`. Sessions expire after 12 hours.
- Every protected API route checks the session in the API auth helper (`requireAuth()` / `getSessionUser()`), which runs in the Node.js runtime and verifies the HMAC signature. There is no unauthenticated access to jobs, backups, or restore. The Next.js middleware (`src/middleware.ts`) only checks that a session cookie is _present_ and redirects to the login page — it is a convenience, not the security boundary, because the Edge runtime does not provide Node's `crypto` HMAC and verifying there would silently reject every valid session. The cron tick endpoint (`/api/cron/tick`) is exempt from the middleware cookie check because it authenticates with a bearer `CRON_SECRET` instead.
- CSRF: state-changing API calls from the browser must send the `x-csrf-token` header matching the token in the session cookie (double-submit pattern). The cron tick endpoint instead uses a bearer `CRON_SECRET`.
- Rate limiting: login is limited to 5 attempts per 15 minutes per IP (in-memory, documented as the MVP limit; a shared store is a later scale step). Failed logins are logged without recording the password.
- Audit: login, logout, job create / update / delete / run, and restore are written to `AuditLog`.

Later (documented, not built): multiple users, roles (admin / operator / viewer), per-user sessions in the database with revocation, and optional TOTP. The `User` model and `AuditLog.userId` already allow this without a schema redesign.

## 12. Security and privacy concerns

| Risk                        | Mitigation in the MVP                                                                                                                                                                                                                             |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Secrets in code or git      | `.env.example` lists names only; `.gitignore` excludes `.env`, `*.key`, `*.pem`, backup data and the SQLite file. CI checks for committed secrets. No secret is ever logged.                                                                      |
| Weak / default passwords    | `scrypt` hashing, no plain-text passwords, development default clearly labelled and documented as must-change.                                                                                                                                    |
| Session hijacking           | HTTP-only, `SameSite=Lax`, `Secure`-in-production cookies; HMAC-signed, 12-hour expiry; logout clears the cookie.                                                                                                                                 |
| CSRF                        | Double-submit CSRF token on state-changing browser requests.                                                                                                                                                                                      |
| Brute force on login        | Rate limiting (5 / 15 min / IP) and audit logging of failures.                                                                                                                                                                                    |
| Injection (SQL / command)   | All database access through Prisma (parameterised). Shell commands (`tar`, `pg_dump`, `mysqldump`, `sqlite3`) are run with argument arrays, never a shell string, and source paths are validated to be inside an allowed root.                    |
| Path traversal on restore   | Restore targets are validated: the target must be inside the configured restore root, and archive members are checked before extraction (`..` and absolute paths rejected).                                                                       |
| Unencrypted backups         | AES-256-GCM when enabled, key from env only. The key is never written to the database or logs. Encrypted files are labelled; the encryption key is the user's responsibility — if it is lost, the backup cannot be decrypted, and the UI says so. |
| Fake / corrupt backups      | SHA-256 checksum after every write, verification before every restore, and verification on demand. A failed checksum marks the backup failed, not successful.                                                                                     |
| Ransomware reaching backups | Local destination is separate from the source by default, retention keeps older copies, and S3 destinations can use a different bucket / credentials. Immutability (object lock) is out of scope for the MVP and listed as a next step.           |
| Sensitive data in logs      | Logs record job names, paths and statuses — never passwords, keys, database contents, or backup bytes.                                                                                                                                            |
| Privacy                     | Self-hosted: no telemetry, no third-party analytics, no data leaves the machine unless the user configures an S3 destination.                                                                                                                     |

Security review: a checklist is in `SECURITY.md`. Known limitations are listed there honestly rather than hidden.

## 13. Performance and scalability considerations

- Backups are full backups per job in the MVP. That is simple and correct, and it is the right trade for small data volumes (the target user's invoices, documents and small databases). It does not scale to terabytes; incremental backup is a documented later milestone.
- Large folders are streamed through `tar` + gzip rather than loaded into memory. The Node process does not hold a whole backup in RAM.
- The dashboard aggregates with database counts, not by loading every row. Backup lists are paginated.
- The SQLite database is fine for one admin and a few jobs. The PostgreSQL migration path (§9) is the scale step, together with a real job queue (BullMQ / a worker process) when jobs need to run concurrently or survive a restart mid-run.
- S3 uploads use the SDK's streaming upload; local writes are streamed to disk.
- No polling from the browser in the MVP; the dashboard reloads on navigation and after an action. A refresh interval is a small later improvement.

## 14. Testing strategy

- **Unit tests (Vitest, `tests/`):** encryption round-trip and wrong-key failure, SHA-256 checksum, retention pruning (keep N / keep days), cron matching, Zod validation (valid and invalid input), path validation (traversal rejected), and restore-target validation.
- **Integration tests (Vitest, same suite, marked as such):** create a job against a temporary directory, run it, assert a backup file exists, its checksum matches, and a restore reproduces the original files. Database tests use SQLite (real `sqlite3` when available, otherwise the labelled file-copy path) and skip PostgreSQL / MySQL dump tests when those tools are not installed — with a clear skip message, never a fake pass.
- **API tests:** login success / failure, unauthenticated access returns 401, invalid job payload returns 400 with field errors.
- **Manual smoke test (documented in `docs/MANUAL_TEST.md`):** log in, create a file job, run it, verify the backup, restore it to a new folder, confirm the files match, and delete the job. The validation report records what was run and what was not.
- **CI:** GitHub Actions runs install, format check, lint, typecheck, tests and a production build on every push and pull request.
- **What is not tested in the MVP:** real S3 uploads (requires credentials; the S3 client is exercised only behind a configured endpoint, and the interface is tested with the local destination), real PostgreSQL / MySQL dumps in CI (tools are not installed there; the code path is tested with SQLite and the failure path is tested for missing tools).

## 15. Deployment strategy

- **Docker (recommended):** `docker compose up -d` builds the image, mounts `./data` (database + local backups) and `./backups`, and exposes port 3000. Environment is passed from a `.env` file that is never committed. See `docker-compose.yml` and `docs/DEPLOYMENT.md`.
- **Local (development):** `npm install`, copy `.env.example` to `.env`, set the admin hash and encryption key, `npm run db:push`, `npm run dev`.
- **Production checklist (in `docs/DEPLOYMENT.md`):** set a strong `SESSION_SECRET`, a real admin password hash, an encryption key, a `CRON_SECRET`, run behind HTTPS (reverse proxy), keep `./data` on a separate disk or volume, and configure the host cron / scheduler to call `/api/cron/tick`.
- **Upgrades:** `docker compose pull && docker compose up -d` (or `git pull` + rebuild for the local path). Prisma migrations are applied with `prisma migrate deploy`; the SQLite file is kept in the mounted volume, not in the image.

## 16. Risks and trade-offs

- **A backup that has never been restored is not a backup.** Mitigation: verification after every backup, dry-run restore, and the UI prompts the user to test a restore. Residual risk remains and is stated in the UI.
- **Full backups are simple but wasteful.** Accepted for the MVP's data sizes; incremental backup is a later milestone, not a reason to delay shipping a working product.
- **Self-hosting is a feature and a burden.** Users must keep the machine running and keep the encryption key safe. The README says this plainly; a managed hosted version is a possible later product, not part of this open-source MVP.
- **Encryption key loss = data loss.** There is no recovery path by design. The UI and docs warn about this before the first encrypted backup.
- **Single admin, in-memory rate limiting.** Adequate for one admin on one server; not adequate for a team or a multi-instance deployment. The RBAC and shared-store paths are documented.
- **Dependence on external dump tools.** `pg_dump` / `mysqldump` must be installed for those database types. The MVP fails loudly when they are missing instead of pretending to work; the Docker image documents how to add them.
- **No built-in alerting.** A failure is visible in the dashboard and audit log, but nobody is paged. Users who need alerting should check the dashboard daily in the MVP, and alerting is a prioritised next step.

## 17. Milestones and implementation order

1. **M1 — Brief and scaffold:** this document, repo structure, tooling (format / lint / typecheck / tests), CI, and the GitHub publication pack.
2. **M2 — Core data and auth:** Prisma schema, single-admin login, session + CSRF + rate limiting, Zod-validated API skeleton.
3. **M3 — File backups:** job CRUD, local destination, `tar` + gzip, checksum, verification, restore, retention.
4. **M4 — Database backups:** `pg_dump` / `mysqldump` / SQLite paths, with the documented fallbacks and honest failure modes.
5. **M5 — Encryption and S3:** AES-256-GCM, S3-compatible destination via the AWS SDK.
6. **M6 — Scheduling and dashboard:** cron matcher, tick endpoint, dashboard health view, logs and audit trail.
7. **M7 — Review and validate:** tests, build, manual smoke test, security checklist, docs.
8. **M8 — Release:** version 0.1.0, changelog, release notes, publication pack complete. No push to GitHub without the owner's explicit confirmation of repository, branch and changes.
