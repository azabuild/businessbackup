# Deployment

## Docker (recommended)

```bash
cp .env.example .env
# Edit .env — see the production checklist below.
docker compose up -d
# Open http://localhost:3000
```

The `./data` directory is mounted into the container. It holds the SQLite
database, local backups, restores, and the sample source folders. **Back it
up, and keep at least one backup copy off this machine.**

To update:

```bash
docker compose pull   # only if you publish the image somewhere
docker compose up -d --build
```

## Local (without Docker)

```bash
npm install
cp .env.example .env
npm run db:push
npm run build
npm start
```

## Production checklist

- [ ] `SESSION_SECRET` is a long random value (`openssl rand -hex 32`).
- [ ] `CRON_SECRET` is a long random value.
- [ ] `BACKUP_ENCRYPTION_KEY` is set (64 hex chars) if any job uses encryption.
- [ ] `ADMIN_PASSWORD_HASH` was generated with `npm run hash-password`.
      The development default (`admin` / `changeme-dev-only`) is **not** in use.
- [ ] The app runs behind HTTPS (for example Nginx or Caddy as a reverse
      proxy). Session cookies are `Secure` in production.
- [ ] `./data` is on a separate disk or volume from the data being backed up,
      where possible.
- [ ] The scheduler is configured (below).
- [ ] A restore has been tested at least once (see `docs/MANUAL_TEST.md`).

## Scheduling

The in-app scheduler does not run jobs by itself. Configure the host to call
the tick endpoint once a minute:

```cron
* * * * * curl -s -X POST http://localhost:3000/api/cron/tick -H "Authorization: Bearer $CRON_SECRET" > /dev/null
```

Or with systemd, a `systemd` timer that runs the same `curl` command.
Only jobs whose cron schedule matches the current minute, and that have not
already run in the last 50 seconds, are started. The endpoint returns
`{ "run": n, "failed": n, "skipped": [...] }`.

## Backing up the backup server

BusinessBackup protects your business data, but the backup server itself
needs care too:

- Copy `./data` (database + local backups) to somewhere else regularly.
- Store the encryption key separately from the backups. If the key is lost,
  encrypted backups cannot be decrypted.
- Test a restore monthly. A backup you have never restored is a guess.

## Upgrades

1. Stop the container (`docker compose down`).
2. Pull the new code (`git pull`).
3. Start it again (`docker compose up -d --build`).
   Prisma migrations are applied on container start (`prisma db push`).
4. Check the dashboard: the last backup should still be listed, and a
   manual run should succeed.
