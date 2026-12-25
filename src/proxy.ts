import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "./lib/auth-token";

const PUBLIC_PATHS = new Set([
  "/giris",
  "/api/auth/login",
  "/api/auth/logout",
  "/favicon.ico",
  "/icon.svg",
  "/icon-dark.svg",
  "/icon-light.svg",
  "/logo-gece.svg",
  "/logo-indigo.svg",
  "/logo-lavanta.svg",
  "/mark-gece.svg",
  "/mark-indigo.svg",
  "/mark-lavanta.svg",
  "/manifest.webmanifest",
  "/robots.txt",
  "/sitemap.xml",
  "/og.png",
]);

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_PATHS.has(pathname)) return true;
  if (pathname.startsWith("/_next/")) return true;
  return false;
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const { valid } = await verifySessionToken(token);

  // If already logged in and visiting /giris, send straight to home dashboard
  if (pathname === "/giris" && valid) {
    return NextResponse.redirect(new URL("/", req.url));
  }

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  if (!valid) {
    // Protect ALL API endpoints with 401 Unauthorized
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Oturum gerekli. Lütfen giriş yapın." },
        { status: 401 }
      );
    }
    // Redirect unauthenticated page visits to /giris
    const loginUrl = new URL("/giris", req.url);
    if (pathname !== "/") {
      loginUrl.searchParams.set("next", pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except Next.js static internals
     */
    "/((?!_next/static|_next/image).*)",
  ],
};
