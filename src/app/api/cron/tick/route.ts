import { NextRequest } from "next/server";
import { fail, ok } from "@/lib/api";
import { runDueJobs } from "@/lib/scheduler";
import { isPlaceholderSecret } from "@/lib/session";
export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET ?? "";
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || isPlaceholderSecret(secret) || auth !== `Bearer ${secret}`)
    return fail("unauthorized", "Invalid cron secret.", 401);
  const result = await runDueJobs(new Date());
  return ok(result);
}
