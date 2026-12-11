# PostgreSQL migration path

The MVP uses SQLite so a small business can run the whole product from one
container with no database server. The schema is written so the provider can
move to PostgreSQL without an application-code change — all data access goes
through Prisma.

## When to migrate

- More than one admin or operator needs to use the dashboard.
- You run more than one instance of the app.
- The backup history grows large enough that SQLite locking becomes a
  problem (many concurrent writes).

## Steps

1. Run a PostgreSQL server (for example the official `postgres` Docker
   image) and create an empty database.
2. In `.env`, change:
   ```env
   DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/businessbackup?schema=public"
   ```
3. In `prisma/schema.prisma`, change the datasource provider:
   ```prisma
   datasource db {
     provider = "postgresql"
     url      = env("DATABASE_URL")
   }
   ```
   Note: SQLite uses `@default(cuid())` and `DateTime` the same way, so no
   model changes are needed for this schema.
4. Apply the schema:
   ```bash
   npx prisma db push
   ```
5. Move the data. The simplest honest path for a small installation is:
   export the SQLite tables (for example with `sqlite3 .dump`, or a small
   script that reads each table through Prisma and writes it to the new
   database), then verify row counts per table (`User`, `Destination`,
   `BackupJob`, `Backup`, `BackupLog`, `AuditLog`) before switching over.
   There is no automatic migration script in the MVP — do not switch over
   until the counts match.
6. Restart the app and check the dashboard, jobs, and backup history.

## What does not change

- The API, the backup engine, and the UI are unchanged.
- Backup files themselves are unaffected — they live on disk or in S3, not
  in the database. Only the metadata moves.
