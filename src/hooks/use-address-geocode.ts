"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface GeocodeMatch {
  latitude: number;
  longitude: number;
  displayName: string;
  title?: string;
  district?: string | null;
}

export interface UseAddressGeocodeOptions {
  address: string | null | undefined;
  hasInitialCoords?: boolean;
  initialAddress?: string | null;
  resetKey?: string | null;
  enabled?: boolean;
  debounceMs?: number;
  onResolved: (coords: GeocodeMatch) => void;
  onAddressTextResolved?: (displayName: string) => void;
}

export interface UseAddressGeocodeResult {
  isGeocoding: boolean;
  isReverseGeocoding: boolean;
  lastMatchedDisplayName: string | null;
  isManuallyAdjusted: boolean;
  geocodeError: string | null;
  suggestions: GeocodeMatch[];
  markManuallyAdjusted: () => void;
  clearSuggestions: () => void;
  selectSuggestion: (match: GeocodeMatch) => void;
  syncFromAddressNow: () => Promise<void>;
  resolveAddressFromCoords: (
    latitude: number,
    longitude: number,
    options?: { force?: boolean }
  ) => Promise<void>;
}

export function useAddressGeocode({
  address,
  hasInitialCoords = false,
  initialAddress = "",
  resetKey = null,
  enabled = true,
  debounceMs = 450,
  onResolved,
  onAddressTextResolved,
}: UseAddressGeocodeOptions): UseAddressGeocodeResult {
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [isReverseGeocoding, setIsReverseGeocoding] = useState(false);
  const [lastMatchedDisplayName, setLastMatchedDisplayName] = useState<
    string | null
  >(null);
  const [isManuallyAdjusted, setIsManuallyAdjusted] = useState(false);
  const [geocodeError, setGeocodeError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<GeocodeMatch[]>([]);

  const onResolvedRef = useRef(onResolved);
  useEffect(() => {
    onResolvedRef.current = onResolved;
  }, [onResolved]);

  const onAddressTextResolvedRef = useRef(onAddressTextResolved);
  useEffect(() => {
    onAddressTextResolvedRef.current = onAddressTextResolved;
  }, [onAddressTextResolved]);

  const abortControllerRef = useRef<AbortController | null>(null);
  const reverseAbortControllerRef = useRef<AbortController | null>(null);
  const lastSyncedAddressRef = useRef<string>(
    hasInitialCoords ? (initialAddress?.trim() ?? "") : ""
  );
  const addressOriginRef = useRef<"empty" | "manual" | "map" | "suggestion">(
    hasInitialCoords && initialAddress?.trim() ? "manual" : "empty"
  );
  const prevResetKeyRef = useRef<string | null>(resetKey);

  useEffect(() => {
    if (prevResetKeyRef.current !== resetKey) {
      prevResetKeyRef.current = resetKey;
      abortControllerRef.current?.abort();
      reverseAbortControllerRef.current?.abort();
      lastSyncedAddressRef.current = hasInitialCoords
        ? (initialAddress?.trim() ?? "")
        : "";
      addressOriginRef.current =
        hasInitialCoords && initialAddress?.trim() ? "manual" : "empty";
      setIsManuallyAdjusted(false);
      setLastMatchedDisplayName(null);
      setGeocodeError(null);
      setSuggestions([]);
      setIsGeocoding(false);
      setIsReverseGeocoding(false);
    }
  }, [resetKey, hasInitialCoords, initialAddress]);

  const runGeocode = useCallback(
    async (query: string, autoResolveTopHit: boolean) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      lastSyncedAddressRef.current = query;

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

        const data = (await response.json()) as {
          match: GeocodeMatch | null;
          suggestions?: GeocodeMatch[];
        };
        if (controller.signal.aborted) return;

        const list = Array.isArray(data.suggestions)
          ? data.suggestions
          : data.match
            ? [data.match]
            : [];

        if (list.length > 0) {
          const topHit = list[0];
          setLastMatchedDisplayName(topHit.displayName);
          setIsManuallyAdjusted(false);

          if (autoResolveTopHit) {
            onResolvedRef.current(topHit);
            setSuggestions(list.length > 1 ? list : []);
          } else {
            setSuggestions(list);
          }
        } else {
          setLastMatchedDisplayName(null);
          setSuggestions([]);
          setGeocodeError(
            "No encontramos esa dirección exacta; puedes marcar el punto directamente en el mapa."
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
    },
    []
  );

  useEffect(() => {
    if (!enabled) return;

    const trimmed = address?.trim() ?? "";
    if (trimmed.length === 0) {
      addressOriginRef.current = "empty";
      abortControllerRef.current?.abort();
      return;
    }

    if (trimmed === lastSyncedAddressRef.current) {
      return;
    }

    addressOriginRef.current = "manual";

    if (trimmed.length < 3) {
      abortControllerRef.current?.abort();
      return;
    }

    const timer = window.setTimeout(() => {
      void runGeocode(trimmed, false);
    }, debounceMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [address, enabled, debounceMs, runGeocode]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      reverseAbortControllerRef.current?.abort();
    };
  }, []);

  const markManuallyAdjusted = useCallback(() => {
    setIsManuallyAdjusted(true);
    setSuggestions([]);
  }, []);

  const clearSuggestions = useCallback(() => {
    setSuggestions([]);
  }, []);

  const selectSuggestion = useCallback((match: GeocodeMatch) => {
    abortControllerRef.current?.abort();
    const resolvedText = match.displayName.trim();
    lastSyncedAddressRef.current = resolvedText;
    addressOriginRef.current = "suggestion";
    setLastMatchedDisplayName(resolvedText);
    setIsManuallyAdjusted(false);
    setGeocodeError(null);
    setSuggestions([]);
    onAddressTextResolvedRef.current?.(resolvedText);
    onResolvedRef.current(match);
  }, []);

  const syncFromAddressNow = useCallback(async () => {
    const trimmed = address?.trim() ?? "";
    if (trimmed.length < 3) return;
    await runGeocode(trimmed, true);
  }, [address, runGeocode]);

  const resolveAddressFromCoords = useCallback(
    async (
      latitude: number,
      longitude: number,
      options?: { force?: boolean }
    ) => {
      const currentTrimmed = address?.trim() ?? "";
      const shouldPopulate =
        Boolean(options?.force) ||
        currentTrimmed.length === 0 ||
        addressOriginRef.current === "empty" ||
        addressOriginRef.current === "map";

      if (!shouldPopulate) {
        return;
      }

      reverseAbortControllerRef.current?.abort();
      const controller = new AbortController();
      reverseAbortControllerRef.current = controller;

      setIsReverseGeocoding(true);
      setGeocodeError(null);
      setSuggestions([]);

      try {
        const response = await fetch(
          `/api/geocode?lat=${encodeURIComponent(String(latitude))}&lng=${encodeURIComponent(String(longitude))}`,
          {
            method: "GET",
            signal: controller.signal,
            cache: "no-store",
          }
        );

        if (!response.ok || controller.signal.aborted) {
          return;
        }

        const data = (await response.json()) as { match: GeocodeMatch | null };
        if (controller.signal.aborted || !data.match?.displayName) {
          return;
        }

        const resolvedText = data.match.displayName.trim();
        lastSyncedAddressRef.current = resolvedText;
        addressOriginRef.current = "map";
        setLastMatchedDisplayName(resolvedText);
        onAddressTextResolvedRef.current?.(resolvedText);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsReverseGeocoding(false);
        }
      }
    },
    [address]
  );

  const trimmedCurrentAddress = address?.trim() ?? "";

  return {
    isGeocoding,
    isReverseGeocoding,
    lastMatchedDisplayName,
    isManuallyAdjusted,
    geocodeError: trimmedCurrentAddress.length >= 3 ? geocodeError : null,
    suggestions: trimmedCurrentAddress.length >= 3 ? suggestions : [],
    markManuallyAdjusted,
    clearSuggestions,
    selectSuggestion,
    syncFromAddressNow,
    resolveAddressFromCoords,
  };
}
