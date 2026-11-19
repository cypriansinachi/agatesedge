/**
 * Optimistic auth check (Next.js 16 Proxy, formerly Middleware).
 * Anonymous visitors to protected areas are redirected to sign-in before any
 * rendering. This only checks that a session cookie EXISTS — real
 * authorisation (role checks, ownership) happens in pages and Server Actions
 * via src/lib/rbac.ts.
 */
import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
  if (getSessionCookie(request)) return NextResponse.next();
  const signIn = new URL("/sign-in", request.url);
  signIn.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.redirect(signIn);
}

export const config = {
  matcher: ["/vendor/:path*", "/admin/:path*", "/account/:path*", "/checkout/:path*", "/cart"],
};
