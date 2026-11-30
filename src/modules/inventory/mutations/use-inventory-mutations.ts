"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { catalogKeys } from "@/modules/catalog/queries/keys";
import { analyticsKeys } from "@/modules/dashboard/queries/keys";
import type { StockEntryRequest } from "@/schemas/inventory.schema";
import {
  bulkReleaseStockReservations,
  registerStockEntry,
  releaseStockReservation,
} from "../services/inventory.service";
import { inventoryKeys } from "../queries/keys";

function invalidateInventoryQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  tenantId: string
) {
  queryClient.invalidateQueries({
    queryKey: inventoryKeys.status(tenantId),
  });
  queryClient.invalidateQueries({
    queryKey: inventoryKeys.entries(tenantId),
  });
  queryClient.invalidateQueries({
    queryKey: inventoryKeys.reservations(tenantId),
  });
  queryClient.invalidateQueries({
    queryKey: catalogKeys.products(tenantId),
  });
  queryClient.invalidateQueries({
    queryKey: analyticsKeys.tenant(tenantId),
  });
}

export function useRegisterStockEntryMutation(tenantId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: StockEntryRequest) =>
      registerStockEntry(tenantId, payload),
    onSuccess: (_data, variables) => {
      invalidateInventoryQueries(queryClient, tenantId);
      queryClient.invalidateQueries({
        queryKey: catalogKeys.productDetail(tenantId, variables.productId),
      });
    },
  });
}

export function useReleaseStockReservationMutation(tenantId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (paymentId: string) =>
      releaseStockReservation(tenantId, paymentId),
    onSuccess: (data) => {
      invalidateInventoryQueries(queryClient, tenantId);
      for (const item of data.items) {
        queryClient.invalidateQueries({
          queryKey: catalogKeys.productDetail(tenantId, item.productId),
        });
      }
    },
  });
}

export function useBulkReleaseStockReservationsMutation(tenantId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (onlyExpired: boolean) =>
      bulkReleaseStockReservations(tenantId, onlyExpired),
    onSuccess: () => {
      invalidateInventoryQueries(queryClient, tenantId);
    },
  });
}
