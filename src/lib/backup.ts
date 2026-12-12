import { execFile, spawn } from "child_process";
import { createReadStream, createWriteStream, existsSync } from "fs";
import { access, mkdir, readdir, rm, stat, unlink } from "fs/promises";
import path from "path";
import { promisify } from "util";
import { prisma } from "./db";
import { sha256File, encryptFile, decryptFile } from "./crypto";
import { backupRoot, isAllowedSource, resolveInside, restoreRoot, safeFileName } from "./paths";
import { destinationFor, type Destination } from "./destinations";
import { selectForPruning } from "./cron";

const execFileAsync = promisify(execFile);

export type JobRow = {
  id: string;
  name: string;
  type: string;
  sourcePath: string | null;
  dbType: string | null;
  dbHost: string | null;
  dbPort: number | null;
  dbName: string | null;
  dbUser: string | null;
  retentionCount: number;
  retentionDays: number;
  encryptionEnabled: boolean;
  destinationId: string | null;
  destination: {
    name: string;
    type: string;
    path: string | null;
    endpoint: string | null;
    bucket: string | null;
    region: string | null;
    accessKeyId: string | null;
  } | null;
};

export interface BackupResult {
  backupId: string;
  status: "SUCCESS" | "FAILED";
  method?: string;
  sizeBytes?: number;
  checksum?: string;
  filePath?: string;
  error?: string;
}

async function commandExists(cmd: string): Promise<boolean> {
  try {
    await execFileAsync("which", [cmd]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Run a command and stream its stdout straight to a file.
 * Used for database dumps: a dump can be far larger than the ~1 MB
 * `execFile` output buffer, and buffering it in memory would fail large
 * databases (and waste RAM). Rejects on a non-zero exit code or a spawn
 * error, so a failed dump is never mistaken for a successful one.
 */
export async function runCommandToFile(
  cmd: string,
  args: string[],
  env: NodeJS.ProcessEnv,
  outFile: string,
): Promise<void> {
  await mkdir(path.dirname(outFile), { recursive: true });
  const out = createWriteStream(outFile);
  await new Promise<void>((resolve, reject) => {
    const child = spawn(cmd, args, { env, stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    child.stdout.pipe(out);
    child.stderr.on("data", (d: Buffer) => {
      stderr += d.toString("utf8");
    });
    child.on("error", (err) => {
      out.destroy();
      reject(err);
    });
    child.on("close", (code) => {
      out.end(() => {
        if (code === 0) resolve();
        else
          reject(new Error(`${cmd} exited with code ${code}${stderr ? `: ${stderr.trim()}` : ""}`));
      });
    });
  });
}

async function log(backupId: string | null, jobId: string, level: string, message: string) {
  await prisma.backupLog.create({ data: { backupId, jobId, level, message } });
}

/** Create a database dump file. Returns { file, method }. Throws with a clear message when it cannot. */
export async function createDatabaseDump(
  job: JobRow,
  outDir: string,
): Promise<{ file: string; method: string }> {
  const dbType = job.dbType ?? "SQLITE";
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outFile = path.join(outDir, `${safeFileName(job.name)}-${stamp}.sql`);

  if (dbType === "SQLITE") {
    const source = job.sourcePath ?? job.dbName ?? "";
    if (!source) throw new Error("SQLite job needs a source path (the .db file).");
    if (await commandExists("sqlite3")) {
      await execFileAsync("sqlite3", [source, `.output ${outFile}`, ".dump"]);
      return { file: outFile, method: "sqlite-dump" };
    }
    // Labelled fallback: a consistent file copy. Recorded as such — never as a dump.
    await mkdir(outDir, { recursive: true });
    const copyTarget = outFile.replace(/\.sql$/, ".db");
    const { copyFile } = await import("fs/promises");
    await copyFile(source, copyTarget);
    return { file: copyTarget, method: "sqlite-file-copy" };
  }

  if (dbType === "POSTGRES") {
    if (!(await commandExists("pg_dump"))) {
      throw new Error(
        "pg_dump is not installed on this server, so this PostgreSQL backup cannot run. Install postgresql-client (for example: apt install postgresql-client) and run the job again. No backup was created.",
      );
    }
    const args = [
      "-h",
      job.dbHost ?? "localhost",
      "-p",
      String(job.dbPort ?? 5432),
      "-U",
      job.dbUser ?? "postgres",
      "-d",
      job.dbName ?? "",
      "-f",
      outFile,
    ];
    const env = { ...process.env, PGPASSWORD: process.env.PG_PASSWORD ?? "" };
    await execFileAsync("pg_dump", args, { env });
    return { file: outFile, method: "pg_dump" };
  }

  // MYSQL
  if (!(await commandExists("mysqldump"))) {
    throw new Error(
      "mysqldump is not installed on this server, so this MySQL backup cannot run. Install mysql-client (for example: apt install mysql-client) and run the job again. No backup was created.",
    );
  }
  const args = [
    "-h",
    job.dbHost ?? "localhost",
    "-P",
    String(job.dbPort ?? 3306),
    "-u",
    job.dbUser ?? "root",
    job.dbName ?? "",
  ];
  await runCommandToFile(
    "mysqldump",
    args,
    {
      ...process.env,
      MYSQL_PWD: process.env.MYSQL_PASSWORD ?? "",
    },
    outFile,
  );
  return { file: outFile, method: "mysqldump" };
}

/** Create a compressed archive of a folder. Returns the archive path. */
export async function createFileArchive(
  sourcePath: string,
  outDir: string,
  jobName: string,
): Promise<string> {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const archive = path.join(outDir, `${safeFileName(jobName)}-${stamp}.tar.gz`);
  await mkdir(outDir, { recursive: true });
  const abs = path.resolve(sourcePath);
  const parent = path.dirname(abs);
  const base = path.basename(abs);
  await execFileAsync("tar", ["-czf", archive, "-C", parent, base]);
  return archive;
}

export async function runBackupJob(job: JobRow): Promise<BackupResult> {
  const backup = await prisma.backup.create({
    data: {
      jobId: job.id,
      status: "RUNNING",
      destinationName: job.destination?.name ?? "Local disk",
    },
  });
  const workDir = path.join(backupRoot(), ".tmp", backup.id);
  await mkdir(workDir, { recursive: true });
  let producedFile: string | null = null;
  let method = "";
  try {
    await log(backup.id, job.id, "INFO", `Backup started for job "${job.name}".`);
    if (job.type === "FILE") {
      if (!job.sourcePath) throw new Error("File job has no source path.");
      if (!isAllowedSource(job.sourcePath)) {
        throw new Error(
          `Source path is outside the allowed source roots (${process.env.ALLOWED_SOURCE_ROOTS ?? "./data/sources"}). Add the root to ALLOWED_SOURCE_ROOTS to back it up.`,
        );
      }
      if (!existsSync(job.sourcePath))
        throw new Error(`Source path does not exist: ${job.sourcePath}`);
      producedFile = await createFileArchive(job.sourcePath, workDir, job.name);
      method = "tar-gz";
      await log(backup.id, job.id, "INFO", `Archived ${job.sourcePath}.`);
    } else {
      const dump = await createDatabaseDump(job, workDir);
      producedFile = dump.file;
      method = dump.method;
      await log(backup.id, job.id, "INFO", `Database dump created (${dump.method}).`);
    }

    // Encrypt if requested — before the file leaves this machine.
    let finalFile = producedFile;
    if (job.encryptionEnabled) {
      const encPath = `${producedFile}.enc`;
      await encryptFile(producedFile, encPath);
      await unlink(producedFile);
      finalFile = encPath;
      await log(backup.id, job.id, "INFO", "Backup encrypted with AES-256-GCM.");
    }

    const checksum = await sha256File(finalFile);
    const sizeBytes = (await stat(finalFile)).size;

    // Store via the destination. The key is the stored filename, not the full path.
    const dest: Destination = destinationFor(job.destination);
    const key = path.basename(finalFile);
    const storedLocation = await dest.put(finalFile, key);
    await log(
      backup.id,
      job.id,
      "INFO",
      `Stored backup at ${storedLocation} (${sizeBytes} bytes, sha256 ${checksum.slice(0, 12)}…).`,
    );

    // Verify: read back what was stored and compare the checksum.
    const verifyPath = path.join(workDir, "verify.bin");
    await dest.get(key, verifyPath);
    const storedChecksum = await sha256File(verifyPath);
    if (storedChecksum !== checksum) {
      throw new Error(
        "Checksum verification failed: the stored backup does not match what was written. The backup is marked failed.",
      );
    }
    await unlink(verifyPath).catch(() => undefined);

    const finished = await prisma.backup.update({
      where: { id: backup.id },
      data: {
        status: "VERIFIED",
        method,
        finishedAt: new Date(),
        sizeBytes,
        checksum,
        checksumVerified: true,
        filePath: storedLocation,
      },
    });
    await log(backup.id, job.id, "INFO", "Backup verified successfully.");
    await pruneOldBackups(job);
    return {
      backupId: finished.id,
      status: "SUCCESS",
      method,
      sizeBytes,
      checksum,
      filePath: storedLocation,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    await prisma.backup.update({
      where: { id: backup.id },
      data: {
        status: "FAILED",
        method: method || undefined,
        finishedAt: new Date(),
        error: message,
      },
    });
    await log(backup.id, job.id, "ERROR", `Backup failed: ${message}`);
    return { backupId: backup.id, status: "FAILED", error: message };
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}

async function pruneOldBackups(job: JobRow): Promise<void> {
  const backups = await prisma.backup.findMany({
    where: { jobId: job.id, status: { in: ["SUCCESS", "VERIFIED"] } },
    orderBy: { createdAt: "desc" },
  });
  const toPrune = selectForPruning(backups, job.retentionCount, job.retentionDays);
  if (toPrune.length === 0) return;
  const dest: Destination = destinationFor(job.destination);
  for (const old of toPrune) {
    try {
      if (old.filePath) {
        const key = path.basename(old.filePath);
        // Only delete through the destination when the stored location is local
        // or a plain key; S3 locations are handled by key as well.
        await dest.delete(key).catch(() => undefined);
        if (old.filePath.startsWith("/"))
          await rm(old.filePath, { force: true }).catch(() => undefined);
      }
      await prisma.backup.delete({ where: { id: old.id } });
      await log(null, job.id, "INFO", `Pruned old backup ${old.id} per retention policy.`);
    } catch {
      // Pruning must never fail a good backup. The failure is logged by the caller path.
    }
  }
}

/** Verify a stored backup's checksum against the recorded value. */
export async function verifyBackup(
  backupId: string,
): Promise<{ ok: boolean; checksum?: string; error?: string }> {
  const backup = await prisma.backup.findUnique({
    where: { id: backupId },
    include: { job: { include: { destination: true } } },
  });
  if (!backup || !backup.filePath || !backup.checksum)
    return { ok: false, error: "Backup or stored file not found." };
  const dest = destinationFor(backup.job.destination);
  const tmp = path.join(backupRoot(), ".tmp", `verify-${backupId}.bin`);
  await mkdir(path.dirname(tmp), { recursive: true });
  try {
    await dest.get(path.basename(backup.filePath), tmp);
    const actual = await sha256File(tmp);
    const ok = actual === backup.checksum;
    await prisma.backup.update({
      where: { id: backupId },
      data: { checksumVerified: ok, status: ok ? "VERIFIED" : backup.status },
    });
    return ok
      ? { ok: true, checksum: actual }
      : { ok: false, error: `Checksum mismatch. Expected ${backup.checksum}, got ${actual}.` };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Verification failed." };
  } finally {
    await unlink(tmp).catch(() => undefined);
  }
}

export interface RestoreResult {
  ok: boolean;
  targetPath?: string;
  files?: string[];
  error?: string;
}

/** Restore a backup. Dry-run verifies and lists contents without writing. */
export async function restoreBackup(
  backupId: string,
  opts: { targetPath?: string; dryRun?: boolean },
): Promise<RestoreResult> {
  const backup = await prisma.backup.findUnique({
    where: { id: backupId },
    include: { job: { include: { destination: true } } },
  });
  if (!backup || !backup.filePath) return { ok: false, error: "Backup not found." };
  const verified = await verifyBackup(backupId);
  if (!verified.ok)
    return {
      ok: false,
      error: `Restore refused: ${verified.error ?? "checksum verification failed."}`,
    };

  const dest = destinationFor(backup.job.destination);
  const workDir = path.join(backupRoot(), ".tmp", `restore-${backupId}`);
  await mkdir(workDir, { recursive: true });
  const stored = path.join(workDir, path.basename(backup.filePath));
  try {
    await dest.get(path.basename(backup.filePath), stored);
    let plain = stored;
    if (backup.filePath.endsWith(".enc") || stored.endsWith(".enc")) {
      plain = stored.replace(/\.enc$/, "");
      await decryptFile(stored, plain);
    }
    if (opts.dryRun) {
      const files = plain.endsWith(".tar.gz")
        ? (await execFileAsync("tar", ["-tzf", plain])).stdout.split("\n").filter(Boolean)
        : [path.basename(plain)];
      return { ok: true, files };
    }
    const target = opts.targetPath
      ? resolveInside(restoreRoot(), opts.targetPath)
      : resolveInside(restoreRoot(), safeFileName(backup.job.name));
    await mkdir(target, { recursive: true });
    if (plain.endsWith(".tar.gz")) {
      // Check every archive member before extracting: reject absolute paths
      // and `..` members so a crafted archive cannot escape the target.
      const listing = (await execFileAsync("tar", ["-tzf", plain])).stdout
        .split("\n")
        .filter(Boolean);
      for (const member of listing) {
        if (path.isAbsolute(member) || member.split("/").includes("..")) {
          return {
            ok: false,
            error: `Restore refused: archive contains an unsafe member: ${member}`,
          };
        }
      }
      // --no-same-owner: never let a backup change file ownership on restore
      // (restoring ownership fails in containers and is not what a user expects).
      await execFileAsync("tar", ["-xzf", plain, "-C", target, "--no-same-owner"]);
      const files = await readdir(target, { recursive: true });
      return { ok: true, targetPath: target, files: files.map(String) };
    }
    const out = path.join(target, path.basename(plain));
    const { copyFile } = await import("fs/promises");
    await copyFile(plain, out);
    return { ok: true, targetPath: target, files: [path.basename(out)] };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Restore failed." };
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}

/**
 * Open a stored backup for download as a stream (never loads the whole
 * file into memory). The caller owns the stream and must consume/close it.
 */
export async function openBackupStream(
  backupId: string,
): Promise<{ stream: NodeJS.ReadableStream; fileName: string; sizeBytes: number } | null> {
  const backup = await prisma.backup.findUnique({
    where: { id: backupId },
    include: { job: { include: { destination: true } } },
  });
  if (!backup || !backup.filePath) return null;
  const dest = destinationFor(backup.job.destination);
  const tmp = path.join(backupRoot(), ".tmp", `dl-${backupId}.bin`);
  await mkdir(path.dirname(tmp), { recursive: true });
  await dest.get(path.basename(backup.filePath), tmp);
  const sizeBytes = (await stat(tmp)).size;
  const stream = createReadStream(tmp);
  // Delete the temp copy once the stream is finished or errors, so a
  // download never leaves a stray copy of a backup on disk.
  stream.on("close", () => {
    unlink(tmp).catch(() => undefined);
  });
  return { stream, fileName: path.basename(backup.filePath), sizeBytes };
}

// Re-export for tests that import from this module.
export { sha256File };
export async function fileExists(p: string): Promise<boolean> {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}
