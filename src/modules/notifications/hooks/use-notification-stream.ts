"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import {
  playNotificationSound,
  playOrderSound,
} from "@/lib/notification-sound";
import { getRealtimeApiBaseUrl } from "@/lib/realtime-url";
import {
  notificationResponseSchema,
  notificationSseConnectedEventSchema,
  notificationStreamTicketResponseSchema,
  unreadNotificationCountResponseSchema,
  type NotificationResponse,
  type NotificationStreamTicketResponse,
} from "@/schemas/notification.schema";
import { notificationsKeys } from "../queries/keys";

export interface UseNotificationStreamOptions {
  enabled?: boolean;
  onNotification?: (notification: NotificationResponse) => void;
}

export interface UseNotificationStreamResult {
  isConnected: boolean;
}

/**
 * Suscribe al stream en tiempo real de notificaciones usando ticket temporal
 * (`/notifications/stream-ticket`) + `EventSource` contra `getRealtimeApiBaseUrl()`,
 * sincronizando el caché de TanStack Query ante eventos `connected`, `notification`
 * y `unread-count`.
 */
export function useNotificationStream({
  enabled = true,
  onNotification,
}: UseNotificationStreamOptions = {}): UseNotificationStreamResult {
  const queryClient = useQueryClient();
  const [isStreamConnected, setIsStreamConnected] = useState(false);
  const onNotificationRef = useRef(onNotification);

  useEffect(() => {
    onNotificationRef.current = onNotification;
  }, [onNotification]);

  useEffect(() => {
    if (!enabled || typeof EventSource === "undefined") {
      return;
    }

    let cancelled = false;
    let eventSource: EventSource | null = null;
    let reconnectTimer: number | null = null;
    const abortController = new AbortController();

    const handleConnected = (event: MessageEvent<string>) => {
      if (cancelled) return;
      setIsStreamConnected(true);
      try {
        const parsed = notificationSseConnectedEventSchema.safeParse(
          JSON.parse(event.data)
        );
        if (parsed.success) {
          queryClient.setQueryData(notificationsKeys.unreadCount(), {
            unreadCount: parsed.data.unreadCount,
          });
        }
      } catch {
        // Ignorar payloads malformados
      }
    };

    const handleUnreadCount = (event: MessageEvent<string>) => {
      try {
        const parsed = unreadNotificationCountResponseSchema.safeParse(
          JSON.parse(event.data)
        );
        if (parsed.success) {
          queryClient.setQueryData(notificationsKeys.unreadCount(), parsed.data);
        }
      } catch {
        // Ignorar payloads malformados
      }
    };

    const handleNotification = (event: MessageEvent<string>) => {
      try {
        const parsed = notificationResponseSchema.safeParse(
          JSON.parse(event.data)
        );
        if (!parsed.success) return;

        const notification = parsed.data;
        void queryClient.invalidateQueries({
          queryKey: ["notifications", "list"],
        });

        if (notification.type === "NEW_ORDER_RECEIVED") {
          playOrderSound();
        } else {
          playNotificationSound();
        }

        if (notification.type === "STAFF_INVITATION") {
          void queryClient.invalidateQueries({
            queryKey: notificationsKeys.myInvitations,
          });
        }

        if (
          notification.type === "DELIVERY_QUEUE_OFFER" ||
          notification.type === "DELIVERY_ASSIGNED"
        ) {
          void queryClient.invalidateQueries({ queryKey: ["orders"] });
        }

        onNotificationRef.current?.(notification);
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
        const ticketRes = await apiClient.post<NotificationStreamTicketResponse>(
          "/notifications/stream-ticket",
          undefined,
          {
            schema: notificationStreamTicketResponseSchema,
            signal: abortController.signal,
          }
        );
        if (cancelled) return;

        const streamUrl = `${getRealtimeApiBaseUrl()}/notifications/stream?ticket=${encodeURIComponent(ticketRes.ticket)}`;
        const es = new EventSource(streamUrl);
        eventSource = es;

        es.addEventListener("connected", handleConnected as EventListener);
        es.addEventListener(
          "unread-count",
          handleUnreadCount as EventListener
        );
        es.addEventListener(
          "notification",
          handleNotification as EventListener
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
        eventSource.removeEventListener(
          "connected",
          handleConnected as EventListener
        );
        eventSource.removeEventListener(
          "unread-count",
          handleUnreadCount as EventListener
        );
        eventSource.removeEventListener(
          "notification",
          handleNotification as EventListener
        );
        eventSource.close();
        eventSource = null;
      }
    };
  }, [enabled, queryClient]);

  return { isConnected: enabled && isStreamConnected };
}
