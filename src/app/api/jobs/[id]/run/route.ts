import { NextRequest } from "next/server";
import { requireAuth, ok, fail, checkCsrf, audit } from "@/lib/api";
import { prisma } from "@/lib/db";
import { runBackupJob } from "@/lib/backup";
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await requireAuth();
  if ("response" in auth) return auth.response;
  if (!checkCsrf(req)) return fail("csrf", "Missing or invalid CSRF token.", 403);
  const job = await prisma.backupJob.findUnique({
    where: { id },
    include: { destination: true },
  });
  if (!job) return fail("not_found", "Job not found.", 404);
  const result = await runBackupJob(job as never);
  await audit(auth.user.id, "job_run", "BackupJob", job.id, `${job.name}: ${result.status}`);
  if (result.status === "FAILED") return ok(result, 200);
  return ok(result);
}
