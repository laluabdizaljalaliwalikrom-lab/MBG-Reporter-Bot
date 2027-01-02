import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";
import { getRequiredApiPermission, hasModulePermission } from "@/lib/rbac";

const PUBLIC_PAGES = ["/login", "/menu", "/forgot-password", "/reset-password"];
const PUBLIC_API_PREFIXES = [
  "/api/auth/login",
  "/api/auth/logout",
  "/api/auth/me",
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
  "/api/public",
];

function isPublicPage(pathname: string): boolean {
  return PUBLIC_PAGES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

function isPublicApi(pathname: string): boolean {
  return PUBLIC_API_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip static assets & Next.js internals
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/icons") ||
    pathname.startsWith("/images") ||
    pathname.startsWith("/fonts") ||
    pathname === "/favicon.ico" ||
    pathname === "/icon.png" ||
    pathname === "/apple-icon.png" ||
    pathname === "/manifest.json" ||
    pathname === "/sw.js" ||
    pathname === "/theme-init.js" ||
    (!pathname.startsWith("/api/") && /\.(?:js|css|svg|png|jpg|jpeg|webp|ico|woff2?|ttf)$/i.test(pathname))
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = verifySessionToken(token);

  // API routes protection
  if (pathname.startsWith("/api/")) {
    if (isPublicApi(pathname)) {
      return NextResponse.next();
    }
    if (!session) {
      return NextResponse.json(
        { status: "error", message: "Unauthorized. Silakan login terlebih dahulu." },
        { status: 401 }
      );
    }
    // Enforce module-level RBAC permission
    if (!pathname.startsWith("/api/auth/")) {
      const reqPerm = getRequiredApiPermission(pathname, request.method);
      if (reqPerm && !hasModulePermission(session.permissions, reqPerm, session.role_name)) {
        return NextResponse.json(
          { status: "error", message: `Akses ditolak: role Anda tidak memiliki izin modul '${reqPerm}'.` },
          { status: 403 }
        );
      }
    }
    return NextResponse.next();
  }

  // Already logged in visiting /login -> redirect to dashboard
  if (pathname === "/login" && session) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  // Public pages (/login, /menu)
  if (isPublicPage(pathname)) {
    return NextResponse.next();
  }

  // Protected pages (/, /dashboard, etc.)
  if (!session) {
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|manifest.json|sw.js|theme-init.js).*)",
  ],
};
