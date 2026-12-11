# Security Policy

## Supported versions

| Version | Supported                                                  |
| ------- | ---------------------------------------------------------- |
| 0.1.x   | Yes — this is the current MVP. Security fixes are welcome. |

## Reporting a vulnerability

**Do not open a public GitHub issue for a security problem.**

Please report it privately to the project owner, Aza Ashraful (@azabuild),
through GitHub (open a private security advisory if the repository has them
enabled, or contact the owner directly). Include:

- What the issue is and where it is (file / route / feature)
- How it can be reproduced, if you can do so safely
- What you think the impact is

You will get a response as soon as the owner can review it. Please give the
project a reasonable time to fix the issue before disclosing it publicly.

## Security design (what the MVP does)

- **Secrets:** all secrets come from environment variables. `.env` is
  git-ignored. No secret is ever logged or committed. The example values in
  `.env.example` are rejected at runtime — copy the file and generate real
  secrets (see the README).
- **Passwords:** admin passwords are hashed with scrypt (per-user salt).
  Plain passwords are never stored.
- **Sessions:** HMAC-signed, HTTP-only, `SameSite=Lax`, `Secure` in
  production, 12-hour expiry.
- **CSRF:** double-submit token on state-changing browser requests.
- **Login rate limiting:** 5 attempts per 15 minutes per IP (in-memory in
  the MVP).
- **Injection:** all database access goes through Prisma (parameterised
  queries). Shell commands (`tar`, `pg_dump`, `mysqldump`, `sqlite3`) are
  run with argument arrays, never a shell string.
- **Path traversal:** restore targets must be inside the configured restore
  root, and archive members are checked before extraction.
- **Encryption:** AES-256-GCM, key from the environment only. If the key is
  lost, encrypted backups cannot be decrypted — there is no recovery, by
  design, and the UI says so.
- **Integrity:** SHA-256 checksum after every backup, verified before every
  restore.
- **Middleware note:** the Next.js middleware only checks that a session
  cookie is _present_; it does not verify the signature, because the Edge
  runtime does not provide Node's `crypto` HMAC. The real verification
  happens in every API route (`requireAuth()`) and in `getSessionUser()`,
  in the Node.js runtime. A forged cookie gets a 401 from the API.

## Known limitations (stated honestly)

- Single admin only; no multi-user RBAC yet.
- Login rate limiting is in-memory (one instance). A multi-instance
  deployment needs a shared store.
- No built-in alerting for failed backups — failures are shown in the
  dashboard and audit log.
- No object-lock / immutability mode yet, so backups stored on the same
  machine are not ransomware-proof on their own. Keep a copy off the
  machine you are backing up.
- The development default login (`admin` / `changeme-dev-only`) must be
  replaced before any real use.
