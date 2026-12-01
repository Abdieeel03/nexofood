"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { getRealtimeWsBaseUrl } from "@/lib/realtime-url";
import { useSessionTenant } from "@/modules/app/components/SessionTenantProvider";
import { catalogKeys } from "@/modules/catalog/queries/keys";
import { customersKeys } from "@/modules/customers/queries/keys";
import { analyticsKeys } from "@/modules/dashboard/queries/keys";
import { membersKeys } from "@/modules/employees/queries/keys";
import { inventoryKeys } from "@/modules/inventory/queries/keys";
import { ordersKeys } from "@/modules/orders/queries/keys";
import { storeKeys } from "@/modules/store/queries/keys";
import { trackingKeys } from "@/modules/tracking/queries/keys";
import {
  realtimeTicketResponseSchema,
  type RealtimeConnectionStatus,
  type RealtimeTicketResponse,
  type RealtimeTopic,
  type TenantRealtimeContextValue,
  type TenantRealtimeMessage,
} from "../types";

const PING_INTERVAL_MS = 25_000;
const INVALIDATION_DEBOUNCE_MS = 150;
const MAX_RECONNECT_DELAY_MS = 30_000;

const FALLBACK_CONTEXT: TenantRealtimeContextValue = {
  status: "disconnected",
  isConnected: false,
  lastEventAt: null,
  reconnect: () => {},
};

const TenantRealtimeContext = createContext<TenantRealtimeContextValue | null>(
  null
);

export interface TenantRealtimeProviderProps {
  children: React.ReactNode;
}

export function TenantRealtimeProvider({
  children,
}: TenantRealtimeProviderProps) {
  const { activeTenant } = useSessionTenant();
  const tenantId = activeTenant?.id ?? null;
  const tenantSlug = activeTenant?.slug ?? null;

  const queryClient = useQueryClient();
  const [socketState, setSocketState] = useState<{
    tenantId: string | null;
    status: RealtimeConnectionStatus;
  }>({
    tenantId: null,
    status: "idle",
  });
  const [lastEventAt, setLastEventAt] = useState<number | null>(null);
  const [reconnectToken, setReconnectToken] = useState(0);

  const pendingTopicsRef = useRef<Set<RealtimeTopic>>(new Set());
  const flushTimerRef = useRef<number | null>(null);

  const status: RealtimeConnectionStatus = !tenantId
    ? "idle"
    : socketState.tenantId === tenantId
      ? socketState.status
      : "connecting";

  const invalidateTopic = useCallback(
    (topic: RealtimeTopic, currentTenantId: string, currentSlug: string | null) => {
      switch (topic) {
        case "ORDERS":
          void queryClient.invalidateQueries({
            queryKey: ordersKeys.tenant(currentTenantId),
          });
          void queryClient.invalidateQueries({
            queryKey: analyticsKeys.tenant(currentTenantId),
          });
          break;
        case "DISPATCH":
          void queryClient.invalidateQueries({
            queryKey: ordersKeys.dispatchOverview(currentTenantId),
          });
          void queryClient.invalidateQueries({
            queryKey: ordersKeys.driverRoot(currentTenantId),
          });
          void queryClient.invalidateQueries({
            queryKey: ordersKeys.lists(currentTenantId),
          });
          void queryClient.invalidateQueries({
            queryKey: ordersKeys.drivers(currentTenantId),
          });
          break;
        case "INVENTORY":
          void queryClient.invalidateQueries({
            queryKey: inventoryKeys.tenant(currentTenantId),
          });
          void queryClient.invalidateQueries({
            queryKey: catalogKeys.products(currentTenantId),
          });
          break;
        case "CATALOG":
          void queryClient.invalidateQueries({
            queryKey: catalogKeys.tenant(currentTenantId),
          });
          void queryClient.invalidateQueries({
            queryKey: inventoryKeys.tenant(currentTenantId),
          });
          if (currentSlug) {
            void queryClient.invalidateQueries({
              queryKey: storeKeys.allBySlug(currentSlug),
            });
          }
          break;
        case "MEMBERS":
          void queryClient.invalidateQueries({
            queryKey: membersKeys.tenant(currentTenantId),
          });
          void queryClient.invalidateQueries({
            queryKey: ordersKeys.drivers(currentTenantId),
          });
          break;
        case "CUSTOMERS":
          void queryClient.invalidateQueries({
            queryKey: customersKeys.tenant(currentTenantId),
          });
          break;
        case "PAYMENTS":
          void queryClient.invalidateQueries({
            queryKey: ordersKeys.tenant(currentTenantId),
          });
          void queryClient.invalidateQueries({
            queryKey: inventoryKeys.tenant(currentTenantId),
          });
          void queryClient.invalidateQueries({
            queryKey: analyticsKeys.tenant(currentTenantId),
          });
          break;
        case "TRACKING":
          void queryClient.invalidateQueries({
            queryKey: trackingKeys.tenant(currentTenantId),
          });
          void queryClient.invalidateQueries({
            queryKey: ordersKeys.tenant(currentTenantId),
          });
          break;
      }
    },
    [queryClient]
  );

  const scheduleTopicInvalidation = useCallback(
    (topic: RealtimeTopic, currentTenantId: string, currentSlug: string | null) => {
      pendingTopicsRef.current.add(topic);
      if (flushTimerRef.current !== null) {
        return;
      }
      flushTimerRef.current = window.setTimeout(() => {
        flushTimerRef.current = null;
        const topicsToFlush = Array.from(pendingTopicsRef.current);
        pendingTopicsRef.current.clear();
        for (const pendingTopic of topicsToFlush) {
          invalidateTopic(pendingTopic, currentTenantId, currentSlug);
        }
      }, INVALIDATION_DEBOUNCE_MS);
    },
    [invalidateTopic]
  );

  const reconnect = useCallback(() => {
    setReconnectToken((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!tenantId || typeof WebSocket === "undefined") {
      return;
    }

    let cancelled = false;
    let socket: WebSocket | null = null;
    let pingTimer: number | null = null;
    let reconnectTimer: number | null = null;
    let attempt = 0;
    const abortController = new AbortController();
    const pendingTopics = pendingTopicsRef.current;

    const updateStatus = (next: RealtimeConnectionStatus) => {
      if (!cancelled) {
        setSocketState({ tenantId, status: next });
      }
    };

    const clearTimers = () => {
      if (pingTimer !== null) {
        window.clearInterval(pingTimer);
        pingTimer = null;
      }
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    };

    const scheduleReconnect = () => {
      if (cancelled || reconnectTimer !== null) {
        return;
      }
      const delay = Math.min(
        MAX_RECONNECT_DELAY_MS,
        1000 * Math.pow(2, Math.min(attempt, 5))
      );
      attempt += 1;
      updateStatus("reconnecting");
      reconnectTimer = window.setTimeout(() => {
        reconnectTimer = null;
        void connect();
      }, delay);
    };

    const connect = async () => {
      if (cancelled) return;

      try {
        const ticketRes = await apiClient.post<RealtimeTicketResponse>(
          `/tenants/${encodeURIComponent(tenantId)}/realtime/ticket`,
          undefined,
          {
            schema: realtimeTicketResponseSchema,
            signal: abortController.signal,
          }
        );

        if (cancelled) return;
        updateStatus(attempt === 0 ? "connecting" : "reconnecting");

        const wsUrl = `${getRealtimeWsBaseUrl()}/ws/tenants/${encodeURIComponent(
          tenantId
        )}?ticket=${encodeURIComponent(ticketRes.ticket)}`;

        const ws = new WebSocket(wsUrl);
        socket = ws;

        ws.onopen = () => {
          if (cancelled || socket !== ws) return;
          attempt = 0;
          updateStatus("connected");
          pingTimer = window.setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: "PING" }));
            }
          }, PING_INTERVAL_MS);
        };

        ws.onmessage = (event: MessageEvent<string>) => {
          if (cancelled) return;
          try {
            const parsed = JSON.parse(event.data) as TenantRealtimeMessage;
            if (parsed.type === "CONNECTED") {
              updateStatus("connected");
              return;
            }
            if (parsed.type === "EVENT" && parsed.topic) {
              setLastEventAt(Date.now());
              scheduleTopicInvalidation(parsed.topic, tenantId, tenantSlug);
            }
          } catch {
            // Ignorar frames malformados
          }
        };

        ws.onerror = () => {
          if (cancelled) return;
          if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
            ws.close();
          }
        };

        ws.onclose = () => {
          clearTimers();
          if (socket === ws) {
            socket = null;
          }
          if (cancelled) {
            setSocketState({ tenantId: null, status: "disconnected" });
            return;
          }
          scheduleReconnect();
        };
      } catch {
        if (!cancelled) {
          scheduleReconnect();
        }
      }
    };

    void connect();

    return () => {
      cancelled = true;
      abortController.abort();
      clearTimers();
      pendingTopics.clear();
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
      if (socket) {
        socket.close(1000, "Tenant or view cleanup");
        socket = null;
      }
    };
  }, [tenantId, tenantSlug, reconnectToken, scheduleTopicInvalidation]);

  const value = useMemo<TenantRealtimeContextValue>(
    () => ({
      status,
      isConnected: status === "connected",
      lastEventAt,
      reconnect,
    }),
    [status, lastEventAt, reconnect]
  );

  return (
    <TenantRealtimeContext.Provider value={value}>
      {children}
    </TenantRealtimeContext.Provider>
  );
}

export function useTenantRealtime(): TenantRealtimeContextValue {
  const ctx = useContext(TenantRealtimeContext);
  return ctx ?? FALLBACK_CONTEXT;
}
