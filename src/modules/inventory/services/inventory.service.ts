import { z } from "zod";
import { apiClient } from "@/lib/api-client";
import {
  cleanPayload,
  pageResponseSchema,
  type PageResponse,
} from "@/schemas/common.schema";
import {
  bulkReleaseReservationsResponseSchema,
  inventoryItemResponseSchema,
  stockEntryResponseSchema,
  stockReservationResponseSchema,
  type BulkReleaseReservationsResponse,
  type InventoryItemResponse,
  type StockEntryRequest,
  type StockEntryResponse,
  type StockReservationResponse,
} from "@/schemas/inventory.schema";

export interface InventoryListParams {
  categoryId?: string;
  search?: string;
  availableOnly?: boolean;
  page?: number;
  size?: number;
  sort?: string;
}

export interface StockEntriesListParams {
  productId?: string;
  fromDate?: string;
  toDate?: string;
  page?: number;
  size?: number;
  sort?: string;
}

const inventoryPageSchema = pageResponseSchema(inventoryItemResponseSchema);
const stockEntryPageSchema = pageResponseSchema(stockEntryResponseSchema);
const stockReservationListSchema = z.array(stockReservationResponseSchema);

export async function getInventoryStatus(
  tenantId: string,
  params?: InventoryListParams
): Promise<PageResponse<InventoryItemResponse>> {
  return apiClient.get<PageResponse<InventoryItemResponse>>(
    `/tenants/${tenantId}/inventory`,
    {
      params: {
        categoryId: params?.categoryId || undefined,
        search: params?.search?.trim() || undefined,
        availableOnly: params?.availableOnly ? true : undefined,
        page: params?.page,
        size: params?.size,
        sort: params?.sort || undefined,
      },
      schema: inventoryPageSchema,
    }
  );
}

export async function registerStockEntry(
  tenantId: string,
  payload: StockEntryRequest
): Promise<StockEntryResponse> {
  const normalized: StockEntryRequest = {
    productId: payload.productId,
    quantity: payload.quantity,
    unitCost: payload.unitCost,
    notes:
      payload.notes && payload.notes.trim().length > 0
        ? payload.notes.trim()
        : undefined,
  };

  return apiClient.post<StockEntryResponse>(
    `/tenants/${tenantId}/inventory/entries`,
    cleanPayload(normalized),
    { schema: stockEntryResponseSchema }
  );
}

export async function getStockEntries(
  tenantId: string,
  params?: StockEntriesListParams
): Promise<PageResponse<StockEntryResponse>> {
  return apiClient.get<PageResponse<StockEntryResponse>>(
    `/tenants/${tenantId}/inventory/entries`,
    {
      params: {
        productId: params?.productId || undefined,
        fromDate: params?.fromDate?.trim() || undefined,
        toDate: params?.toDate?.trim() || undefined,
        page: params?.page,
        size: params?.size,
        sort: params?.sort || undefined,
      },
      schema: stockEntryPageSchema,
    }
  );
}

export async function getStockReservations(
  tenantId: string
): Promise<StockReservationResponse[]> {
  return apiClient.get<StockReservationResponse[]>(
    `/tenants/${tenantId}/inventory/reservations`,
    {
      schema: stockReservationListSchema,
    }
  );
}

export async function releaseStockReservation(
  tenantId: string,
  paymentId: string
): Promise<StockReservationResponse> {
  return apiClient.post<StockReservationResponse>(
    `/tenants/${tenantId}/inventory/reservations/${paymentId}/release`,
    undefined,
    {
      schema: stockReservationResponseSchema,
    }
  );
}

export async function bulkReleaseStockReservations(
  tenantId: string,
  onlyExpired = false
): Promise<BulkReleaseReservationsResponse> {
  return apiClient.post<BulkReleaseReservationsResponse>(
    `/tenants/${tenantId}/inventory/reservations/release`,
    undefined,
    {
      params: { onlyExpired },
      schema: bulkReleaseReservationsResponseSchema,
    }
  );
}
