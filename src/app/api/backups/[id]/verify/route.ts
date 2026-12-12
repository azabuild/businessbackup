import { NextRequest } from "next/server";
import { requireAuth, ok, fail, checkCsrf } from "@/lib/api";
import { verifyBackup } from "@/lib/backup";
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await requireAuth();
  if ("response" in auth) return auth.response;
  if (!checkCsrf(req)) return fail("csrf", "Missing or invalid CSRF token.", 403);
  const result = await verifyBackup(id);
  return ok(result);
}
