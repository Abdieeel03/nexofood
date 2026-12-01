import { createHmac } from "node:crypto";

type HeaderSource =
  | Headers
  | { get(name: string): string | null }
  | Record<string, string | undefined>
  | null
  | undefined;

function readHeader(source: HeaderSource, name: string): string | undefined {
  if (!source) return undefined;
  if (typeof (source as { get?: unknown }).get === "function") {
    const val = (source as { get(k: string): string | null }).get(name);
    return val ?? undefined;
  }
  const rec = source as Record<string, string | undefined>;
  return rec[name] ?? rec[name.toLowerCase()] ?? undefined;
}

/**
 * Extrae la IP pública real del navegador priorizando cabeceras de borde no falsificables:
 * 1. `x-vercel-forwarded-for` (sobreescrita en el borde de Vercel, inmune a spoofing)
 * 2. `cf-connecting-ip` (cuando el frontend está detrás de Cloudflare)
 * 3. `x-real-ip` / `x-forwarded-for` (desarrollo local o proxies inversos estándar)
 */
export function extractRealClientIp(source: HeaderSource): string | undefined {
  const candidates = [
    readHeader(source, "x-vercel-forwarded-for"),
    readHeader(source, "cf-connecting-ip"),
    readHeader(source, "x-real-ip"),
    readHeader(source, "x-forwarded-for"),
  ];

  for (const raw of candidates) {
    if (!raw) continue;
    const first = raw.split(",")[0]?.trim();
    if (first && first.length <= 64) {
      return first;
    }
  }
  return undefined;
}

/**
 * Construye los encabezados de IP cliente y, cuando `BFF_TRUST_SECRET` está configurado,
 * adjunta una firma HMAC-SHA256 con ventana temporal (`X-Bff-Client-Ip`, `X-Bff-Timestamp`,
 * `X-Bff-Signature`) para que Spring Boot identifique la IP real de cada usuario aunque
 * Cloudflare sobrescriba `CF-Connecting-IP` con la IP de salida de Vercel.
 */
export function buildSignedClientIpHeaders(
  source: HeaderSource
): Record<string, string> {
  const result: Record<string, string> = {};
  const clientIp = extractRealClientIp(source);

  if (clientIp) {
    result["X-Real-IP"] = clientIp;
    result["X-Forwarded-For"] = clientIp;

    const secret = process.env.BFF_TRUST_SECRET?.trim();
    if (secret) {
      const timestamp = String(Math.floor(Date.now() / 1000));
      const signature = createHmac("sha256", secret)
        .update(`${timestamp}:${clientIp}`)
        .digest("hex");
      result["X-Bff-Client-Ip"] = clientIp;
      result["X-Bff-Timestamp"] = timestamp;
      result["X-Bff-Signature"] = signature;
    }
  }

  const requestId = readHeader(source, "x-request-id")?.trim();
  if (requestId) {
    result["X-Request-Id"] = requestId;
  }

  return result;
}
