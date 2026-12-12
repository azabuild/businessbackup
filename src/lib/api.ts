import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, CSRF_COOKIE } from "./auth";
import { prisma } from "./db";

export function ok(data: unknown, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}
export function fail(code: string, message: string, status = 400) {
  return NextResponse.json({ ok: false, error: { code, message } }, { status });
}

/** Require a logged-in admin. Returns the user or a 401 response (as a tuple). */
export async function requireAuth(): Promise<
  { user: { id: string; username: string } } | { response: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) return { response: fail("unauthorized", "Please log in.", 401) };
  return { user };
}

/** Double-submit CSRF check for state-changing browser requests. */
export function checkCsrf(req: NextRequest): boolean {
  const header = req.headers.get("x-csrf-token");
  const cookie = req.cookies.get(CSRF_COOKIE)?.value;
  return Boolean(header && cookie && header === cookie);
}

export async function audit(
  userId: string | null,
  action: string,
  entityType?: string,
  entityId?: string,
  detail?: string,
  ip?: string | null,
) {
  try {
    await prisma.auditLog.create({
      data: { userId, action, entityType, entityId, detail, ipAddress: ip ?? undefined },
    });
  } catch {
    // Audit logging must never break the request it records.
  }
}

// --- Simple in-memory rate limiting (MVP). One instance, one admin. ---
const attempts = new Map<string, { count: number; resetAt: number }>();
export function rateLimit(key: string, limit = 5, windowMs = 15 * 60 * 1000): boolean {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}
