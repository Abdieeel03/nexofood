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
import {
  ROOT_DOMAIN,
  RESERVED_SUBDOMAINS,
  extractStoreSubdomain,
} from "./lib/store-url";

const SUBDOMAIN_PASSTHROUGH_PREFIXES = ["/privacy", "/terms"] as const;

const SAAS_ONLY_PREFIXES = [
  "/dashboard",
  "/superadmin",
  "/catalog",
  "/employees",
  "/customers",
  "/onboarding",
  "/notifications",
  "/inventory",
  "/workspaces",
  "/admin",
  "/settings",
  "/tracking",
  "/login",
  "/register",
] as const;

function matchesPrefix(pathname: string, prefixes: readonly string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Ignorar peticiones a API del proxy / endpoints internos
  if (pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  const rawHostHeader =
    request.headers.get("x-forwarded-host") || request.headers.get("host") || "";
  const hostHeader = rawHostHeader.split(",")[0].trim();
  const [rawHost, rawPort] = hostHeader.split(":");
  const hostWithoutPort = (rawHost || "").toLowerCase().trim();
  const subdomainSlug = extractStoreSubdomain(hostHeader);

  const accessToken = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const refreshToken = request.cookies.get(REFRESH_COOKIE_NAME)?.value;
  const hasValidAccess = Boolean(accessToken && !isJwtExpired(accessToken));
  const publicOrigin = getPublicOrigin(request);
  const isPrefetch =
    request.headers.get("next-router-prefetch") === "1" ||
    request.headers.get("purpose") === "prefetch";

  // ─── CASO 1: Petición en subdominio de tienda ({slug}.nexofood-app.com o {slug}.localhost) ───
  if (subdomainSlug) {
    if (matchesPrefix(pathname, SUBDOMAIN_PASSTHROUGH_PREFIXES)) {
      return NextResponse.next();
    }

    if (matchesPrefix(pathname, SAAS_ONLY_PREFIXES)) {
      const rootOrigin = hostWithoutPort.endsWith(".localhost")
        ? `http://localhost${rawPort ? `:${rawPort.trim()}` : ""}`
        : `https://${ROOT_DOMAIN}`;
      return NextResponse.redirect(`${rootOrigin}${pathname}${search}`);
    }

    const isStoreAccount =
      pathname === "/account" ||
      pathname.startsWith("/account/") ||
      pathname === "/store/account" ||
      pathname.startsWith("/store/account/");

    if (isStoreAccount) {
      if (!hasValidAccess && !refreshToken) {
        const loginUrl = new URL("/", publicOrigin);
        loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
        return NextResponse.redirect(loginUrl);
      }

      if (!hasValidAccess && refreshToken) {
        if (isPrefetch) {
          return NextResponse.next();
        }
        const refreshUrl = new URL("/api/auth/refresh", publicOrigin);
        refreshUrl.searchParams.set("next", `${pathname}${search}`);
        return NextResponse.redirect(refreshUrl);
      }
    }

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-nexofood-pathname", `${pathname}${search}`);
    requestHeaders.set("x-nexofood-store-slug", subdomainSlug);

    const prefix = `/store/${subdomainSlug}`;
    if (!pathname.startsWith(prefix)) {
      const destination = `/store/${encodeURIComponent(subdomainSlug)}${
        pathname === "/" ? "" : pathname
      }${search}`;
      const rewriteUrl = new URL(destination, request.url);
      return NextResponse.rewrite(rewriteUrl, {
        request: {
          headers: requestHeaders,
        },
      });
    }

    return NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
  }

  // ─── CASO 2: Dominio raíz o sin subdominio (nexofood-app.com / localhost / ngrok) ───
  // Si se accede a /store/{slug} en el dominio de producción, redirigir permanentemente (308) a su subdominio
  if (pathname.startsWith("/store/")) {
    const isApexOrWww =
      hostWithoutPort === ROOT_DOMAIN || hostWithoutPort === `www.${ROOT_DOMAIN}`;

    if (isApexOrWww) {
      const match = pathname.match(/^\/store\/([^/]+)(.*)$/);
      if (match) {
        const slug = match[1].toLowerCase().trim();
        const rest = match[2] || "";
        if (!RESERVED_SUBDOMAINS.has(slug)) {
          const targetUrl = `https://${slug}.${ROOT_DOMAIN}${rest}${search}`;
          return NextResponse.redirect(targetUrl, 308);
        }
      }
    }
  }

  const isProtectedRoute = isProtectedPath(pathname);
  const isAuthRoute = isAuthPath(pathname);

  if (isProtectedRoute) {
    if (!hasValidAccess && !refreshToken) {
      const loginUrl = new URL("/", publicOrigin);
      loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }

    if (!hasValidAccess && refreshToken) {
      if (isPrefetch) {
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

  // Reenviar la ruta actual en encabezado para layouts del servidor (RSC)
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
  matcher: ["/((?!_next/static|_next/image|favicon.ico|images/).*)"],
};
