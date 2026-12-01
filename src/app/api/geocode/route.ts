import { NextRequest, NextResponse } from "next/server";

export interface GeocodeMatchPayload {
  latitude: number;
  longitude: number;
  displayName: string;
  title: string;
  district: string | null;
}

interface NominatimAddress {
  house_number?: string;
  road?: string;
  pedestrian?: string;
  footway?: string;
  neighbourhood?: string;
  suburb?: string;
  city_district?: string;
  district?: string;
  municipality?: string;
  town?: string;
  village?: string;
  city?: string;
  state?: string;
  region?: string;
  county?: string;
}

interface NominatimHit {
  lat?: string;
  lon?: string;
  name?: string;
  display_name?: string;
  address?: NominatimAddress;
}

interface CacheEntry {
  match: GeocodeMatchPayload | null;
  suggestions: GeocodeMatchPayload[];
  expiresAt: number;
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_CACHE_ENTRIES = 300;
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

function extractDistrictLabel(address?: NominatimAddress): string | null {
  if (!address) return null;

  const district =
    address.city_district ||
    address.district ||
    address.suburb ||
    address.town ||
    address.village ||
    address.municipality ||
    address.neighbourhood ||
    null;

  const cityOrRegion =
    address.city || address.state || address.region || address.county || null;

  if (district && cityOrRegion && district.toLowerCase() !== cityOrRegion.toLowerCase()) {
    return `${district}, ${cityOrRegion}`;
  }

  return district || cityOrRegion;
}

function formatNominatimHit(
  hit: NominatimHit,
  fallbackLabel: string,
  preferStreetForDisplayName = false
): GeocodeMatchPayload | null {
  const lat = Number(hit.lat);
  const lon = Number(hit.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return null;
  }

  const addr = hit.address;
  const street = addr?.road || addr?.pedestrian || addr?.footway || "";
  const streetWithNumber = street
    ? addr?.house_number
      ? `${street} ${addr.house_number}`
      : street
    : "";

  const rawName = hit.name?.trim() || "";
  const district = extractDistrictLabel(addr);
  const shortDistrict =
    addr?.city_district ||
    addr?.district ||
    addr?.suburb ||
    addr?.town ||
    addr?.village ||
    addr?.city ||
    null;

  let title = "";
  if (rawName && streetWithNumber && rawName.toLowerCase() !== street.toLowerCase()) {
    title = `${rawName} · ${streetWithNumber}`;
  } else if (streetWithNumber) {
    title = streetWithNumber;
  } else if (rawName) {
    title = rawName;
  } else if (hit.display_name) {
    title = hit.display_name.split(",")[0]?.trim() || fallbackLabel;
  } else {
    title = fallbackLabel;
  }

  const primaryForDisplay = preferStreetForDisplayName
    ? streetWithNumber || rawName || title
    : rawName && streetWithNumber && rawName.toLowerCase() !== street.toLowerCase()
      ? rawName
      : streetWithNumber || rawName || title;

  const conciseDisplayName = [primaryForDisplay, shortDistrict]
    .filter(Boolean)
    .join(", ");

  return {
    latitude: roundCoord(lat),
    longitude: roundCoord(lon),
    title,
    district,
    displayName: conciseDisplayName || hit.display_name || fallbackLabel,
  };
}

function deduplicateMatches(items: GeocodeMatchPayload[]): GeocodeMatchPayload[] {
  const seen = new Set<string>();
  const unique: GeocodeMatchPayload[] = [];
  for (const item of items) {
    const key = `${item.title.toLowerCase()}|${(item.district ?? "").toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }
  return unique;
}

async function queryNominatimSearch(
  q: string,
  countryCodePe: boolean
): Promise<GeocodeMatchPayload[]> {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("dedupe", "1");
  url.searchParams.set("limit", "6");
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
    return [];
  }

  const hits = (await response.json()) as NominatimHit[];
  if (!Array.isArray(hits) || hits.length === 0) {
    return [];
  }

  const formatted = hits
    .map((hit) => formatNominatimHit(hit, q))
    .filter((item): item is GeocodeMatchPayload => item !== null);

  return deduplicateMatches(formatted);
}

async function queryNominatimReverse(
  lat: number,
  lng: number
): Promise<GeocodeMatchPayload | null> {
  const url = new URL("https://nominatim.openstreetmap.org/reverse");
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("zoom", "18");
  url.searchParams.set("lat", String(lat));
  url.searchParams.set("lon", String(lng));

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

  const hit = (await response.json()) as NominatimHit;
  return formatNominatimHit(hit, `${lat.toFixed(5)}, ${lng.toFixed(5)}`, true);
}

function setCachedResult(
  key: string,
  match: GeocodeMatchPayload | null,
  suggestions: GeocodeMatchPayload[]
): void {
  if (geocodeCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = geocodeCache.keys().next().value;
    if (oldestKey !== undefined) {
      geocodeCache.delete(oldestKey);
    }
  }
  geocodeCache.set(key, {
    match,
    suggestions,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

export async function GET(request: NextRequest) {
  const latParam = request.nextUrl.searchParams.get("lat");
  const lngParam = request.nextUrl.searchParams.get("lng");

  // Reverse geocoding: lat + lng -> dirección legible
  if (latParam !== null && lngParam !== null) {
    const lat = Number(latParam);
    const lng = Number(lngParam);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return NextResponse.json({ match: null, suggestions: [] });
    }

    const cacheKey = `rev:${lat.toFixed(5)},${lng.toFixed(5)}`;
    const cached = geocodeCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return NextResponse.json({
        match: cached.match,
        suggestions: cached.suggestions,
      });
    }
    if (cached) {
      geocodeCache.delete(cacheKey);
    }

    try {
      const match = await queryNominatimReverse(lat, lng);
      const suggestions = match ? [match] : [];
      setCachedResult(cacheKey, match, suggestions);
      return NextResponse.json({ match, suggestions });
    } catch {
      return NextResponse.json({ match: null, suggestions: [] });
    }
  }

  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 3) {
    return NextResponse.json({ match: null, suggestions: [] });
  }

  const normalized = normalizeQuery(q);
  const cacheKey = `fwd:${normalized.toLowerCase()}`;
  const cached = geocodeCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json({
      match: cached.match,
      suggestions: cached.suggestions,
    });
  }
  if (cached) {
    geocodeCache.delete(cacheKey);
  }

  try {
    let suggestions = await queryNominatimSearch(normalized, true);

    if (suggestions.length === 0) {
      const stripped = stripInternalSuffixes(normalized);
      if (stripped.length >= 3 && stripped !== normalized) {
        suggestions = await queryNominatimSearch(stripped, true);
      }
      if (suggestions.length === 0) {
        suggestions = await queryNominatimSearch(
          stripped.length >= 3 ? stripped : normalized,
          false
        );
      }
    }

    const match = suggestions[0] ?? null;
    setCachedResult(cacheKey, match, suggestions);
    return NextResponse.json({ match, suggestions });
  } catch {
    return NextResponse.json({ match: null, suggestions: [] });
  }
}
