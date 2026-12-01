"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import type * as LeafletTypes from "leaflet";
import type { GeocodeMatch } from "@/hooks/use-address-geocode";
import { Icon } from "./Icon";
import { Alert } from "./Alert";

export type MapChangeSource = "click" | "drag" | "geolocation";

export interface MapPickerProps {
  latitude: number | null | undefined;
  longitude: number | null | undefined;
  onChange: (
    coords: { latitude: number; longitude: number },
    meta?: { source?: MapChangeSource }
  ) => void;
  defaultCenter?: { latitude: number; longitude: number };
  radiusKm?: number | null;
  /**
   * Centro fijo del radio de cobertura (ej. ubicación del restaurante cuando el
   * usuario está marcando su punto de entrega). Si se omite (`undefined`), el
   * círculo se dibuja centrado en el marcador seleccionado. Si es `null`, no se
   * dibuja círculo.
   */
  coverageCenter?: { latitude: number; longitude: number } | null;
  coverageCenterLabel?: string;
  /** Dirección integrada dentro de la barra flotante sobre el mapa */
  addressValue?: string;
  onAddressChange?: (value: string) => void;
  onAddressSearch?: () => void;
  addressSuggestions?: GeocodeMatch[];
  onSelectSuggestion?: (suggestion: GeocodeMatch) => void;
  onClearSuggestions?: () => void;
  addressPlaceholder?: string;
  addressMaxLength?: number;
  addressRequired?: boolean;
  addressInputId?: string;
  addressName?: string;
  addressAutoComplete?: string;
  isSearchingAddress?: boolean;
  isReverseGeocoding?: boolean;
  addressError?: string;
  geocodeError?: string | null;
  disabled?: boolean;
  heightClassName?: string;
  label?: string;
  headerAction?: React.ReactNode;
  className?: string;
}

const DEFAULT_LIMA_CENTER = { latitude: -12.046374, longitude: -77.042793 };

function roundCoord(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

function createPinHtml(): string {
  return `
    <div style="display:flex;align-items:center;justify-content:center;width:36px;height:36px;filter:drop-shadow(0 3px 6px rgba(15,23,42,0.35));">
      <svg width="32" height="36" viewBox="0 0 32 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M16 0C7.163 0 0 7.163 0 16c0 10.625 14.33 19.33 14.94 19.69a2.1 2.1 0 0 0 2.12 0C17.67 35.33 32 26.625 32 16 32 7.163 24.837 0 16 0Z" fill="#006c49"/>
        <circle cx="16" cy="15" r="6" fill="#ffffff"/>
      </svg>
    </div>
  `;
}

function createStorePinHtml(): string {
  return `
    <div style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px;background:#0f172a;border:2.5px solid #ffffff;box-shadow:0 3px 8px rgba(15,23,42,0.32);">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M4 7h16l-1 11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 7Z" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/>
        <path d="M3 7l1.5-4h15L21 7" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/>
      </svg>
    </div>
  `;
}

export const MapPicker: React.FC<MapPickerProps> = ({
  latitude,
  longitude,
  onChange,
  defaultCenter = DEFAULT_LIMA_CENTER,
  radiusKm = null,
  coverageCenter,
  coverageCenterLabel = "Local",
  addressValue,
  onAddressChange,
  onAddressSearch,
  addressSuggestions = [],
  onSelectSuggestion,
  onClearSuggestions,
  addressPlaceholder = "Buscar dirección...",
  addressMaxLength = 255,
  addressRequired = false,
  addressInputId,
  addressName,
  addressAutoComplete = "street-address",
  isSearchingAddress = false,
  isReverseGeocoding = false,
  addressError,
  geocodeError,
  disabled = false,
  heightClassName = "h-80 sm:h-96",
  label,
  headerAction,
  className = "",
}) => {
  const generatedAddressId = useId();
  const resolvedAddressId = addressInputId ?? generatedAddressId;
  const listboxId = `${resolvedAddressId}-suggestions`;

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const leafletRef = useRef<typeof LeafletTypes | null>(null);
  const mapRef = useRef<LeafletTypes.Map | null>(null);
  const markerRef = useRef<LeafletTypes.Marker | null>(null);
  const storeMarkerRef = useRef<LeafletTypes.Marker | null>(null);
  const circleRef = useRef<LeafletTypes.Circle | null>(null);
  const prevCoordsRef = useRef<{ lat: number; lng: number } | null>(null);
  const hasFittedInitialCoverageRef = useRef(false);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const [mapReady, setMapReady] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const hasValidCoords =
    typeof latitude === "number" &&
    Number.isFinite(latitude) &&
    typeof longitude === "number" &&
    Number.isFinite(longitude);

  const hasValidCoverageCenter = Boolean(
    coverageCenter &&
      typeof coverageCenter.latitude === "number" &&
      Number.isFinite(coverageCenter.latitude) &&
      typeof coverageCenter.longitude === "number" &&
      Number.isFinite(coverageCenter.longitude)
  );

  const latestPropsRef = useRef({
    latitude,
    longitude,
    hasValidCoords,
    defaultCenter,
  });

  useEffect(() => {
    latestPropsRef.current = {
      latitude,
      longitude,
      hasValidCoords,
      defaultCenter,
    };
  }, [latitude, longitude, hasValidCoords, defaultCenter]);

  // Inicializa Leaflet únicamente en cliente dentro de useEffect
  useEffect(() => {
    let cancelled = false;
    const container = mapContainerRef.current;
    if (!container) return;

    let resizeObserver: ResizeObserver | null = null;

    (async () => {
      const leafletMod = await import("leaflet");
      const L = (leafletMod.default ?? leafletMod) as typeof LeafletTypes;
      if (cancelled || !mapContainerRef.current) return;

      leafletRef.current = L;

      const current = latestPropsRef.current;
      const initialLat = current.hasValidCoords
        ? (current.latitude as number)
        : current.defaultCenter.latitude;
      const initialLng = current.hasValidCoords
        ? (current.longitude as number)
        : current.defaultCenter.longitude;

      const map = L.map(mapContainerRef.current, {
        center: [initialLat, initialLng],
        zoom: current.hasValidCoords ? 16 : 13,
        zoomControl: false,
      });

      L.control.zoom({ position: "bottomright" }).addTo(map);

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(map);

      const pinIcon = L.divIcon({
        html: createPinHtml(),
        className: "nexofood-map-pin",
        iconSize: [36, 36],
        iconAnchor: [18, 36],
      });

      const attachMarker = (lat: number, lng: number) => {
        if (markerRef.current) {
          markerRef.current.setLatLng([lat, lng]);
          return;
        }
        const marker = L.marker([lat, lng], {
          icon: pinIcon,
          draggable: !disabled,
        }).addTo(map);

        marker.on("dragend", () => {
          const pos = marker.getLatLng();
          onChangeRef.current(
            {
              latitude: roundCoord(pos.lat),
              longitude: roundCoord(pos.lng),
            },
            { source: "drag" }
          );
        });

        markerRef.current = marker;
      };

      if (current.hasValidCoords) {
        attachMarker(initialLat, initialLng);
        prevCoordsRef.current = { lat: initialLat, lng: initialLng };
      }

      map.on("click", (event: LeafletTypes.LeafletMouseEvent) => {
        if (disabled) return;
        const nextLat = roundCoord(event.latlng.lat);
        const nextLng = roundCoord(event.latlng.lng);
        attachMarker(nextLat, nextLng);
        onChangeRef.current(
          { latitude: nextLat, longitude: nextLng },
          { source: "click" }
        );
      });

      mapRef.current = map;
      setMapReady(true);

      if (typeof ResizeObserver !== "undefined" && mapContainerRef.current) {
        resizeObserver = new ResizeObserver(() => {
          map.invalidateSize();
        });
        resizeObserver.observe(mapContainerRef.current);
      }

      setTimeout(() => {
        map.invalidateSize();
      }, 100);
    })();

    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
      storeMarkerRef.current = null;
      circleRef.current = null;
      prevCoordsRef.current = null;
      hasFittedInitialCoverageRef.current = false;
    };
  }, [disabled]);

  // Sincroniza marcador del usuario, marcador del local y radio de cobertura
  useEffect(() => {
    if (!mapReady || !leafletRef.current || !mapRef.current) return;
    const L = leafletRef.current;
    const map = mapRef.current;

    const hasExplicitCoverageCenter = coverageCenter !== undefined;

    if (hasValidCoords) {
      const lat = latitude as number;
      const lng = longitude as number;

      if (markerRef.current) {
        markerRef.current.setLatLng([lat, lng]);
        if (disabled) {
          markerRef.current.dragging?.disable();
        } else {
          markerRef.current.dragging?.enable();
        }
      } else {
        const pinIcon = L.divIcon({
          html: createPinHtml(),
          className: "nexofood-map-pin",
          iconSize: [36, 36],
          iconAnchor: [18, 36],
        });
        const marker = L.marker([lat, lng], {
          icon: pinIcon,
          draggable: !disabled,
        }).addTo(map);
        marker.on("dragend", () => {
          const pos = marker.getLatLng();
          onChangeRef.current(
            {
              latitude: roundCoord(pos.lat),
              longitude: roundCoord(pos.lng),
            },
            { source: "drag" }
          );
        });
        markerRef.current = marker;
      }

      const prev = prevCoordsRef.current;
      if (hasExplicitCoverageCenter) {
        map.panTo([lat, lng]);
      } else if (
        !prev ||
        Math.abs(lat - prev.lat) + Math.abs(lng - prev.lng) > 0.005
      ) {
        map.setView([lat, lng], Math.max(map.getZoom(), 16));
      } else {
        map.panTo([lat, lng]);
      }
      prevCoordsRef.current = { lat, lng };
    } else {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      prevCoordsRef.current = null;
    }

    // Marcador fijo del local cuando se pasa coverageCenter
    if (hasValidCoverageCenter && coverageCenter) {
      const storePos: [number, number] = [
        coverageCenter.latitude,
        coverageCenter.longitude,
      ];
      if (storeMarkerRef.current) {
        storeMarkerRef.current.setLatLng(storePos);
        storeMarkerRef.current.setTooltipContent(coverageCenterLabel);
      } else {
        const storeIcon = L.divIcon({
          html: createStorePinHtml(),
          className: "nexofood-store-pin",
          iconSize: [32, 32],
          iconAnchor: [16, 16],
        });
        storeMarkerRef.current = L.marker(storePos, {
          icon: storeIcon,
          interactive: true,
          zIndexOffset: -10,
        })
          .bindTooltip(coverageCenterLabel, {
            direction: "top",
            offset: [0, -14],
          })
          .addTo(map);
      }
    } else if (storeMarkerRef.current) {
      storeMarkerRef.current.remove();
      storeMarkerRef.current = null;
    }

    // Círculo de cobertura: centrado en coverageCenter si se especificó, o en el marcador del usuario
    const circleCenter: [number, number] | null = hasExplicitCoverageCenter
      ? hasValidCoverageCenter && coverageCenter
        ? [coverageCenter.latitude, coverageCenter.longitude]
        : null
      : hasValidCoords
        ? [latitude as number, longitude as number]
        : null;

    if (circleCenter && typeof radiusKm === "number" && radiusKm > 0) {
      const radiusMeters = radiusKm * 1000;
      if (circleRef.current) {
        circleRef.current.setLatLng(circleCenter);
        circleRef.current.setRadius(radiusMeters);
      } else {
        circleRef.current = L.circle(circleCenter, {
          radius: radiusMeters,
          color: "#006c49",
          fillColor: "#10b981",
          fillOpacity: 0.12,
          weight: 1.5,
          interactive: false,
        }).addTo(map);
      }

      if (
        hasExplicitCoverageCenter &&
        !hasValidCoords &&
        !hasFittedInitialCoverageRef.current
      ) {
        hasFittedInitialCoverageRef.current = true;
        map.fitBounds(circleRef.current.getBounds(), { padding: [24, 24] });
      }
    } else if (circleRef.current) {
      circleRef.current.remove();
      circleRef.current = null;
    }
  }, [
    mapReady,
    latitude,
    longitude,
    radiusKm,
    coverageCenter,
    coverageCenterLabel,
    hasValidCoords,
    hasValidCoverageCenter,
    disabled,
  ]);

  const handleUseCurrentLocation = () => {
    if (disabled) return;
    setGeoError(null);

    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGeoError("Tu navegador no soporta geolocalización.");
      return;
    }

    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGeoLoading(false);
        const nextLat = roundCoord(position.coords.latitude);
        const nextLng = roundCoord(position.coords.longitude);
        onChangeRef.current(
          { latitude: nextLat, longitude: nextLng },
          { source: "geolocation" }
        );
        mapRef.current?.setView([nextLat, nextLng], 15);
      },
      (err) => {
        setGeoLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError(
            "Permiso de ubicación denegado. Busca tu dirección o toca directamente en el mapa."
          );
        } else {
          setGeoError(
            "No pudimos obtener tu ubicación actual. Toca directamente en el mapa."
          );
        }
      },
      { enableHighAccuracy: true, timeout: 10_000 }
    );
  };

  const handleCenterPin = () => {
    if (!mapRef.current) return;
    if (hasValidCoords) {
      mapRef.current.setView(
        [latitude as number, longitude as number],
        Math.max(mapRef.current.getZoom(), 15)
      );
      return;
    }
    if (circleRef.current) {
      mapRef.current.fitBounds(circleRef.current.getBounds(), {
        padding: [24, 24],
      });
      return;
    }
    if (hasValidCoverageCenter && coverageCenter) {
      mapRef.current.setView(
        [coverageCenter.latitude, coverageCenter.longitude],
        14
      );
    }
  };

  const hasSearchBar = typeof onAddressChange === "function";
  const showSuggestions = !disabled && addressSuggestions.length > 0;
  const showCoverageLegend =
    hasValidCoverageCenter && typeof radiusKm === "number" && radiusKm > 0;

  return (
    <div className={`space-y-2.5 ${className}`}>
      {(label || headerAction) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {label ? (
            <label
              htmlFor={hasSearchBar ? resolvedAddressId : undefined}
              className="text-sm font-semibold text-on-surface"
            >
              {label}
              {addressRequired && (
                <span aria-hidden="true" className="text-error">
                  {" "}
                  *
                </span>
              )}
            </label>
          ) : (
            <span />
          )}
          {headerAction}
        </div>
      )}

      <div
        className={`nexofood-map-shell relative isolate z-0 w-full ${heightClassName} rounded-2xl border ${
          addressError ? "border-error" : "border-outline-variant/80"
        } overflow-hidden bg-surface-container shadow-level-1`}
      >
        <div ref={mapContainerRef} className="w-full h-full" />

        {/* Controles superiores flotantes: barra de búsqueda con sugerencias + botones de ubicación */}
        <div className="absolute top-3 inset-x-3 z-[400] flex flex-wrap items-start justify-between gap-2 pointer-events-none">
          {hasSearchBar ? (
            <div className="pointer-events-auto relative w-full sm:w-auto sm:flex-1 sm:max-w-md">
              <div
                className={`flex items-center gap-1.5 w-full rounded-xl bg-surface-card/95 backdrop-blur-md border ${
                  addressError
                    ? "border-error/80"
                    : "border-outline-variant/70 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15"
                } shadow-level-2 p-1.5 pl-3 transition-shadow`}
              >
                <Icon
                  name="search"
                  size={18}
                  className="text-outline shrink-0"
                />
                <input
                  id={resolvedAddressId}
                  name={addressName}
                  type="text"
                  role="combobox"
                  autoComplete={addressAutoComplete}
                  maxLength={addressMaxLength}
                  required={addressRequired}
                  disabled={disabled}
                  value={addressValue ?? ""}
                  onChange={(e) => onAddressChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      e.stopPropagation();
                      onAddressSearch?.();
                    } else if (e.key === "Escape") {
                      onClearSuggestions?.();
                    }
                  }}
                  placeholder={addressPlaceholder}
                  aria-label={label || addressPlaceholder}
                  aria-invalid={Boolean(addressError)}
                  aria-expanded={showSuggestions}
                  aria-controls={showSuggestions ? listboxId : undefined}
                  aria-autocomplete="list"
                  className="min-w-0 flex-1 bg-transparent text-sm text-on-surface placeholder:text-outline focus:outline-none disabled:opacity-60"
                />
                {!disabled && Boolean(addressValue) && (
                  <button
                    type="button"
                    onClick={() => {
                      onAddressChange("");
                      onClearSuggestions?.();
                    }}
                    aria-label="Limpiar dirección"
                    className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-outline hover:text-on-surface hover:bg-surface-container cursor-pointer transition-colors shrink-0"
                  >
                    <Icon name="close" size={16} />
                  </button>
                )}
                {!disabled && onAddressSearch && (
                  <button
                    type="button"
                    onClick={onAddressSearch}
                    disabled={
                      isSearchingAddress ||
                      (addressValue?.trim().length ?? 0) < 3
                    }
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-bold shadow-xs hover:bg-on-primary-fixed-variant disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors shrink-0"
                  >
                    {isSearchingAddress ? (
                      <>
                        <span
                          className="inline-block h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin"
                          aria-hidden="true"
                        />
                        <span>Buscando</span>
                      </>
                    ) : (
                      <span>Buscar</span>
                    )}
                  </button>
                )}
              </div>

              {showSuggestions && (
                <ul
                  id={listboxId}
                  role="listbox"
                  aria-label="Ubicaciones sugeridas"
                  className="mt-1.5 max-h-52 overflow-y-auto rounded-xl bg-surface-card/98 backdrop-blur-md border border-outline-variant/80 shadow-level-3 divide-y divide-outline-variant/40"
                >
                  {addressSuggestions.map((item, idx) => (
                    <li
                      key={`${item.latitude}-${item.longitude}-${idx}`}
                      role="option"
                      aria-selected={false}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectSuggestion?.(item)}
                        className="w-full flex items-start gap-2.5 px-3 py-2.5 text-left hover:bg-mint-subtle/70 transition-colors cursor-pointer"
                      >
                        <Icon
                          name="location_on"
                          size={17}
                          className="text-primary mt-0.5 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-on-surface truncate">
                            {item.title || item.displayName}
                          </p>
                          {item.district && (
                            <p className="text-[11px] text-on-surface-variant truncate">
                              {item.district}
                            </p>
                          )}
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <span />
          )}

          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 ml-auto">
            {!disabled && (
              <button
                type="button"
                onClick={handleUseCurrentLocation}
                disabled={geoLoading}
                title="Detectar mi ubicación actual"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface-card/95 backdrop-blur-md border border-outline-variant/70 text-xs font-semibold text-on-surface shadow-level-2 hover:bg-surface-card hover:text-primary disabled:opacity-60 cursor-pointer transition-colors"
              >
                <Icon
                  name="my_location"
                  size={15}
                  className="text-primary shrink-0"
                />
                <span>{geoLoading ? "Ubicando..." : "Mi ubicación"}</span>
              </button>
            )}
            {(hasValidCoords || hasValidCoverageCenter) && (
              <button
                type="button"
                onClick={handleCenterPin}
                title={
                  hasValidCoords
                    ? "Centrar mapa en el pin"
                    : "Centrar en zona de cobertura"
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface-card/95 backdrop-blur-md border border-outline-variant/70 text-xs font-semibold text-on-surface shadow-level-2 hover:bg-surface-card hover:text-primary cursor-pointer transition-colors"
              >
                <Icon
                  name="center_focus_strong"
                  size={15}
                  className="text-primary shrink-0"
                />
                <span>{hasValidCoords ? "Centrar pin" : "Ver zona"}</span>
              </button>
            )}
          </div>
        </div>

        {/* Píldora inferior izquierda flotante */}
        <div className="absolute bottom-3 left-3 z-[400] max-w-[calc(100%-5.5rem)] pointer-events-none">
          <div className="pointer-events-auto inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-card/95 backdrop-blur-md border border-outline-variant/70 shadow-level-2 text-xs font-medium text-on-surface">
            <span
              className={`h-2 w-2 rounded-full shrink-0 ${
                disabled
                  ? "bg-outline"
                  : isSearchingAddress || isReverseGeocoding
                    ? "bg-primary animate-pulse"
                    : "bg-primary"
              }`}
              aria-hidden="true"
            />
            <span className="truncate">
              {disabled
                ? "Ubicación registrada (solo lectura)"
                : isReverseGeocoding
                  ? "Obteniendo dirección del punto..."
                  : isSearchingAddress
                    ? "Buscando ubicaciones..."
                    : "Arrastra el pin o toca para mover"}
            </span>
          </div>
        </div>
      </div>

      {showCoverageLegend && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-on-surface-variant">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full bg-inverse-surface-dark inline-block"
              aria-hidden="true"
            />
            <span>
              {coverageCenterLabel} (radio {(radiusKm as number).toFixed(1)} km)
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full bg-primary inline-block"
              aria-hidden="true"
            />
            <span>Tu punto de entrega</span>
          </span>
        </div>
      )}

      {addressError && (
        <p className="flex items-center gap-1 text-xs font-semibold text-error">
          <Icon name="error" size={14} />
          <span>{addressError}</span>
        </p>
      )}

      {geocodeError && (
        <p
          role="status"
          className="flex items-center gap-1.5 text-xs text-on-surface-variant"
        >
          <Icon name="info" size={14} className="text-primary shrink-0" />
          <span>{geocodeError}</span>
        </p>
      )}

      {geoError && <Alert variant="warning">{geoError}</Alert>}
    </div>
  );
};
