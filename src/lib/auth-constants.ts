export const AUTH_COOKIE_NAME = "nexofood_access_token";
export const REFRESH_COOKIE_NAME = "nexofood_refresh_token";
export const AUTH_EXPIRES_COOKIE_NAME = "nexofood_access_expires_at";

export const DEFAULT_ACCESS_EXPIRES_IN = 900; // 15 minutos
export const REFRESH_COOKIE_MAX_AGE = 60 * 60 * 24 * 7; // 7 días (604800s)

export const PROTECTED_ROUTES = [
  "/dashboard",
  "/catalog",
  "/orders",
  "/tracking",
  "/employees",
  "/customers",
  "/onboarding",
  "/account",
  "/notifications",
  "/admin",
  "/superadmin",
  "/settings",
  "/store/account",
] as const;

export const AUTH_ROUTES = ["/", "/login", "/register"] as const;

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
}

export function isAuthPath(pathname: string): boolean {
  return AUTH_ROUTES.some(
    (route) =>
      pathname === route || (route !== "/" && pathname.startsWith(`${route}/`))
  );
}

export function isSafeInternalRedirect(
  target: string | null | undefined
): target is string {
  if (!target) return false;
  return (
    target.startsWith("/") &&
    !target.startsWith("//") &&
    !target.startsWith("/\\") &&
    !target.includes("://")
  );
}

/**
 * Determina de forma segura si un JWT ha expirado o está a punto de expirar
 * considerando un margen de tolerancia (skewSeconds).
 */
export function isJwtExpired(token: string | null | undefined, skewSeconds = 10): boolean {
  if (!token || typeof token !== "string") return true;
  const parts = token.split(".");
  if (parts.length !== 3) return true;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const jsonString =
      typeof atob === "function"
        ? atob(padded)
        : Buffer.from(padded, "base64").toString("utf-8");
    const payload = JSON.parse(jsonString) as { exp?: unknown };
    if (typeof payload?.exp !== "number") return true;
    const nowSeconds = Math.floor(Date.now() / 1000);
    return payload.exp <= nowSeconds + skewSeconds;
  } catch {
    return true;
  }
}

/**
 * Obtiene el origen público accesible por el cliente respetando
 * encabezados de proxy inverso (Cloudflare, Nginx, ALB).
 */
export function getPublicOrigin(request: {
  headers: { get: (name: string) => string | null };
  nextUrl?: { origin?: string };
}): string {
  const forwardedProto =
    request.headers.get("x-forwarded-proto") ||
    request.headers.get("x-forwarded-protocol");
  const forwardedHost =
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host");

  if (forwardedHost) {
    const proto = (forwardedProto || "https").split(",")[0].trim();
    const host = forwardedHost.split(",")[0].trim();
    return `${proto}://${host}`;
  }

  if (request.nextUrl?.origin) {
    return request.nextUrl.origin;
  }

  return "";
}
