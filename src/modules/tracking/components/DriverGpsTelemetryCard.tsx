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

const MIN_MOVE_SEND_INTERVAL_MS = 5_000;
const HEARTBEAT_INTERVAL_MS = 15_000;
const ERROR_RETRY_BACKOFF_MS = 8_000;
const MOVE_THRESHOLD_METERS = 10;

// Filtros de calidad de señal GPS (alineados con el backend: maxAcceptableAccuracyM = 150 m)
const MAX_ACCEPTABLE_ACCURACY_M = 150;
const GOOD_ACCURACY_THRESHOLD_M = 50;
const COARSE_REGRESSION_ACCURACY_M = 80;
const RECENT_GOOD_FIX_WINDOW_MS = 60_000;
const MAX_POSITION_AGE_MS = 30_000;
const HIGH_ACCURACY_RETRY_AFTER_FALLBACK_MS = 30_000;
const RESUME_DEBOUNCE_MS = 1_500;

const ONE_SHOT_HIGH_ACCURACY_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 15_000,
  maximumAge: 5_000,
};

const HIGH_ACCURACY_WATCH_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 20_000,
  maximumAge: 0,
};

const LOW_ACCURACY_WATCH_OPTIONS: PositionOptions = {
  enableHighAccuracy: false,
  timeout: 15_000,
  maximumAge: 5_000,
};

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
      return "Tardó demasiado en obtener tu ubicación. Reintentando automáticamente...";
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
  const { mutateAsync: sendLocationAsync, isPending: isSendingLocation } =
    useSendDriverOrderLocationMutation(tenantId);

  const [geoError, setGeoError] = useState<string | null>(() =>
    typeof navigator !== "undefined" && !("geolocation" in navigator)
      ? "Este navegador no permite compartir la ubicación."
      : null
  );
  const [apiError, setApiError] = useState<string | null>(null);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [lastPingResult, setLastPingResult] =
    useState<DeliveryTrackingResponse | null>(null);
  const [lastAcceptedAccuracyM, setLastAcceptedAccuracyM] = useState<
    number | null
  >(null);
  const [waitingAccuracyM, setWaitingAccuracyM] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [restartToken, setRestartToken] = useState(0);

  const watchIdRef = useRef<number | null>(null);
  const intervalIdRef = useRef<number | null>(null);
  const fallbackUpgradeTimerRef = useRef<number | null>(null);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const latestPosRef = useRef<GeolocationPosition | null>(null);
  const lastGoodFixRef = useRef<{
    accuracyM: number;
    receivedAtMs: number;
  } | null>(null);
  const isSendingRef = useRef(false);
  const lastSentAtMsRef = useRef(0);
  const lastFailedAtMsRef = useRef(0);
  const lastResumeAtMsRef = useRef(0);
  const lastSentCoordsRef = useRef<{ lat: number; lng: number } | null>(null);
  const onLocationUpdatedRef = useRef(onLocationUpdated);
  const sendLocationAsyncRef = useRef(sendLocationAsync);

  useEffect(() => {
    onLocationUpdatedRef.current = onLocationUpdated;
  }, [onLocationUpdated]);

  useEffect(() => {
    sendLocationAsyncRef.current = sendLocationAsync;
  }, [sendLocationAsync]);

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

      try {
        const res = await sendLocationAsyncRef.current({
          orderId,
          location: payload,
        });
        const now = Date.now();
        lastSentAtMsRef.current = now;
        lastFailedAtMsRef.current = 0;
        lastSentCoordsRef.current = {
          lat: payload.latitude,
          lng: payload.longitude,
        };
        setApiError(null);
        setNowMs(now);
        setLastPingResult(res);
        onLocationUpdatedRef.current?.(res);
      } catch (err) {
        lastFailedAtMsRef.current = Date.now();
        setApiError(getApiErrorMessage(err));
      } finally {
        isSendingRef.current = false;
      }
    },
    [orderId]
  );

  const handleNewPosition = useCallback(
    (position: GeolocationPosition, forceSend = false) => {
      const { coords } = position;
      if (
        !Number.isFinite(coords.latitude) ||
        !Number.isFinite(coords.longitude)
      ) {
        return;
      }

      const now = Date.now();

      // Descartar lecturas obsoletas o fuera de orden
      if (typeof position.timestamp === "number" && position.timestamp > 0) {
        if (now - position.timestamp > MAX_POSITION_AGE_MS) {
          return;
        }
        if (
          latestPosRef.current &&
          typeof latestPosRef.current.timestamp === "number" &&
          position.timestamp < latestPosRef.current.timestamp
        ) {
          return;
        }
      }

      const accuracyM =
        typeof coords.accuracy === "number" &&
        Number.isFinite(coords.accuracy) &&
        coords.accuracy >= 0
          ? coords.accuracy
          : null;

      // Rechazar lecturas imprecisas (antena celular / IP > 150 m) para no envenenar el mapa ni disparar falsos saltos
      if (accuracyM !== null && accuracyM > MAX_ACCEPTABLE_ACCURACY_M) {
        if (!latestPosRef.current) {
          setWaitingAccuracyM(Math.round(accuracyM));
        }
        return;
      }

      // Evitar que una lectura degradada sobrescriba un fix GPS preciso reciente
      const lastGood = lastGoodFixRef.current;
      if (
        accuracyM !== null &&
        lastGood &&
        now - lastGood.receivedAtMs <= RECENT_GOOD_FIX_WINDOW_MS &&
        accuracyM > COARSE_REGRESSION_ACCURACY_M &&
        accuracyM > lastGood.accuracyM * 2
      ) {
        return;
      }

      if (accuracyM !== null && accuracyM <= GOOD_ACCURACY_THRESHOLD_M) {
        lastGoodFixRef.current = { accuracyM, receivedAtMs: now };
      }

      setGeoError(null);
      setWaitingAccuracyM(null);
      setLastAcceptedAccuracyM(accuracyM !== null ? Math.round(accuracyM) : null);
      latestPosRef.current = position;

      const inErrorBackoff =
        !forceSend &&
        lastFailedAtMsRef.current > 0 &&
        now - lastFailedAtMsRef.current < ERROR_RETRY_BACKOFF_MS;
      if (inErrorBackoff) {
        return;
      }

      const elapsed = now - lastSentAtMsRef.current;
      const prev = lastSentCoordsRef.current;
      const hasMoved =
        !prev ||
        approxDistanceMeters(
          prev.lat,
          prev.lng,
          coords.latitude,
          coords.longitude
        ) >= MOVE_THRESHOLD_METERS;

      if (
        forceSend ||
        lastSentAtMsRef.current === 0 ||
        elapsed >= HEARTBEAT_INTERVAL_MS ||
        (elapsed >= MIN_MOVE_SEND_INTERVAL_MS && hasMoved)
      ) {
        void sendPayload(mapPositionToPayload(position));
      }
    },
    [sendPayload]
  );

  const fetchHighAccuracyPosition = useCallback(
    (forceSend = false) => {
      if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          handleNewPosition(position, forceSend);
        },
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            setGeoError(formatGeolocationError(err));
          } else if (!latestPosRef.current) {
            setGeoError(formatGeolocationError(err));
          }
        },
        ONE_SHOT_HIGH_ACCURACY_OPTIONS
      );
    },
    [handleNewPosition]
  );

  const triggerManualRefresh = useCallback(() => {
    setGeoError(null);
    lastFailedAtMsRef.current = 0;
    setRestartToken((prev) => prev + 1);
  }, []);

  // Screen Wake Lock: evita que el teléfono apague la pantalla por inactividad durante el reparto
  useEffect(() => {
    if (typeof navigator === "undefined" || !("wakeLock" in navigator)) {
      return;
    }

    let cancelled = false;

    const requestWakeLock = async () => {
      if (
        cancelled ||
        typeof document === "undefined" ||
        document.visibilityState !== "visible"
      ) {
        return;
      }
      try {
        const sentinel = await navigator.wakeLock.request("screen");
        if (cancelled) {
          await sentinel.release();
          return;
        }
        wakeLockRef.current = sentinel;
        setWakeLockActive(true);
        sentinel.addEventListener("release", () => {
          if (wakeLockRef.current === sentinel) {
            wakeLockRef.current = null;
          }
          if (!cancelled) {
            setWakeLockActive(false);
          }
        });
      } catch {
        if (!cancelled) {
          setWakeLockActive(false);
        }
      }
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        void requestWakeLock();
      }
    };

    void requestWakeLock();
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("focus", handleVisibilityOrFocus);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      const sentinel = wakeLockRef.current;
      wakeLockRef.current = null;
      if (sentinel) {
        void sentinel.release().catch(() => {});
      }
    };
  }, []);

  // Seguimiento automático en vivo con alta precisión, filtro de calidad y recuperación al volver de pantalla apagada
  useEffect(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      return;
    }

    let cancelled = false;

    const clearFallbackTimer = () => {
      if (fallbackUpgradeTimerRef.current !== null) {
        window.clearTimeout(fallbackUpgradeTimerRef.current);
        fallbackUpgradeTimerRef.current = null;
      }
    };

    const clearWatch = () => {
      if (watchIdRef.current !== null && "geolocation" in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };

    const startWatch = (highAccuracy: boolean) => {
      if (cancelled) return;
      clearWatch();
      clearFallbackTimer();

      if (!highAccuracy) {
        // Reintentar subir a alta precisión automáticamente tras 30 s
        fallbackUpgradeTimerRef.current = window.setTimeout(() => {
          fallbackUpgradeTimerRef.current = null;
          if (!cancelled) {
            startWatch(true);
          }
        }, HIGH_ACCURACY_RETRY_AFTER_FALLBACK_MS);
      }

      watchIdRef.current = navigator.geolocation.watchPosition(
        (position) => {
          if (cancelled) return;
          handleNewPosition(position);
        },
        (err) => {
          if (cancelled) return;
          if (
            highAccuracy &&
            (err.code === err.TIMEOUT || err.code === err.POSITION_UNAVAILABLE)
          ) {
            // Fallback temporal (igualmente filtrado por precisión <= 150 m)
            startWatch(false);
            return;
          }
          if (err.code === err.PERMISSION_DENIED || !latestPosRef.current) {
            setGeoError(formatGeolocationError(err));
          }
        },
        highAccuracy ? HIGH_ACCURACY_WATCH_OPTIONS : LOW_ACCURACY_WATCH_OPTIONS
      );
    };

    // 1. Iniciar adquisición y seguimiento continuo con alta precisión
    fetchHighAccuracyPosition(true);
    startWatch(true);

    // 2. Heartbeat estacionario cada 15 s (respeta backoff ante errores)
    intervalIdRef.current = window.setInterval(() => {
      if (cancelled) return;
      const now = Date.now();
      if (
        lastFailedAtMsRef.current > 0 &&
        now - lastFailedAtMsRef.current < ERROR_RETRY_BACKOFF_MS
      ) {
        return;
      }
      if (latestPosRef.current) {
        if (now - lastSentAtMsRef.current >= HEARTBEAT_INTERVAL_MS - 500) {
          void sendPayload(mapPositionToPayload(latestPosRef.current));
        }
      } else {
        fetchHighAccuracyPosition(false);
      }
    }, HEARTBEAT_INTERVAL_MS);

    // 3. Al desbloquear la pantalla, volver a la pestaña o recuperar red: re-sincronizar sin duplicar eventos
    const handleResume = () => {
      if (cancelled) return;
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "hidden"
      ) {
        return;
      }
      const now = Date.now();
      if (now - lastResumeAtMsRef.current < RESUME_DEBOUNCE_MS) {
        return;
      }
      lastResumeAtMsRef.current = now;
      isSendingRef.current = false;
      fetchHighAccuracyPosition(true);
      startWatch(true);
    };

    document.addEventListener("visibilitychange", handleResume);
    window.addEventListener("focus", handleResume);
    window.addEventListener("pageshow", handleResume);
    window.addEventListener("online", handleResume);

    return () => {
      cancelled = true;
      clearWatch();
      clearFallbackTimer();
      if (intervalIdRef.current !== null) {
        window.clearInterval(intervalIdRef.current);
        intervalIdRef.current = null;
      }
      document.removeEventListener("visibilitychange", handleResume);
      window.removeEventListener("focus", handleResume);
      window.removeEventListener("pageshow", handleResume);
      window.removeEventListener("online", handleResume);
    };
  }, [fetchHighAccuracyPosition, handleNewPosition, restartToken, sendPayload]);

  const statusText = lastUpdatedAt
    ? `Actualizado ${formatRelativeTimestamp(lastUpdatedAt, nowMs)}${
        lastAcceptedAccuracyM !== null ? ` · ±${lastAcceptedAccuracyM} m` : ""
      }`
    : waitingAccuracyM !== null
      ? `Esperando señal GPS precisa (±${waitingAccuracyM} m)...`
      : "Obteniendo señal GPS...";

  return (
    <section
      aria-label={`Ubicación en vivo del pedido ${orderNumber}`}
      className="rounded-2xl border border-primary/40 bg-mint-subtle/30 p-3.5 sm:p-4 space-y-3 transition-colors"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary text-on-primary">
            <Icon name="my_location" size={18} />
          </span>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="relative flex h-2.5 w-2.5 shrink-0"
                aria-hidden="true"
              >
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary" />
              </span>
              <p className="text-sm font-bold text-on-surface leading-snug">
                Compartiendo tu ubicación en vivo
              </p>
            </div>
            <p className="mt-0.5 text-xs text-on-surface-variant tabular-nums">
              {statusText}
              {wakeLockActive ? " · Pantalla activa" : ""}
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          icon="refresh"
          iconPosition="left"
          className="shrink-0"
          isLoading={isSendingLocation}
          onClick={triggerManualRefresh}
        >
          Actualizar
        </Button>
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
    </section>
  );
}
