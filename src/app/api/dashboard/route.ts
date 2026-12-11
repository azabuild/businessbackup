import { requireAuth, ok } from "@/lib/api";
import { prisma } from "@/lib/db";
import { nextRun } from "@/lib/cron";
export async function GET() {
  const auth = await requireAuth();
  if ("response" in auth) return auth.response;
  const [jobs, backups, failed, totalSize] = await Promise.all([
    prisma.backupJob.count(),
    prisma.backup.count({ where: { status: { in: ["SUCCESS", "VERIFIED"] } } }),
    prisma.backup.count({ where: { status: "FAILED" } }),
    prisma.backup.aggregate({
      _sum: { sizeBytes: true },
      where: { status: { in: ["SUCCESS", "VERIFIED"] } },
    }),
  ]);
  const lastSuccess = await prisma.backup.findFirst({
    where: { status: { in: ["SUCCESS", "VERIFIED"] } },
    orderBy: { createdAt: "desc" },
    include: { job: true },
  });
  const lastFailure = await prisma.backup.findFirst({
    where: { status: "FAILED" },
    orderBy: { createdAt: "desc" },
    include: { job: true },
  });
  const recent = await prisma.backup.findMany({
    orderBy: { createdAt: "desc" },
    take: 10,
    include: { job: true },
  });
  const enabledJobs = await prisma.backupJob.findMany({ where: { enabled: true } });
  const nextRuns = enabledJobs
    .map((j) => ({
      job: j.name,
      at: nextRun(j.scheduleCron, new Date(), j.timezone)?.toISOString() ?? null,
    }))
    .filter((r) => r.at);
  nextRuns.sort((a, b) => String(a.at).localeCompare(String(b.at)));
  return ok({
    jobs,
    backups,
    failed,
    storageBytes: totalSize._sum.sizeBytes ?? 0,
    lastSuccess,
    lastFailure,
    recent,
    nextRun: nextRuns[0] ?? null,
  });
}
