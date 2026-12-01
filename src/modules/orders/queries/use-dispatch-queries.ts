"use client";

import { useQuery } from "@tanstack/react-query";
import { useTenantRealtime } from "@/modules/realtime";
import type {
  DeliveryOfferResponse,
  DispatchOverviewResponse,
  DriverAvailabilityResponse,
} from "@/schemas/driver.schema";
import { fetchDispatchOverview } from "../services/dispatch.service";
import {
  fetchDriverAvailability,
  fetchDriverOffers,
} from "../services/driver.service";
import { ordersKeys } from "./keys";

export function useDriverAvailabilityQuery(
  tenantId: string | undefined,
  enabled = true
) {
  const { isConnected } = useTenantRealtime();
  return useQuery<DriverAvailabilityResponse, Error>({
    queryKey: ordersKeys.driverAvailability(tenantId ?? ""),
    queryFn: ({ signal }) => fetchDriverAvailability(tenantId!, signal),
    enabled: Boolean(tenantId) && enabled,
    staleTime: isConnected ? 30_000 : 10_000,
    refetchInterval: isConnected ? false : 15_000,
  });
}

export function useDriverOffersQuery(
  tenantId: string | undefined,
  enabled = true
) {
  const { isConnected } = useTenantRealtime();
  return useQuery<DeliveryOfferResponse[], Error>({
    queryKey: ordersKeys.driverOffers(tenantId ?? ""),
    queryFn: ({ signal }) => fetchDriverOffers(tenantId!, signal),
    enabled: Boolean(tenantId) && enabled,
    staleTime: isConnected ? 20_000 : 5_000,
    refetchInterval: isConnected ? false : 10_000,
  });
}

export function useDispatchOverviewQuery(
  tenantId: string | undefined,
  enabled = true
) {
  const { isConnected } = useTenantRealtime();
  return useQuery<DispatchOverviewResponse, Error>({
    queryKey: ordersKeys.dispatchOverview(tenantId ?? ""),
    queryFn: ({ signal }) => fetchDispatchOverview(tenantId!, signal),
    enabled: Boolean(tenantId) && enabled,
    staleTime: isConnected ? 20_000 : 8_000,
    refetchInterval: isConnected ? false : 10_000,
  });
}
