"use client";

import React, { useId, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { MapPicker } from "@/components/ui/MapPicker";
import { useAddressGeocode } from "@/hooks/use-address-geocode";
import { getApiErrorMessage } from "@/lib/api-client";
import { formatCurrencyPEN, formatDateTime } from "@/lib/format";
import type { TenantResponse } from "@/schemas/tenant.schema";
import { useStoreUi } from "@/stores/store-ui.store";
import { useDeliveryEstimateQuery } from "../../queries/use-delivery-estimate-query";
import {
  useMyAddressesQuery,
  useStoreMeQuery,
} from "../../queries/use-store-auth-query";

interface CoverageEstimatorProps {
  tenant: TenantResponse;
}

export const CoverageEstimator: React.FC<CoverageEstimatorProps> = ({
  tenant,
}) => {
  const deliveryPreview = useStoreUi((s) => s.deliveryPreview);
  const setDeliveryPreview = useStoreUi((s) => s.setDeliveryPreview);

  const { data: user } = useStoreMeQuery();
  const { data: addresses = [] } = useMyAddressesQuery(Boolean(user));

  const addressInputId = useId();
  const [isExpanded, setIsExpanded] = useState(false);
  const [isMapOpen, setIsMapOpen] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [addressInput, setAddressInput] = useState(() => {
    const label = deliveryPreview?.slug === tenant.slug ? deliveryPreview.addressLabel : "";
    return label && label !== "Mi ubicación actual" && label !== "Ubicación en mapa"
      ? label
      : "";
  });

  const currentSelection =
    deliveryPreview && deliveryPreview.slug === tenant.slug
      ? deliveryPreview
      : null;

  const lat = currentSelection?.latitude ?? null;
  const lng = currentSelection?.longitude ?? null;

  const addressGeocode = useAddressGeocode({
    address: addressInput,
    hasInitialCoords: false,
    resetKey: `coverage-${tenant.slug}`,
    enabled: isExpanded,
    onResolved: ({ latitude, longitude }) => {
      setDeliveryPreview({
        slug: tenant.slug,
        latitude,
        longitude,
        customerAddressId: null,
        addressLabel: addressInput.trim() || "Ubicación en mapa",
      });
      setIsMapOpen(true);
    },
  });

  const {
    data: estimate,
    isFetching,
    isError,
    error,
  } = useDeliveryEstimateQuery(tenant.slug, lat, lng, tenant.isActive);

  const storeCenter =
    tenant.latitude !== null && tenant.longitude !== null
      ? { latitude: tenant.latitude, longitude: tenant.longitude }
      : undefined;

  const handleUseMyLocation = () => {
    setGeoError(null);
    setIsExpanded(true);
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGeoError("Tu navegador no soporta geolocalización.");
      return;
    }

    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoLoading(false);
        const roundedLat =
          Math.round(pos.coords.latitude * 1_000_000) / 1_000_000;
        const roundedLng =
          Math.round(pos.coords.longitude * 1_000_000) / 1_000_000;
        setDeliveryPreview({
          slug: tenant.slug,
          latitude: roundedLat,
          longitude: roundedLng,
          customerAddressId: null,
          addressLabel: "Mi ubicación actual",
        });
      },
      (err) => {
        setGeoLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError(
            "Permiso de ubicación denegado. Selecciona tu punto en el mapa."
          );
        } else {
          setGeoError(
            "No pudimos obtener tu ubicación actual. Abre el mapa para marcar tu punto."
          );
        }
        setIsMapOpen(true);
      },
      { enableHighAccuracy: true, timeout: 10_000 }
    );
  };

  const toggleDetails = () => {
    setIsExpanded((prev) => {
      const next = !prev;
      if (!next) setIsMapOpen(false);
      return next;
    });
  };

  return (
    <section
      aria-label="Cobertura y costo de envío"
      className="rounded-2xl border border-outline-variant/50 bg-surface-card/90 px-4 py-3.5 shadow-level-1 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-mint-subtle text-primary flex items-center justify-center shrink-0">
            <Icon name="two_wheeler" size={20} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-on-surface">
                {currentSelection?.addressLabel
                  ? `Entrega a: ${currentSelection.addressLabel}`
                  : "Entrega a domicilio"}
              </span>
              {estimate && !isFetching && (
                <Badge
                  variant={estimate.withinCoverage ? "success" : "danger"}
                  size="sm"
                  dot
                >
                  {estimate.withinCoverage
                    ? `${formatCurrencyPEN(estimate.deliveryFee)} · ${
                        estimate.minMinutes !== null &&
                        estimate.maxMinutes !== null
                          ? `${estimate.minMinutes}–${estimate.maxMinutes} min`
                          : "En cobertura"
                      }`
                    : "Fuera de cobertura"}
                </Badge>
              )}
            </div>
            <p className="text-xs text-on-surface-variant tabular-nums">
              Radio de reparto: {tenant.deliveryRadiusKm.toFixed(1)} km · Envío
              base: {formatCurrencyPEN(tenant.defaultDeliveryFee)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon="my_location"
            iconPosition="left"
            isLoading={geoLoading}
            onClick={handleUseMyLocation}
          >
            Mi ubicación
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            icon={isExpanded ? "expand_less" : "tune"}
            iconPosition="left"
            aria-expanded={isExpanded}
            onClick={toggleDetails}
          >
            {isExpanded ? "Ocultar" : "Elegir dirección"}
          </Button>
        </div>
      </div>

      {isExpanded && (
        <div className="pt-3 border-t border-outline-variant/40 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {user && addresses.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-on-surface-variant">
                  Guardadas:
                </span>
                {addresses.map((addr) => {
                  const selected =
                    currentSelection?.customerAddressId === addr.id;
                  return (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() =>
                        setDeliveryPreview({
                          slug: tenant.slug,
                          latitude: addr.latitude,
                          longitude: addr.longitude,
                          customerAddressId: addr.id,
                          addressLabel: addr.title || addr.addressLine,
                        })
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
                        selected
                          ? "bg-primary text-on-primary border-primary"
                          : "bg-surface-container-low text-on-surface border-outline-variant hover:border-primary"
                      }`}
                    >
                      <Icon name="location_on" size={14} />
                      <span>{addr.title || addr.addressLine}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-on-surface-variant">
                Marca tu ubicación en el mapa para calcular la tarifa exacta.
              </p>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={isMapOpen ? "expand_less" : "map"}
              iconPosition="left"
              aria-expanded={isMapOpen}
              onClick={() => setIsMapOpen((v) => !v)}
            >
              {isMapOpen ? "Cerrar mapa" : "Marcar en mapa"}
            </Button>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={addressInputId}
              className="block text-xs font-semibold text-on-surface"
            >
              Tu dirección de entrega
            </label>
            <input
              id={addressInputId}
              type="text"
              maxLength={255}
              value={addressInput}
              onChange={(e) => setAddressInput(e.target.value)}
              placeholder="Ej. Av. Larco 456, Miraflores"
              className="w-full min-h-[40px] rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2 text-sm text-on-surface placeholder:text-outline focus:bg-surface-card focus:border-primary focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p role="status" className="text-xs text-on-surface-variant">
                {addressGeocode.isGeocoding
                  ? "Ubicando dirección en el mapa..."
                  : addressGeocode.isManuallyAdjusted
                    ? "Punto ajustado manualmente en el mapa (tu dirección escrita se mantiene intacta)."
                    : addressGeocode.lastMatchedDisplayName
                      ? "El mapa se ubicó según tu dirección. Puedes mover el marcador para afinar el punto."
                      : "Escribe tu dirección para ubicarla en el mapa y calcular el envío."}
              </p>
              {addressInput.trim().length >= 5 && (
                <button
                  type="button"
                  onClick={() => void addressGeocode.syncFromAddressNow()}
                  className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                >
                  Ubicar en el mapa según dirección
                </button>
              )}
            </div>
          </div>

          {geoError && <Alert variant="warning">{geoError}</Alert>}

          {isMapOpen && (
            <div className="pt-2">
              <MapPicker
                latitude={lat}
                longitude={lng}
                onChange={({ latitude, longitude }) => {
                  addressGeocode.markManuallyAdjusted();
                  setDeliveryPreview({
                    slug: tenant.slug,
                    latitude,
                    longitude,
                    customerAddressId: null,
                    addressLabel:
                      addressInput.trim() ||
                      currentSelection?.addressLabel ||
                      "Ubicación en mapa",
                  });
                }}
                defaultCenter={storeCenter}
                radiusKm={tenant.deliveryRadiusKm}
                heightClassName="h-60"
                label="Marca tu punto de entrega para estimar costo y tiempo"
              />
            </div>
          )}

          {isFetching && (
            <p
              role="status"
              className="flex items-center gap-2 text-xs font-semibold text-primary"
            >
              <Icon name="sync" size={16} className="animate-spin" />
              <span>Calculando cobertura y tiempo estimado...</span>
            </p>
          )}

          {isError && (
            <Alert variant="warning">
              {getApiErrorMessage(
                error,
                "No pudimos calcular el estimado de delivery para esa ubicación."
              )}
            </Alert>
          )}

          {estimate && !isFetching && (
            <div
              className={`rounded-xl border p-3.5 space-y-2 ${
                estimate.withinCoverage
                  ? "bg-mint-subtle/50 border-primary-fixed-dim"
                  : "bg-error-container/40 border-error/30"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-on-surface">
                  {estimate.message}
                </p>
                {estimate.estimatedArrivalAt && estimate.withinCoverage && (
                  <span className="text-xs font-semibold text-on-surface-variant tabular-nums">
                    Llegada aprox.: {formatDateTime(estimate.estimatedArrivalAt)}
                  </span>
                )}
              </div>

              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1">
                <div>
                  <dt className="text-on-surface-variant">Distancia lineal</dt>
                  <dd className="font-bold text-on-surface tabular-nums">
                    {estimate.straightDistanceKm.toFixed(2)} km
                  </dd>
                </div>
                <div>
                  <dt className="text-on-surface-variant">Ruta estimada</dt>
                  <dd className="font-bold text-on-surface tabular-nums">
                    {estimate.estimatedRouteDistanceKm.toFixed(2)} km
                  </dd>
                </div>
                <div>
                  <dt className="text-on-surface-variant">Tarifa de envío</dt>
                  <dd className="font-bold text-on-surface tabular-nums">
                    {formatCurrencyPEN(estimate.deliveryFee)}
                  </dd>
                </div>
                <div>
                  <dt className="text-on-surface-variant">Tiempo estimado</dt>
                  <dd className="font-bold text-on-surface tabular-nums">
                    {estimate.minMinutes !== null && estimate.maxMinutes !== null
                      ? `${estimate.minMinutes}–${estimate.maxMinutes} min`
                      : "No disponible"}
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
