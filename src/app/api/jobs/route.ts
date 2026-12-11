import { NextRequest } from "next/server";
import { requireAuth, ok, fail, checkCsrf, audit } from "@/lib/api";
import { prisma } from "@/lib/db";
import { createJobSchema } from "@/lib/validation";
export async function GET() {
  const auth = await requireAuth();
  if ("response" in auth) return auth.response;
  const jobs = await prisma.backupJob.findMany({
    orderBy: { createdAt: "desc" },
    include: { destination: true, backups: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  return ok(jobs);
}
export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if ("response" in auth) return auth.response;
  if (!checkCsrf(req)) return fail("csrf", "Missing or invalid CSRF token.", 403);
  const body = await req.json().catch(() => null);
  const parsed = createJobSchema.safeParse(body);
  if (!parsed.success)
    return fail(
      "validation_error",
      parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
      400,
    );
  const job = await prisma.backupJob.create({ data: parsed.data });
  await audit(auth.user.id, "job_created", "BackupJob", job.id, job.name);
  return ok(job, 201);
}
