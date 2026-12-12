import { NextRequest } from "next/server";
import { requireAuth, ok, fail, checkCsrf, audit } from "@/lib/api";
import { prisma } from "@/lib/db";
import { updateJobSchema } from "@/lib/validation";
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await requireAuth();
  if ("response" in auth) return auth.response;
  const job = await prisma.backupJob.findUnique({
    where: { id },
    include: { destination: true, backups: { orderBy: { createdAt: "desc" }, take: 20 } },
  });
  if (!job) return fail("not_found", "Job not found.", 404);
  return ok(job);
}
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await requireAuth();
  if ("response" in auth) return auth.response;
  if (!checkCsrf(req)) return fail("csrf", "Missing or invalid CSRF token.", 403);
  const body = await req.json().catch(() => null);
  const parsed = updateJobSchema.safeParse(body);
  if (!parsed.success)
    return fail(
      "validation_error",
      parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
      400,
    );
  try {
    const job = await prisma.backupJob.update({ where: { id }, data: parsed.data });
    await audit(auth.user.id, "job_updated", "BackupJob", job.id, job.name);
    return ok(job);
  } catch {
    return fail("not_found", "Job not found.", 404);
  }
}
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await requireAuth();
  if ("response" in auth) return auth.response;
  if (!checkCsrf(req)) return fail("csrf", "Missing or invalid CSRF token.", 403);
  try {
    const job = await prisma.backupJob.delete({ where: { id } });
    await audit(auth.user.id, "job_deleted", "BackupJob", job.id, job.name);
    return ok({ deleted: true });
  } catch {
    return fail("not_found", "Job not found.", 404);
  }
}
