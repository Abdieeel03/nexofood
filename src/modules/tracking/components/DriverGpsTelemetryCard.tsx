"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { getApiErrorMessage } from "@/lib/api-client";
import { formatRelativeTimestamp } from "@/modules/orders/utils/time";
import type {
  DeliveryTrackingResponse,
  DriverLocationUpdateRequest,
} from "@/schemas/tracking.schema";
import { useSendDriverOrderLocationMutation } from "../mutations/use-tracking-mutations";
import { useDriverOrderTrackingQuery } from "../queries/use-tracking-queries";

export interface DriverGpsTelemetryCardProps {
  tenantId: string;
  orderId: string;
  orderNumber: string;
  onLocationUpdated?: (tracking: DeliveryTrackingResponse) => void;
}

const MIN_MOVE_SEND_INTERVAL_MS = 1_500;
const HEARTBEAT_INTERVAL_MS = 3_000;
const MOVE_THRESHOLD_METERS = 5;

function approxDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const avgLatRad = (((lat1 + lat2) / 2) * Math.PI) / 180;
  const dLatM = (lat2 - lat1) * 111_320;
  const dLngM = (lng2 - lng1) * 111_320 * Math.cos(avgLatRad);
  return Math.hypot(dLatM, dLngM);
}

function mapPositionToPayload(
  position: GeolocationPosition
): DriverLocationUpdateRequest {
  const { coords } = position;
  const heading =
    typeof coords.heading === "number" &&
    Number.isFinite(coords.heading) &&
    coords.heading >= 0 &&
    coords.heading <= 360
      ? Number(coords.heading.toFixed(1))
      : undefined;

  const speedKmh =
    typeof coords.speed === "number" &&
    Number.isFinite(coords.speed) &&
    coords.speed >= 0
      ? Math.min(200, Number((coords.speed * 3.6).toFixed(1)))
      : undefined;

  const accuracyM =
    typeof coords.accuracy === "number" &&
    Number.isFinite(coords.accuracy) &&
    coords.accuracy >= 0
      ? Number(coords.accuracy.toFixed(1))
      : undefined;

  return {
    latitude: coords.latitude,
    longitude: coords.longitude,
    heading,
    speedKmh,
    accuracyM,
  };
}

function formatGeolocationError(err: GeolocationPositionError): string {
  switch (err.code) {
    case err.PERMISSION_DENIED:
      return "Activa el permiso de ubicación en tu navegador para compartir tu ruta con el cliente.";
    case err.POSITION_UNAVAILABLE:
      return "Tu dispositivo no puede obtener la ubicación en este momento.";
    case err.TIMEOUT:
      return "Tardó demasiado en obtener tu ubicación. Intenta nuevamente.";
    default:
      return "No se pudo obtener tu ubicación actual.";
  }
}

export function DriverGpsTelemetryCard({
  tenantId,
  orderId,
  orderNumber,
  onLocationUpdated,
}: DriverGpsTelemetryCardProps) {
  const trackingQuery = useDriverOrderTrackingQuery(tenantId, orderId, false);
  const sendLocationMutation = useSendDriverOrderLocationMutation(tenantId);

  const [isAutoTracking, setIsAutoTracking] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [lastPingResult, setLastPingResult] =
    useState<DeliveryTrackingResponse | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const watchIdRef = useRef<number | null>(null);
  const intervalIdRef = useRef<number | null>(null);
  const latestPosRef = useRef<GeolocationPosition | null>(null);
  const isSendingRef = useRef(false);
  const lastSentAtMsRef = useRef(0);
  const lastSentCoordsRef = useRef<{ lat: number; lng: number } | null>(null);
  const onLocationUpdatedRef = useRef(onLocationUpdated);

  useEffect(() => {
    onLocationUpdatedRef.current = onLocationUpdated;
  }, [onLocationUpdated]);

  const currentTelemetry = lastPingResult ?? trackingQuery.data ?? null;
  const lastUpdatedAt = currentTelemetry?.lastUpdatedAt ?? null;

  useEffect(() => {
    if (!lastUpdatedAt) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 5_000);
    return () => window.clearInterval(timer);
  }, [lastUpdatedAt]);

  const sendPayload = useCallback(
    async (payload: DriverLocationUpdateRequest) => {
      if (isSendingRef.current) return;
      isSendingRef.current = true;
      setApiError(null);

      try {
        const res = await sendLocationMutation.mutateAsync({
          orderId,
          location: payload,
        });
        const now = Date.now();
        lastSentAtMsRef.current = now;
        lastSentCoordsRef.current = {
          lat: payload.latitude,
          lng: payload.longitude,
        };
        setNowMs(now);
        setLastPingResult(res);
        onLocationUpdatedRef.current?.(res);
      } catch (err) {
        setApiError(getApiErrorMessage(err));
      } finally {
        isSendingRef.current = false;
      }
    },
    [orderId, sendLocationMutation]
  );

  const triggerSingleGpsPing = useCallback(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGeoError("Este navegador no permite compartir la ubicación.");
      return;
    }

    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        latestPosRef.current = position;
        void sendPayload(mapPositionToPayload(position));
      },
      (err) => {
        setGeoError(formatGeolocationError(err));
      },
      {
        enableHighAccuracy: true,
        timeout: 10_000,
        maximumAge: 2_000,
      }
    );
  }, [sendPayload]);

  const startAutoTracking = useCallback(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGeoError("Este navegador no permite compartir la ubicación.");
      return;
    }
    setGeoError(null);
    setIsAutoTracking(true);
  }, []);

  const stopAutoTracking = useCallback(() => {
    if (
      watchIdRef.current !== null &&
      typeof navigator !== "undefined" &&
      "geolocation" in navigator
    ) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (intervalIdRef.current !== null) {
      window.clearInterval(intervalIdRef.current);
      intervalIdRef.current = null;
    }
    setIsAutoTracking(false);
  }, []);

  useEffect(() => {
    if (
      !isAutoTracking ||
      typeof navigator === "undefined" ||
      !("geolocation" in navigator)
    ) {
      return;
    }

    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        setGeoError(null);
        latestPosRef.current = position;
        const now = Date.now();
        const elapsed = now - lastSentAtMsRef.current;
        const prev = lastSentCoordsRef.current;
        const hasMoved =
          !prev ||
          approxDistanceMeters(
            prev.lat,
            prev.lng,
            position.coords.latitude,
            position.coords.longitude
          ) >= MOVE_THRESHOLD_METERS;

        if (
          lastSentAtMsRef.current === 0 ||
          elapsed >= HEARTBEAT_INTERVAL_MS ||
          (elapsed >= MIN_MOVE_SEND_INTERVAL_MS && hasMoved)
        ) {
          void sendPayload(mapPositionToPayload(position));
        }
      },
      (err) => {
        setGeoError(formatGeolocationError(err));
      },
      {
        enableHighAccuracy: true,
        timeout: 10_000,
        maximumAge: 2_000,
      }
    );

    intervalIdRef.current = window.setInterval(() => {
      if (latestPosRef.current) {
        const now = Date.now();
        if (now - lastSentAtMsRef.current >= HEARTBEAT_INTERVAL_MS - 200) {
          void sendPayload(mapPositionToPayload(latestPosRef.current));
        }
      } else {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            latestPosRef.current = position;
            void sendPayload(mapPositionToPayload(position));
          },
          (err) => {
            setGeoError(formatGeolocationError(err));
          },
          { enableHighAccuracy: true, timeout: 10_000, maximumAge: 2_000 }
        );
      }
    }, HEARTBEAT_INTERVAL_MS);

    return () => {
      if (watchIdRef.current !== null && "geolocation" in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      if (intervalIdRef.current !== null) {
        window.clearInterval(intervalIdRef.current);
        intervalIdRef.current = null;
      }
    };
  }, [isAutoTracking, sendPayload]);

  return (
    <section
      aria-label={`Ubicación en vivo del pedido ${orderNumber}`}
      className={`rounded-2xl border p-3.5 sm:p-4 space-y-3 transition-colors ${
        isAutoTracking
          ? "border-primary/40 bg-mint-subtle/30"
          : "border-outline-variant/80 bg-surface-container-low/70"
      }`}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <span
            className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
              isAutoTracking
                ? "bg-primary text-on-primary"
                : "bg-surface-container text-on-surface-variant"
            }`}
          >
            <Icon name="my_location" size={18} />
          </span>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {isAutoTracking && (
                <span
                  className="relative flex h-2.5 w-2.5 shrink-0"
                  aria-hidden="true"
                >
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary" />
                </span>
              )}
              <p className="text-sm font-bold text-on-surface leading-snug">
                {isAutoTracking
                  ? "Compartiendo tu ubicación en vivo"
                  : "Activa tu ubicación para que el cliente siga el pedido"}
              </p>
            </div>
            {lastUpdatedAt && (
              <p className="mt-0.5 text-xs text-on-surface-variant tabular-nums">
                Actualizado {formatRelativeTimestamp(lastUpdatedAt, nowMs)}
              </p>
            )}
          </div>
        </div>
      </div>

      {geoError && (
        <Alert
          variant="warning"
          title="Ubicación no disponible"
          onDismiss={() => setGeoError(null)}
        >
          {geoError}
        </Alert>
      )}

      {apiError && (
        <Alert
          variant="danger"
          title="No se pudo actualizar tu ubicación"
          onDismiss={() => setApiError(null)}
        >
          {apiError}
        </Alert>
      )}

      <div className="flex flex-col sm:flex-row gap-2">
        {isAutoTracking ? (
          <Button
            type="button"
            variant="dark"
            size="md"
            icon="pause_circle"
            iconPosition="left"
            className="w-full sm:flex-1 min-h-[48px]"
            onClick={stopAutoTracking}
          >
            Pausar
          </Button>
        ) : (
          <Button
            type="button"
            variant="secondary"
            size="md"
            icon="play_circle"
            iconPosition="left"
            className="w-full sm:flex-1 min-h-[48px]"
            onClick={startAutoTracking}
          >
            Activar ubicación en vivo
          </Button>
        )}

        <Button
          type="button"
          variant="outline"
          size="md"
          icon="send"
          iconPosition="left"
          className="w-full sm:w-auto min-h-[48px]"
          isLoading={sendLocationMutation.isPending}
          onClick={triggerSingleGpsPing}
        >
          Enviar ahora
        </Button>
      </div>
    </section>
  );
}
