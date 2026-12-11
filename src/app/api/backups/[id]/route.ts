import { NextRequest } from "next/server";
import { requireAuth, ok, fail } from "@/lib/api";
import { prisma } from "@/lib/db";
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth();
  if ("response" in auth) return auth.response;
  const backup = await prisma.backup.findUnique({
    where: { id: params.id },
    include: { job: true, logs: { orderBy: { createdAt: "asc" } } },
  });
  if (!backup) return fail("not_found", "Backup not found.", 404);
  return ok(backup);
}
