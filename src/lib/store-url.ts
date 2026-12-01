export const ROOT_DOMAIN = (
  process.env.NEXT_PUBLIC_ROOT_DOMAIN || "nexofood-app.com"
)
  .trim()
  .toLowerCase();

export const RESERVED_SUBDOMAINS = new Set([
  "www",
  "app",
  "api",
  "admin",
  "superadmin",
  "mail",
  "smtp",
  "imap",
  "cdn",
  "static",
  "assets",
  "docs",
  "status",
  "blog",
  "help",
  "support",
  "soporte",
  "auth",
  "login",
  "register",
  "store",
  "dashboard",
  "webhooks",
  "localhost",
]);

/**
 * Extrae el subdominio de tienda si el host corresponde a un subdominio válido
 * ({slug}.nexofood-app.com o {slug}.localhost). Retorna null para dominios raíz,
 * subdominios reservados o túneles/previews (ngrok, vercel.app).
 */
export function extractStoreSubdomain(
  hostHeader: string | null | undefined
): string | null {
  if (!hostHeader) return null;
  const hostWithoutPort = hostHeader.split(":")[0].toLowerCase().trim();

  let candidate: string | null = null;

  if (hostWithoutPort.endsWith(".localhost")) {
    candidate = hostWithoutPort.slice(0, -".localhost".length);
  } else if (
    hostWithoutPort.endsWith(`.${ROOT_DOMAIN}`) &&
    hostWithoutPort !== ROOT_DOMAIN
  ) {
    candidate = hostWithoutPort.slice(0, -(`.${ROOT_DOMAIN}`.length));
  }

  if (!candidate || candidate.includes(".")) {
    return null;
  }

  const normalized = candidate.trim().toLowerCase();
  if (normalized.length === 0 || RESERVED_SUBDOMAINS.has(normalized)) {
    return null;
  }

  return normalized;
}

/**
 * Devuelve el origen absoluto del subdominio de una tienda en cliente si aplica.
 * En ngrok o entornos sin soporte de subdominios wildcard devuelve "".
 */
export function getStoreOrigin(slug: string): string {
  if (typeof window === "undefined") {
    return "";
  }

  const { hostname, port, protocol } = window.location;
  const safeSlug = slug.trim().toLowerCase();

  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname === "127.0.0.1"
  ) {
    const portPart = port ? `:${port}` : "";
    return `${protocol}//${safeSlug}.localhost${portPart}`;
  }

  if (hostname === ROOT_DOMAIN || hostname.endsWith(`.${ROOT_DOMAIN}`)) {
    return `https://${safeSlug}.${ROOT_DOMAIN}`;
  }

  return "";
}

/**
 * Construye el href adecuado para navegar dentro o hacia la tienda.
 * Si ya nos encontramos en el subdominio de dicha tienda, devuelve la ruta interna
 * relativa ("/checkout", "/orders", etc.).
 * Si estamos en otro origen con soporte de subdominios, devuelve la URL absoluta.
 * Si estamos en ngrok/túnel o en SSR, devuelve la ruta fallback "/store/{slug}/...".
 */
export function buildStoreHref(slug: string, subPath: string = "/"): string {
  const safeSlug = slug.trim().toLowerCase();
  const normalizedSub = subPath
    ? subPath.startsWith("/")
      ? subPath
      : `/${subPath}`
    : "/";

  if (typeof window !== "undefined") {
    const currentSubdomain = extractStoreSubdomain(window.location.host);
    if (currentSubdomain === safeSlug) {
      return normalizedSub;
    }

    const origin = getStoreOrigin(safeSlug);
    if (origin) {
      return `${origin}${normalizedSub === "/" ? "" : normalizedSub}`;
    }

    return `/store/${encodeURIComponent(safeSlug)}${
      normalizedSub === "/" ? "" : normalizedSub
    }`;
  }

  return `/store/${encodeURIComponent(safeSlug)}${
    normalizedSub === "/" ? "" : normalizedSub
  }`;
}

/**
 * Devuelve el dominio o URL legible para mostrar al usuario (ej. mi-tienda.nexofood-app.com).
 */
export function buildStoreDisplayUrl(slug: string): string {
  const safeSlug = slug.trim().toLowerCase();

  if (typeof window !== "undefined") {
    const { hostname, port } = window.location;
    if (
      hostname === "localhost" ||
      hostname.endsWith(".localhost") ||
      hostname === "127.0.0.1"
    ) {
      const portPart = port ? `:${port}` : "";
      return `${safeSlug}.localhost${portPart}`;
    }
  }

  return `${safeSlug}.${ROOT_DOMAIN}`;
}

/**
 * Devuelve el dominio público canónico de producción para compartir el local
 * (ej. mi-tienda.nexofood-app.com), incluso en entorno local.
 */
export function buildStoreShareDisplayUrl(slug: string): string {
  const safeSlug = slug.trim().toLowerCase();
  return `${safeSlug}.${ROOT_DOMAIN}`;
}

/**
 * Devuelve la URL pública HTTPS canónica para compartir o generar QR del local
 * (ej. https://mi-tienda.nexofood-app.com), incluso en entorno local.
 */
export function buildStoreShareUrl(slug: string): string {
  return `https://${buildStoreShareDisplayUrl(slug)}`;
}
