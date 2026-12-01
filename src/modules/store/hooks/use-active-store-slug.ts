"use client";

import { useParams, usePathname } from "next/navigation";
import { extractStoreSubdomain } from "@/lib/store-url";

/**
 * Resuelve el `slug` de tienda activo a partir de los parámetros de ruta,
 * del pathname (`/store/[slug]/...`) o del subdominio de host ({slug}.nexofood-app.com).
 */
export function useActiveStoreSlug(): string | null {
  const params = useParams<{ slug?: string | string[] }>();
  const pathname = usePathname();

  const rawParam = params?.slug;
  if (typeof rawParam === "string" && rawParam.trim().length > 0) {
    try {
      return decodeURIComponent(rawParam);
    } catch {
      return rawParam;
    }
  }

  const match = pathname?.match(/^\/store\/([^/]+)/);
  if (match && match[1]) {
    try {
      return decodeURIComponent(match[1]);
    } catch {
      return match[1];
    }
  }

  if (typeof window !== "undefined") {
    const subdomain = extractStoreSubdomain(window.location.host);
    if (subdomain) {
      return subdomain;
    }
  }

  return null;
}
