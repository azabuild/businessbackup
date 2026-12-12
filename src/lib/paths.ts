import path from "path";

/** Absolute roots, resolved from the project directory. */
export function backupRoot(): string {
  return path.resolve(process.cwd(), process.env.BACKUP_ROOT ?? "./data/backups");
}
export function restoreRoot(): string {
  return path.resolve(process.cwd(), process.env.RESTORE_ROOT ?? "./data/restores");
}
export function allowedSourceRoots(): string[] {
  const raw = process.env.ALLOWED_SOURCE_ROOTS ?? "./data/sources";
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => path.resolve(process.cwd(), s));
}

/**
 * Resolve `candidate` under `root` and reject anything that escapes it
 * (path traversal, `..`, absolute paths). Returns the absolute path.
 */
export function resolveInside(root: string, candidate: string): string {
  const absRoot = path.resolve(root);
  const abs = path.resolve(absRoot, candidate);
  if (abs !== absRoot && !abs.startsWith(absRoot + path.sep)) {
    throw new Error(`Path escapes the allowed directory: ${candidate}`);
  }
  return abs;
}

/** True if `candidate` is inside one of the allowed source roots (or is a root itself). */
export function isAllowedSource(candidate: string): boolean {
  const abs = path.resolve(candidate);
  return allowedSourceRoots().some((root) => abs === root || abs.startsWith(root + path.sep));
}

/** Sanitise a job/backup name for use in a filename. */
export function safeFileName(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "backup"
  );
}
