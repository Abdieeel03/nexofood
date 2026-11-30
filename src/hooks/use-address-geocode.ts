"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface GeocodeMatch {
  latitude: number;
  longitude: number;
  displayName: string;
}

export interface UseAddressGeocodeOptions {
  address: string | null | undefined;
  hasInitialCoords?: boolean;
  initialAddress?: string | null;
  resetKey?: string | null;
  enabled?: boolean;
  debounceMs?: number;
  onResolved: (coords: GeocodeMatch) => void;
}

export interface UseAddressGeocodeResult {
  isGeocoding: boolean;
  lastMatchedDisplayName: string | null;
  isManuallyAdjusted: boolean;
  geocodeError: string | null;
  markManuallyAdjusted: () => void;
  syncFromAddressNow: () => Promise<void>;
}

export function useAddressGeocode({
  address,
  hasInitialCoords = false,
  initialAddress = "",
  resetKey = null,
  enabled = true,
  debounceMs = 850,
  onResolved,
}: UseAddressGeocodeOptions): UseAddressGeocodeResult {
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [lastMatchedDisplayName, setLastMatchedDisplayName] = useState<
    string | null
  >(null);
  const [isManuallyAdjusted, setIsManuallyAdjusted] = useState(false);
  const [geocodeError, setGeocodeError] = useState<string | null>(null);

  const onResolvedRef = useRef(onResolved);
  useEffect(() => {
    onResolvedRef.current = onResolved;
  }, [onResolved]);

  const abortControllerRef = useRef<AbortController | null>(null);
  const lastSyncedAddressRef = useRef<string>(
    hasInitialCoords ? (initialAddress?.trim() ?? "") : ""
  );
  const prevResetKeyRef = useRef<string | null>(resetKey);

  useEffect(() => {
    if (prevResetKeyRef.current !== resetKey) {
      prevResetKeyRef.current = resetKey;
      abortControllerRef.current?.abort();
      lastSyncedAddressRef.current = hasInitialCoords
        ? (initialAddress?.trim() ?? "")
        : "";
      setIsManuallyAdjusted(false);
      setLastMatchedDisplayName(null);
      setGeocodeError(null);
      setIsGeocoding(false);
    }
  }, [resetKey, hasInitialCoords, initialAddress]);

  const runGeocode = useCallback(async (query: string) => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsGeocoding(true);
    setGeocodeError(null);

    try {
      const response = await fetch(
        `/api/geocode?q=${encodeURIComponent(query)}`,
        {
          method: "GET",
          signal: controller.signal,
          cache: "no-store",
        }
      );

      if (!response.ok) {
        if (!controller.signal.aborted) {
          setGeocodeError("No se pudo ubicar la dirección en el mapa.");
        }
        return;
      }

      const data = (await response.json()) as { match: GeocodeMatch | null };
      if (controller.signal.aborted) return;

      lastSyncedAddressRef.current = query;

      if (data.match) {
        setLastMatchedDisplayName(data.match.displayName);
        setIsManuallyAdjusted(false);
        onResolvedRef.current(data.match);
      } else {
        setLastMatchedDisplayName(null);
        setGeocodeError(
          "No encontramos esa dirección exacta; puedes ajustar el marcador manualmente en el mapa."
        );
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      if (!controller.signal.aborted) {
        setGeocodeError("No se pudo ubicar la dirección en el mapa.");
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsGeocoding(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const trimmed = address?.trim() ?? "";
    if (trimmed.length < 5) {
      return;
    }

    if (trimmed === lastSyncedAddressRef.current) {
      return;
    }

    const timer = window.setTimeout(() => {
      void runGeocode(trimmed);
    }, debounceMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [address, enabled, debounceMs, runGeocode]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const markManuallyAdjusted = useCallback(() => {
    setIsManuallyAdjusted(true);
  }, []);

  const syncFromAddressNow = useCallback(async () => {
    const trimmed = address?.trim() ?? "";
    if (trimmed.length < 5) return;
    await runGeocode(trimmed);
  }, [address, runGeocode]);

  return {
    isGeocoding,
    lastMatchedDisplayName,
    isManuallyAdjusted,
    geocodeError,
    markManuallyAdjusted,
    syncFromAddressNow,
  };
}
