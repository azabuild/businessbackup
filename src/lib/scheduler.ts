import { prisma } from "./db";
import { cronMatchesInTimezone } from "./cron";
import { runBackupJob } from "./backup";

/** Run every enabled job whose cron schedule matches `at` (checked to the minute). */
export async function runDueJobs(
  at: Date = new Date(),
): Promise<{ run: number; failed: number; skipped: string[] }> {
  const jobs = await prisma.backupJob.findMany({
    where: { enabled: true },
    include: { destination: true },
  });
  let run = 0;
  let failed = 0;
  const skipped: string[] = [];
  for (const job of jobs) {
    if (!cronMatchesInTimezone(job.scheduleCron, at, job.timezone)) continue;
    // Skip if this job already ran in the last 50 seconds (avoid double-runs).
    const recent = await prisma.backup.findFirst({
      where: { jobId: job.id, createdAt: { gte: new Date(at.getTime() - 50_000) } },
    });
    if (recent) {
      skipped.push(job.name);
      continue;
    }
    const result = await runBackupJob(job as never);
    run += 1;
    if (result.status === "FAILED") failed += 1;
  }
  return { run, failed, skipped };
}
