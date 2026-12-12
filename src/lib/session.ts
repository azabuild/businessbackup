import { createHmac, randomBytes, timingSafeEqual } from "crypto";

// Session signing lives here (no database import) so Next.js middleware,
// which runs in the Edge runtime, can verify sessions without Prisma.
export const SESSION_COOKIE = "bb_session";
export const CSRF_COOKIE = "bb_csrf";
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

/** Values that ship in .env.example. They are public, so they must never be
 * accepted as real secrets — a deployment copied straight from the example
 * would otherwise have a session secret and a cron secret that anyone
 * reading the repo already knows. */
export const PLACEHOLDER_SECRETS = new Set([
  "change-me-to-a-long-random-secret",
  "change-me-cron-secret",
]);

export function isPlaceholderSecret(value: string): boolean {
  return PLACEHOLDER_SECRETS.has(value.trim());
}

function sessionSecret(): string {
  const s = process.env.SESSION_SECRET ?? "";
  if (s.length < 16) throw new Error("SESSION_SECRET must be set to a long random value.");
  if (isPlaceholderSecret(s))
    throw new Error(
      "SESSION_SECRET must not be the example value from .env.example — generate a random one with: openssl rand -hex 32",
    );
  return s;
}

export function signSession(userId: string, expiresAt: number): string {
  const payload = `${userId}.${expiresAt}`;
  const sig = createHmac("sha256", sessionSecret()).update(payload).digest("hex");
  return Buffer.from(`${payload}.${sig}`).toString("base64url");
}

export function verifySession(token: string): { userId: string } | null {
  try {
    const decoded = Buffer.from(token, "base64url").toString("utf8");
    const [userId, expires, sig] = decoded.split(".");
    if (!userId || !expires || !sig) return null;
    if (Number(expires) < Date.now()) return null;
    const expected = createHmac("sha256", sessionSecret())
      .update(`${userId}.${expires}`)
      .digest("hex");
    if (!timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    return { userId };
  } catch {
    return null;
  }
}

export function newCsrfToken(): string {
  return randomBytes(24).toString("hex");
}
