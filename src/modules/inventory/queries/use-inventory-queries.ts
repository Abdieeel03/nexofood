"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  getInventoryStatus,
  getStockEntries,
  getStockReservations,
  type InventoryListParams,
  type StockEntriesListParams,
} from "../services/inventory.service";
import { inventoryKeys } from "./keys";

export function useInventoryStatusQuery(
  tenantId: string | undefined,
  params?: InventoryListParams,
  enabled = true
) {
  return useQuery({
    queryKey: inventoryKeys.statusList(tenantId ?? "", params),
    queryFn: () => getInventoryStatus(tenantId!, params),
    enabled: Boolean(tenantId) && enabled,
    placeholderData: keepPreviousData,
  });
}

export function useStockEntriesQuery(
  tenantId: string | undefined,
  params?: StockEntriesListParams,
  enabled = true
) {
  return useQuery({
    queryKey: inventoryKeys.entriesList(tenantId ?? "", params),
    queryFn: () => getStockEntries(tenantId!, params),
    enabled: Boolean(tenantId) && enabled,
    placeholderData: keepPreviousData,
  });
}

export function useStockReservationsQuery(
  tenantId: string | undefined,
  enabled = true
) {
  return useQuery({
    queryKey: inventoryKeys.reservations(tenantId ?? ""),
    queryFn: () => getStockReservations(tenantId!),
    enabled: Boolean(tenantId) && enabled,
  });
}
