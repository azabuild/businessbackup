# Contributing to BusinessBackup

Thank you for considering a contribution. BusinessBackup is a small, practical tool, and good contributions are the ones that keep it simple, honest, and reliable.

## How to contribute

1. Fork the repository and create a branch from `main`:
   `git checkout -b feat/short-description` (or `fix/…`, `docs/…`).
2. Make small, focused changes. One change per pull request, please.
3. Run the checks before you open the pull request:
   ```bash
   npm run format
   npm run lint
   npm run typecheck
   npm test
   npm run build
   ```
4. Update the documentation if your change affects behaviour, configuration, or the UI.
5. Open a pull request using the pull-request template. Describe what changed, why, and how you tested it.

## Code guidelines

- TypeScript, strict mode. No `any` without a comment explaining why.
- Validate all API input with Zod. Never trust client input.
- Never log secrets, passwords, keys, or backup contents.
- Never report a backup as successful when a step failed. If you are unsure whether something worked, mark it failed and say why.
- Keep functions small and focused. Prefer the existing patterns in `src/lib/` — the backup engine is a library (`runBackupJob`), and API routes, the scheduler and tests all call the same function.
- Accessibility matters: labels on every input, focus states, keyboard navigation, and loading / empty / error states for every view.

## Reporting bugs

Use the bug-report issue template. Include: what you did, what you expected, what happened (including the exact error message), and your environment (OS, Node version, Docker or local install).

## Security issues

Do **not** open a public issue for a security problem. See `SECURITY.md`.

## Code of Conduct

This project follows the Contributor Covenant — see `CODE_OF_CONDUCT.md`. Be kind, be honest, and assume good faith.
