import { NextRequest } from "next/server";
import { requireAuth, ok, fail, checkCsrf, audit } from "@/lib/api";
import { prisma } from "@/lib/db";
import { createDestinationSchema } from "@/lib/validation";
export async function GET() {
  const auth = await requireAuth();
  if ("response" in auth) return auth.response;
  return ok(await prisma.destination.findMany({ orderBy: { createdAt: "desc" } }));
}
export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if ("response" in auth) return auth.response;
  if (!checkCsrf(req)) return fail("csrf", "Missing or invalid CSRF token.", 403);
  const body = await req.json().catch(() => null);
  const parsed = createDestinationSchema.safeParse(body);
  if (!parsed.success)
    return fail(
      "validation_error",
      parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
      400,
    );
  const dest = await prisma.destination.create({ data: parsed.data });
  await audit(auth.user.id, "destination_created", "Destination", dest.id, dest.name);
  return ok(dest, 201);
}
