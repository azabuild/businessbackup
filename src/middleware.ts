import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE } from "./lib/session";

/**
 * Middleware is a convenience redirect only — NOT the security boundary.
 *
 * Why: session verification needs Node's `crypto` (HMAC), which the Edge
 * runtime does not provide. Verifying here would silently reject every
 * valid session. The real check happens in every API route via
 * `requireAuth()` and in every data load via `getSessionUser()`, both of
 * which run in the Node.js runtime and verify the HMAC signature.
 * Middleware only checks that a session cookie is present; a forged or
 * expired cookie still gets a 401 from the API routes.
 */
const PUBLIC_PATHS = ["/login", "/api/health", "/api/auth/login", "/api/cron/tick"];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
    return NextResponse.next();
  }
  if (pathname.startsWith("/_next") || pathname.startsWith("/favicon")) return NextResponse.next();
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { ok: false, error: { code: "unauthorized", message: "Please log in." } },
        { status: 401 },
      );
    }
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
