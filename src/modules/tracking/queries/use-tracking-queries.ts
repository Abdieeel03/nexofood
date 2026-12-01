"use client";

import { useQuery } from "@tanstack/react-query";
import { useTenantRealtime } from "@/modules/realtime";
import { fetchDriverOrderTracking } from "@/modules/orders/services/driver.service";
import type { DeliveryTrackingResponse } from "@/schemas/tracking.schema";
import { trackingKeys } from "./keys";
import {
  fetchActiveDeliveries,
  fetchOrderTracking,
} from "../services/tracking.service";

export function useActiveDeliveriesQuery(
  tenantId: string | undefined,
  enabled = true,
  isStreamConnected = false
) {
  const { isConnected: isWsConnected } = useTenantRealtime();
  const effectiveConnected = isStreamConnected || isWsConnected;
  return useQuery<DeliveryTrackingResponse[], Error>({
    queryKey: trackingKeys.active(tenantId ?? ""),
    queryFn: ({ signal }) => fetchActiveDeliveries(tenantId!, signal),
    enabled: Boolean(tenantId) && enabled,
    staleTime: effectiveConnected ? 30_000 : 10_000,
    refetchInterval: effectiveConnected ? false : 45_000,
  });
}

export function useOrderTrackingQuery(
  tenantId: string | undefined,
  orderId: string | null | undefined,
  includeHistory = true,
  enabled = true,
  isStreamConnected = false
) {
  const { isConnected: isWsConnected } = useTenantRealtime();
  const effectiveConnected = isStreamConnected || isWsConnected;
  return useQuery<DeliveryTrackingResponse, Error>({
    queryKey: trackingKeys.order(tenantId ?? "", orderId ?? "", includeHistory),
    queryFn: ({ signal }) =>
      fetchOrderTracking(tenantId!, orderId!, includeHistory, signal),
    enabled: Boolean(tenantId && orderId) && enabled,
    staleTime: effectiveConnected ? 30_000 : 5_000,
    refetchInterval: (query) => {
      if (effectiveConnected) return false;
      const data = query.state.data;
      if (data && !data.trackingActive) {
        return false;
      }
      const seconds = data?.pollIntervalSeconds ?? 15;
      return Math.max(30, seconds) * 1000;
    },
  });
}

export function useDriverOrderTrackingQuery(
  tenantId: string | undefined,
  orderId: string | null | undefined,
  includeHistory = false,
  enabled = true
) {
  const { isConnected: isWsConnected } = useTenantRealtime();
  return useQuery<DeliveryTrackingResponse, Error>({
    queryKey: trackingKeys.driverOrder(
      tenantId ?? "",
      orderId ?? "",
      includeHistory
    ),
    queryFn: ({ signal }) =>
      fetchDriverOrderTracking(tenantId!, orderId!, includeHistory, signal),
    enabled: Boolean(tenantId && orderId) && enabled,
    staleTime: isWsConnected ? 30_000 : 5_000,
    refetchInterval: (query) => {
      if (isWsConnected) return false;
      const data = query.state.data;
      if (data && !data.trackingActive) {
        return false;
      }
      const seconds = data?.pollIntervalSeconds ?? 15;
      return Math.max(5, seconds) * 1000;
    },
  });
}
