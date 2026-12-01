import { apiClient } from "@/lib/api-client";
import {
  dispatchOverviewResponseSchema,
  dispatchReassignRequestSchema,
  type DispatchOverviewResponse,
  type DispatchReassignRequest,
} from "@/schemas/driver.schema";
import { orderResponseSchema, type OrderResponse } from "@/schemas/order.schema";

/**
 * Resumen operativo de reparto y disponibilidad para OWNER / ADMIN (`GET /tenants/{tenantId}/dispatch/overview`).
 */
export async function fetchDispatchOverview(
  tenantId: string,
  signal?: AbortSignal
): Promise<DispatchOverviewResponse> {
  return apiClient.get<DispatchOverviewResponse>(
    `/tenants/${encodeURIComponent(tenantId)}/dispatch/overview`,
    {
      schema: dispatchOverviewResponseSchema,
      signal,
    }
  );
}

/**
 * Asigna, reasigna o libera un repartidor en una orden DELIVERY (`POST /tenants/{tenantId}/dispatch/orders/{orderId}/reassign`).
 */
export async function reassignDispatchOrder(
  tenantId: string,
  orderId: string,
  payload: DispatchReassignRequest
): Promise<OrderResponse> {
  const parsed = dispatchReassignRequestSchema.parse(payload);
  return apiClient.post<OrderResponse>(
    `/tenants/${encodeURIComponent(tenantId)}/dispatch/orders/${encodeURIComponent(orderId)}/reassign`,
    parsed,
    {
      schema: orderResponseSchema,
    }
  );
}

/**
 * Ejecuta despacho automático o envía oferta en cola al repartidor más cercano (`POST /tenants/{tenantId}/dispatch/orders/{orderId}/auto-dispatch`).
 */
export async function triggerAutoDispatch(
  tenantId: string,
  orderId: string
): Promise<OrderResponse> {
  return apiClient.post<OrderResponse>(
    `/tenants/${encodeURIComponent(tenantId)}/dispatch/orders/${encodeURIComponent(orderId)}/auto-dispatch`,
    {},
    {
      schema: orderResponseSchema,
    }
  );
}
