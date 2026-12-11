import { requireAuth, ok } from "@/lib/api";
import { prisma } from "@/lib/db";
export async function GET() {
  const auth = await requireAuth();
  if ("response" in auth) return auth.response;
  const backups = await prisma.backup.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { job: true },
  });
  return ok(backups);
}
