import { NextRequest, NextResponse } from "next/server";
import { loginSchema } from "@/lib/validation";
import {
  authenticate,
  ensureAdminUser,
  SESSION_COOKIE,
  CSRF_COOKIE,
  SESSION_TTL_MS,
  signSession,
  newCsrfToken,
  sessionCookieOptions,
} from "@/lib/auth";
import { fail, ok, rateLimit, audit } from "@/lib/api";

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? "unknown";
  if (!rateLimit(`login:${ip}`)) {
    return fail("rate_limited", "Too many login attempts. Please wait 15 minutes.", 429);
  }
  const body = await req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return fail("validation_error", "Username and password are required.", 400);
  const { username, password } = parsed.data;
  const valid = await authenticate(username, password);
  if (!valid) {
    await audit(
      null,
      "login_failed",
      "User",
      undefined,
      `Failed login for username "${username}".`,
    );
    return fail("invalid_credentials", "Username or password is incorrect.", 401);
  }
  const user = await ensureAdminUser();
  const userId = user?.id ?? "dev-admin";
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const res = NextResponse.json({ ok: true, data: { username } });
  res.cookies.set(SESSION_COOKIE, signSession(userId, expiresAt), sessionCookieOptions());
  res.cookies.set(CSRF_COOKIE, newCsrfToken(), { ...sessionCookieOptions(), httpOnly: false });
  await audit(userId, "login", "User", userId);
  return res;
}
