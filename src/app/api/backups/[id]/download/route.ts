import { NextRequest, NextResponse } from "next/server";
import { requireAuth, fail } from "@/lib/api";
import { openBackupStream } from "@/lib/backup";
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth();
  if ("response" in auth) return auth.response;
  const data = await openBackupStream(params.id);
  if (!data) return fail("not_found", "Backup not found.", 404);
  return new NextResponse(data.stream as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${data.fileName}"`,
      "Content-Length": String(data.sizeBytes),
    },
  });
}
