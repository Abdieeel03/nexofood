"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { apiClient } from "@/lib/api-client";
import { getRealtimeApiBaseUrl } from "@/lib/realtime-url";
import { storeKeys } from "@/modules/store/queries/keys";
import {
  deliveryTrackingResponseSchema,
  type DeliveryTrackingResponse,
} from "@/schemas/tracking.schema";
import { trackingKeys } from "../queries/keys";

const trackingStreamTicketSchema = z.object({
  ticket: z.string().min(1),
  expiresInSeconds: z.number().optional(),
  expiresAt: z.string().optional(),
});
type TrackingStreamTicket = z.infer<typeof trackingStreamTicketSchema>;

export type UseTrackingStreamOptions =
  | {
      scope: "tenant";
      tenantId: string | undefined;
      enabled?: boolean;
    }
  | {
      scope: "store";
      slug: string;
      orderId: string;
      enabled?: boolean;
    };

export interface UseTrackingStreamResult {
  isConnected: boolean;
}

/**
 * Conecta al stream en tiempo real usando ticket temporal (`stream-ticket`)
 * + `EventSource` contra la URL resuelta por `getRealtimeApiBaseUrl()`,
 * actualizando de inmediato la caché de TanStack Query al recibir `tracking-update`.
 */
export function useTrackingStream(
  options: UseTrackingStreamOptions
): UseTrackingStreamResult {
  const queryClient = useQueryClient();
  const [isStreamConnected, setIsStreamConnected] = useState(false);

  const enabled = options.enabled ?? true;
  const scope = options.scope;
  const tenantId = scope === "tenant" ? options.tenantId : undefined;
  const slug = scope === "store" ? options.slug : undefined;
  const orderId = scope === "store" ? options.orderId : undefined;

  useEffect(() => {
    const canConnect =
      enabled &&
      typeof EventSource !== "undefined" &&
      (scope === "tenant" ? Boolean(tenantId) : Boolean(slug && orderId));

    if (!canConnect) {
      return;
    }

    let cancelled = false;
    let eventSource: EventSource | null = null;
    let reconnectTimer: number | null = null;
    const abortController = new AbortController();

    const ticketPath =
      scope === "tenant"
        ? `/tenants/${tenantId}/tracking/stream-ticket`
        : `/store/${encodeURIComponent(slug!)}/orders/${encodeURIComponent(orderId!)}/tracking/stream-ticket`;

    const streamPath =
      scope === "tenant"
        ? `/tenants/${tenantId}/tracking/stream`
        : `/store/${encodeURIComponent(slug!)}/orders/${encodeURIComponent(orderId!)}/tracking/stream`;

    const handleConnected = () => {
      if (!cancelled) {
        setIsStreamConnected(true);
      }
    };

    const handleTrackingUpdate = (event: MessageEvent<string>) => {
      try {
        const parsed = deliveryTrackingResponseSchema.safeParse(
          JSON.parse(event.data)
        );
        if (!parsed.success) return;

        const update = parsed.data;

        if (scope === "tenant" && tenantId) {
          queryClient.setQueryData<DeliveryTrackingResponse>(
            trackingKeys.order(tenantId, update.orderId, true),
            (prev) =>
              prev && update.routeHistory.length === 0
                ? { ...update, routeHistory: prev.routeHistory }
                : update
          );
          queryClient.setQueryData<DeliveryTrackingResponse>(
            trackingKeys.order(tenantId, update.orderId, false),
            update
          );
          queryClient.setQueryData<DeliveryTrackingResponse>(
            trackingKeys.driverOrder(tenantId, update.orderId, false),
            update
          );
          queryClient.setQueryData<DeliveryTrackingResponse>(
            trackingKeys.driverOrder(tenantId, update.orderId, true),
            (prev) =>
              prev && update.routeHistory.length === 0
                ? { ...update, routeHistory: prev.routeHistory }
                : update
          );

          queryClient.setQueryData<DeliveryTrackingResponse[]>(
            trackingKeys.active(tenantId),
            (prev) => {
              if (!prev) return prev;
              const isTerminal =
                !update.trackingActive ||
                update.orderStatus === "ENTREGADO" ||
                update.orderStatus === "CANCELADO";

              if (isTerminal) {
                return prev.filter((item) => item.orderId !== update.orderId);
              }

              const exists = prev.some(
                (item) => item.orderId === update.orderId
              );
              if (exists) {
                return prev.map((item) =>
                  item.orderId === update.orderId ? update : item
                );
              }
              return [update, ...prev];
            }
          );
        } else if (scope === "store" && slug && orderId) {
          queryClient.setQueryData<DeliveryTrackingResponse>(
            storeKeys.orderTracking(slug, orderId),
            (prev) =>
              prev && update.routeHistory.length === 0
                ? { ...update, routeHistory: prev.routeHistory }
                : update
          );
        }
      } catch {
        // Ignorar payloads malformados
      }
    };

    const scheduleReconnect = () => {
      if (cancelled || reconnectTimer !== null) return;
      reconnectTimer = window.setTimeout(() => {
        reconnectTimer = null;
        void connect();
      }, 5_000);
    };

    const connect = async () => {
      if (cancelled) return;
      try {
        const ticketRes = await apiClient.post<TrackingStreamTicket>(
          ticketPath,
          undefined,
          {
            schema: trackingStreamTicketSchema,
            signal: abortController.signal,
          }
        );
        if (cancelled) return;

        const streamUrl = `${getRealtimeApiBaseUrl()}${streamPath}?ticket=${encodeURIComponent(ticketRes.ticket)}`;
        const es = new EventSource(streamUrl);
        eventSource = es;

        es.addEventListener("connected", handleConnected);
        es.addEventListener(
          "tracking-update",
          handleTrackingUpdate as EventListener
        );
        es.addEventListener("error", () => {
          if (cancelled) return;
          setIsStreamConnected(false);
          es.close();
          if (eventSource === es) {
            eventSource = null;
          }
          scheduleReconnect();
        });
      } catch {
        if (!cancelled) {
          setIsStreamConnected(false);
          scheduleReconnect();
        }
      }
    };

    void connect();

    return () => {
      cancelled = true;
      setIsStreamConnected(false);
      abortController.abort();
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (eventSource) {
        eventSource.removeEventListener("connected", handleConnected);
        eventSource.removeEventListener(
          "tracking-update",
          handleTrackingUpdate as EventListener
        );
        eventSource.close();
        eventSource = null;
      }
    };
  }, [enabled, scope, tenantId, slug, orderId, queryClient]);

  return { isConnected: enabled && isStreamConnected };
}
