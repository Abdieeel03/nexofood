import { NextRequest, NextResponse } from "next/server";

export interface GeocodeMatchPayload {
  latitude: number;
  longitude: number;
  displayName: string;
}

interface NominatimHit {
  lat?: string;
  lon?: string;
  display_name?: string;
}

interface CacheEntry {
  match: GeocodeMatchPayload | null;
  expiresAt: number;
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_CACHE_ENTRIES = 250;
const geocodeCache = new Map<string, CacheEntry>();

function roundCoord(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

function normalizeQuery(raw: string): string {
  return raw
    .replace(/\bJr\.?\b/gi, "Jirón")
    .replace(/\bAv\.?\b/gi, "Avenida")
    .replace(/\b(?:Psje|Pje)\.?\b/gi, "Pasaje")
    .replace(/\bCa\.?\b/gi, "Calle")
    .replace(/\s+/g, " ")
    .trim();
}

function stripInternalSuffixes(query: string): string {
  return query
    .replace(/\s*\([^)]*\)\s*$/g, "")
    .replace(
      /\b(?:Dpto|Depto|Int|Interior|Piso|Mz|Lt|Ref|Oficina)\b.*$/i,
      ""
    )
    .replace(/[,\s-]+$/g, "")
    .trim();
}

async function queryNominatim(
  q: string,
  countryCodePe: boolean
): Promise<GeocodeMatchPayload | null> {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "1");
  url.searchParams.set("q", q);
  if (countryCodePe) {
    url.searchParams.set("countrycodes", "pe");
  }

  const response = await fetch(url.toString(), {
    method: "GET",
    headers: {
      "User-Agent": "NexoFood/1.0 (soporte@nexofood.lat)",
      "Accept-Language": "es",
    },
    signal: AbortSignal.timeout(6000),
    cache: "no-store",
  });

  if (!response.ok) {
    return null;
  }

  const hits = (await response.json()) as NominatimHit[];
  if (!Array.isArray(hits) || hits.length === 0) {
    return null;
  }

  const hit = hits[0];
  const lat = Number(hit.lat);
  const lon = Number(hit.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return null;
  }

  return {
    latitude: roundCoord(lat),
    longitude: roundCoord(lon),
    displayName: hit.display_name ?? q,
  };
}

function setCachedResult(key: string, match: GeocodeMatchPayload | null): void {
  if (geocodeCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = geocodeCache.keys().next().value;
    if (oldestKey !== undefined) {
      geocodeCache.delete(oldestKey);
    }
  }
  geocodeCache.set(key, {
    match,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 4) {
    return NextResponse.json({ match: null });
  }

  const normalized = normalizeQuery(q);
  const cacheKey = normalized.toLowerCase();
  const cached = geocodeCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json({ match: cached.match });
  }
  if (cached) {
    geocodeCache.delete(cacheKey);
  }

  try {
    let match = await queryNominatim(normalized, true);

    if (!match) {
      const stripped = stripInternalSuffixes(normalized);
      if (stripped.length >= 4 && stripped !== normalized) {
        match = await queryNominatim(stripped, true);
      }
      if (!match) {
        match = await queryNominatim(
          stripped.length >= 4 ? stripped : normalized,
          false
        );
      }
    }

    setCachedResult(cacheKey, match);
    return NextResponse.json({ match });
  } catch {
    return NextResponse.json({ match: null });
  }
}
