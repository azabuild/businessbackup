import { NextRequest } from "next/server";
import { requireAuth, ok, fail, checkCsrf, audit } from "@/lib/api";
import { restoreSchema } from "@/lib/validation";
import { restoreBackup } from "@/lib/backup";
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await requireAuth();
  if ("response" in auth) return auth.response;
  if (!checkCsrf(req)) return fail("csrf", "Missing or invalid CSRF token.", 403);
  const body = await req.json().catch(() => null);
  const parsed = restoreSchema.safeParse(body ?? {});
  if (!parsed.success)
    return fail(
      "validation_error",
      parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
      400,
    );
  const result = await restoreBackup(id, parsed.data);
  if (!result.ok) return fail("restore_failed", result.error ?? "Restore failed.", 400);
  await audit(
    auth.user.id,
    "backup_restored",
    "Backup",
    id,
    `Restored to ${result.targetPath ?? "download"}${parsed.data.dryRun ? " (dry run)" : ""}.`,
  );
  return ok(result);
}
