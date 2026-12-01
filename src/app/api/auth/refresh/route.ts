import { NextResponse, type NextRequest } from "next/server";
import { ApiError } from "@/lib/axios";
import { getPublicOrigin, isSafeInternalRedirect } from "@/lib/auth-constants";
import {
  applyAuthCookiesToResponse,
  clearAuthCookiesOnResponse,
  getRefreshToken,
} from "@/lib/auth-cookies";
import { refreshTokensSingleFlight } from "@/lib/server-refresh";

export const dynamic = "force-dynamic";

/**
 * Renovación programática vía POST desde cliente (axios / apiClient).
 */
export async function POST(request: NextRequest) {
  const refreshToken = await getRefreshToken();

  if (!refreshToken) {
    return clearAuthCookiesOnResponse(
      NextResponse.json(
        { error: "No refresh token available" },
        { status: 401 }
      )
    );
  }

  try {
    const tokens = await refreshTokensSingleFlight(refreshToken, request.headers);
    return applyAuthCookiesToResponse(NextResponse.json({ success: true }), {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn,
    });
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 429) {
        const headers = new Headers();
        if (error.retryAfter !== undefined) {
          headers.set("Retry-After", String(error.retryAfter));
        }
        return NextResponse.json(
          { error: error.message },
          { status: 429, headers }
        );
      }

      if (error.status >= 500) {
        return NextResponse.json(
          { error: error.message || "Error del servidor de autenticación" },
          { status: 502 }
        );
      }

      // Solo 400, 401 o 403 implican revocación / caducidad formal de sesión
      if (error.status === 400 || error.status === 401 || error.status === 403) {
        return clearAuthCookiesOnResponse(
          NextResponse.json(
            { error: error.message || "Sesión expirada" },
            { status: 401 }
          )
        );
      }
    }

    return NextResponse.json(
      { error: "Error temporal de comunicación" },
      { status: 500 }
    );
  }
}

/**
 * Renovación silenciosa en navegaciones SSR cuando el access token expiró
 * pero el refresh token sigue vigente (`src/proxy.ts` redirige aquí con `?next=...`).
 */
export async function GET(request: NextRequest) {
  const publicOrigin = getPublicOrigin(request);
  const nextParam = request.nextUrl.searchParams.get("next");
  const safeNext =
    isSafeInternalRedirect(nextParam) && !nextParam.startsWith("/api/auth/")
      ? nextParam
      : "/dashboard";

  const loginUrl = new URL("/", publicOrigin);
  loginUrl.searchParams.set("session_expired", "true");
  if (
    isSafeInternalRedirect(nextParam) &&
    nextParam !== "/" &&
    !nextParam.startsWith("/api/auth/")
  ) {
    loginUrl.searchParams.set("callbackUrl", nextParam);
  }

  const refreshToken = await getRefreshToken();
  if (!refreshToken) {
    return clearAuthCookiesOnResponse(NextResponse.redirect(loginUrl, 302));
  }

  try {
    const tokens = await refreshTokensSingleFlight(refreshToken, request.headers);
    const targetUrl = new URL(safeNext, publicOrigin);
    return applyAuthCookiesToResponse(NextResponse.redirect(targetUrl, 302), {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn,
    });
  } catch (error) {
    // Si la falla es por rate limit (429) o error transitorio de red (5xx), NO destruir las cookies del usuario
    if (error instanceof ApiError) {
      if (error.status === 429 || error.status >= 500) {
        const targetUrl = new URL(safeNext, publicOrigin);
        return NextResponse.redirect(targetUrl, 302);
      }

      // Solo si el backend rechazó formalmente el refresh token (400/401/403)
      if (error.status === 400 || error.status === 401 || error.status === 403) {
        return clearAuthCookiesOnResponse(NextResponse.redirect(loginUrl, 302));
      }
    }

    // Errores de red transitorios: no desloguear agresivamente
    return NextResponse.redirect(new URL(safeNext, publicOrigin), 302);
  }
}
