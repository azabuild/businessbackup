# Manual test record

This file records the manual smoke test run for the MVP, so a reviewer can
see exactly what was checked by hand, and what was not.

## Environment

- Machine: Ubuntu 24.04, Node.js v24.22.1, npm 10.9.4
- App: production build (`npm run build` + `next start -p 3100`)
- Database: SQLite, fresh `prisma db push`
- Login: `admin` / `changeme-dev-only` (development default)

## Steps run — 2026-12-12

1. **Health** — `GET /api/health` returned
   `{"ok":true,"data":{"status":"ok","version":"0.1.0", ...}}` with a live
   timestamp. (Note: the first build served a prerendered health response
   with a frozen timestamp. Fixed by adding `export const dynamic =
"force-dynamic"` to the health route and rebuilding.)
2. **Login (good)** — `POST /api/auth/login` with the dev credentials
   returned 200 and set `bb_session` + `bb_csrf` cookies.
3. **Login (bad)** — wrong password returned 401 `invalid_credentials`.
4. **Unauthenticated access** — `GET /api/jobs` without a cookie returned 401.
5. **Create a file job** — "Invoices folder", source `./data/sources/invoices`,
   schedule `0 2 * * *`, encryption on. Returned 201 with the job.
6. **Run the job** — `POST /api/jobs/[id]/run` returned `SUCCESS`,
   method `tar-gz`, size 217 bytes, SHA-256 checksum, and the encrypted
   file `data/backups/invoices-folder-….tar.gz.enc`.
7. **Verify** — `POST /api/backups/[id]/verify` returned `ok: true` with
   the matching checksum.
8. **Dry-run restore** — returned the file list
   `["invoices/", "invoices/INV-001.txt"]` without writing anything.
9. **Real restore** — first attempt failed: `tar` tried to preserve file
   ownership and the container refused the `chown`. Fixed by adding
   `--no-same-owner` to the restore extraction, rebuilding, and re-running.
   The second restore succeeded, and the restored file content matched the
   original exactly (`Invoice INV-001, total 120.00`).
10. **Database job (SQLite)** — a job for `./data/sources/app.db` ran with
    method `sqlite-dump`, status `VERIFIED`.
11. **Database job (PostgreSQL, tool missing)** — `pg_dump` is not
    installed on the test machine. The job failed with a clear message
    ("pg_dump is not installed … Install postgresql-client … No backup was
    created.") and no backup file was created. This is the intended
    behaviour — a fake success would be worse than a clear failure.
12. **Validation** — creating a job with an empty name and a bad cron
    schedule returned 400 with field-level errors.
13. **CSRF** — a state-changing request without the `x-csrf-token` header
    returned 403.
14. **Cron tick** — without a secret: 401. With a bad secret: 401. With
    the correct `CRON_SECRET`: 200 `{"run":0,"failed":0,"skipped":[]}`
    (no jobs were due at that minute, which is correct).
15. **Dashboard** — `GET /api/dashboard` returned jobs, backups, storage,
    last success, and the next run.

## Not verified by hand

- **Real S3 uploads.** No S3 credentials were available in the test
  environment. The S3 destination is implemented with the AWS SDK v3 S3
  client, and the local destination is fully tested; S3 needs a configured
  bucket and credentials to verify end-to-end.
- **Real PostgreSQL / MySQL dumps.** The tools are not installed on the
  test machine, so only the honest-failure path was verified. The dump
  commands are the standard `pg_dump` / `mysqldump` invocations; the
  Docker image installs both clients.
- **The web UI in a browser.** Pages were verified through the API and the
  production build (all 17 routes generated). The dashboard, jobs, backups
  and settings pages were not clicked through in a browser in this run.
- **Multi-user / RBAC.** Out of scope for the MVP (single admin only).
