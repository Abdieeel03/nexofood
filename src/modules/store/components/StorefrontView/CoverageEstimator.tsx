"use client";

import React, { useState } from "react";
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
import { useStoreCartQuery } from "../../queries/use-store-cart-query";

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
  const { data: cart } = useStoreCartQuery(tenant.slug, Boolean(user));

  const [isExpanded, setIsExpanded] = useState(false);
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
    onResolved: ({ latitude, longitude, displayName }) => {
      setDeliveryPreview({
        slug: tenant.slug,
        latitude,
        longitude,
        customerAddressId: null,
        addressLabel: displayName || addressInput.trim() || "Ubicación en mapa",
      });
    },
    onAddressTextResolved: (displayName) => {
      setAddressInput(displayName);
      const latest = useStoreUi.getState().deliveryPreview;
      if (latest && latest.slug === tenant.slug && !latest.customerAddressId) {
        setDeliveryPreview({
          ...latest,
          addressLabel: displayName,
        });
      }
    },
  });

  const {
    data: estimate,
    isFetching,
    isError,
    error,
  } = useDeliveryEstimateQuery(
    tenant.slug,
    lat,
    lng,
    tenant.isActive,
    cart?.total ?? null
  );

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
        void addressGeocode.resolveAddressFromCoords(roundedLat, roundedLng, {
          force: true,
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
            "No pudimos obtener tu ubicación actual. Marca tu punto en el mapa."
          );
        }
      },
      { enableHighAccuracy: true, timeout: 10_000 }
    );
  };

  const toggleDetails = () => {
    setIsExpanded((prev) => !prev);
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
                    ? `${
                        estimate.freeDeliveryApplied
                          ? "Envío gratis"
                          : formatCurrencyPEN(estimate.deliveryFee)
                      } · ${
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
              {tenant.maxDeliveryFee !== null &&
                ` · Máx.: ${formatCurrencyPEN(tenant.maxDeliveryFee)}`}
              {tenant.freeDeliveryMinSubtotal !== null &&
                ` · Gratis desde ${formatCurrencyPEN(tenant.freeDeliveryMinSubtotal)}`}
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
          {user && addresses.length > 0 && (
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
          )}

          {geoError && <Alert variant="warning">{geoError}</Alert>}

          <MapPicker
            latitude={lat}
            longitude={lng}
            onChange={({ latitude, longitude }, meta) => {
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
              void addressGeocode.resolveAddressFromCoords(latitude, longitude, {
                force:
                  meta?.source === "click" || meta?.source === "geolocation",
              });
            }}
            defaultCenter={storeCenter}
            coverageCenter={storeCenter ?? null}
            coverageCenterLabel={tenant.name}
            radiusKm={tenant.deliveryRadiusKm}
            addressValue={addressInput}
            onAddressChange={setAddressInput}
            onAddressSearch={() => void addressGeocode.syncFromAddressNow()}
            addressSuggestions={addressGeocode.suggestions}
            onSelectSuggestion={addressGeocode.selectSuggestion}
            onClearSuggestions={addressGeocode.clearSuggestions}
            addressPlaceholder="Ej. Estación Ayacucho o Av. Larco 456"
            isSearchingAddress={addressGeocode.isGeocoding}
            isReverseGeocoding={addressGeocode.isReverseGeocoding}
            geocodeError={addressGeocode.geocodeError}
            heightClassName="h-72 sm:h-80"
          />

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
                    {estimate.freeDeliveryApplied ? (
                      <span className="inline-flex items-center gap-1.5">
                        {estimate.originalDeliveryFee !== undefined &&
                          estimate.originalDeliveryFee > 0 && (
                            <span className="line-through text-on-surface-variant font-normal">
                              {formatCurrencyPEN(estimate.originalDeliveryFee)}
                            </span>
                          )}
                        <span className="text-primary">¡Gratis! (S/ 0.00)</span>
                      </span>
                    ) : (
                      <>
                        {formatCurrencyPEN(estimate.deliveryFee)}
                        {estimate.cappedByMaxFee && (
                          <span className="ml-1 text-[11px] font-semibold text-primary">
                            (tope máx.)
                          </span>
                        )}
                      </>
                    )}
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
              {estimate.withinCoverage &&
                !estimate.freeDeliveryApplied &&
                estimate.amountForFreeDelivery !== null &&
                estimate.amountForFreeDelivery > 0 && (
                  <p className="text-xs font-semibold text-primary tabular-nums">
                    Te faltan {formatCurrencyPEN(estimate.amountForFreeDelivery)}{" "}
                    en productos para obtener delivery gratis.
                  </p>
                )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
