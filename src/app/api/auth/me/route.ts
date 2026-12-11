import { requireAuth, ok } from "@/lib/api";
export async function GET() {
  const auth = await requireAuth();
  if ("response" in auth) return auth.response;
  return ok({ id: auth.user.id, username: auth.user.username });
}
