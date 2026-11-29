import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  AUTH_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  getPublicOrigin,
  isAuthPath,
  isJwtExpired,
  isProtectedPath,
} from "./lib/auth-constants";

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const accessToken = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const refreshToken = request.cookies.get(REFRESH_COOKIE_NAME)?.value;

  const publicOrigin = getPublicOrigin(request);
  const isProtectedRoute = isProtectedPath(pathname);
  const isAuthRoute = isAuthPath(pathname);
  const isPrefetch =
    request.headers.get("next-router-prefetch") === "1" ||
    request.headers.get("purpose") === "prefetch";

  const hasValidAccess = Boolean(accessToken && !isJwtExpired(accessToken));

  if (isProtectedRoute) {
    if (!hasValidAccess && !refreshToken) {
      const loginUrl = new URL("/", publicOrigin);
      loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }

    if (!hasValidAccess && refreshToken) {
      if (isPrefetch) {
        // No redirigir prebúsquedas de Next.js router para prevenir tormentas de renovación concurrente
        return NextResponse.next();
      }
      const refreshUrl = new URL("/api/auth/refresh", publicOrigin);
      refreshUrl.searchParams.set("next", `${pathname}${search}`);
      return NextResponse.redirect(refreshUrl);
    }
  }

  if (isAuthRoute && hasValidAccess) {
    return NextResponse.redirect(new URL("/dashboard", publicOrigin));
  }

  // Reenviar la ruta actual en un encabezado para layouts del servidor (RSC)
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nexofood-pathname", `${pathname}${search}`);

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export default proxy;

export const config = {
  matcher: [
    "/",
    "/login",
    "/register",
    "/dashboard/:path*",
    "/catalog/:path*",
    "/orders/:path*",
    "/tracking/:path*",
    "/employees/:path*",
    "/customers/:path*",
    "/onboarding/:path*",
    "/account/:path*",
    "/notifications/:path*",
    "/admin/:path*",
    "/superadmin/:path*",
    "/settings/:path*",
    "/store/account",
    "/store/account/:path*",
  ],
};
