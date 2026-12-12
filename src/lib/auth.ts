import { cookies } from "next/headers";
import { prisma } from "./db";
import { verifyPassword } from "./crypto";
import { SESSION_COOKIE, SESSION_TTL_MS, signSession, verifySession } from "./session";

export {
  SESSION_COOKIE,
  CSRF_COOKIE,
  SESSION_TTL_MS,
  signSession,
  verifySession,
  newCsrfToken,
} from "./session";

export async function getSessionUser(): Promise<{ id: string; username: string } | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = verifySession(token);
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  return user ? { id: user.id, username: user.username } : null;
}

/** Create the admin user from env on first use. Returns null if no hash is configured. */
export async function ensureAdminUser(): Promise<{
  id: string;
  username: string;
  passwordHash: string;
} | null> {
  const username = process.env.ADMIN_USERNAME ?? "admin";
  const hash = process.env.ADMIN_PASSWORD_HASH ?? "";
  const existing = await prisma.user.findUnique({ where: { username } });
  if (existing) return existing;
  if (!hash) return null; // Dev fallback is handled by the login route with a clear warning.
  return prisma.user.create({ data: { username, passwordHash: hash } });
}

export async function authenticate(username: string, password: string): Promise<boolean> {
  const user = await ensureAdminUser();
  if (!user) {
    // Development-only fallback. Production deployments must set ADMIN_PASSWORD_HASH.
    // This is deliberately loud: it only works with the documented dev password.
    if (process.env.NODE_ENV === "production") return false;
    return username === (process.env.ADMIN_USERNAME ?? "admin") && password === "changeme-dev-only";
  }
  if (user.username !== username) return false;
  return verifyPassword(password, user.passwordHash);
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  };
}
