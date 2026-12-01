import { z } from "zod";
import { apiClient } from "@/lib/api-client";
import { cleanPayload } from "@/schemas/common.schema";
import {
  deliveryOfferDecisionRequestSchema,
  deliveryOfferResponseSchema,
  driverAvailabilityResponseSchema,
  driverAvailabilityUpdateRequestSchema,
  driverDeliveryStatusRequestSchema,
  driverOrderResponseSchema,
  driverOrderStatusRequestSchema,
  type DeliveryOfferDecisionRequest,
  type DeliveryOfferResponse,
  type DriverAvailabilityResponse,
  type DriverAvailabilityUpdateRequest,
  type DriverDeliveryStatusRequest,
  type DriverOrderResponse,
  type DriverOrderStatus,
  type DriverOrderStatusRequest,
} from "@/schemas/driver.schema";
import {
  deliveryTrackingResponseSchema,
  driverLocationUpdateRequestSchema,
  type DeliveryTrackingResponse,
  type DriverLocationUpdateRequest,
} from "@/schemas/tracking.schema";

/**
 * Entregas asignadas al repartidor autenticado (`GET /tenants/{tenantId}/driver/orders`).
 */
export async function fetchDriverOrders(
  tenantId: string,
  status?: DriverOrderStatus,
  signal?: AbortSignal
): Promise<DriverOrderResponse[]> {
  return apiClient.get<DriverOrderResponse[]>(
    `/tenants/${encodeURIComponent(tenantId)}/driver/orders`,
    {
      params: status ? { status } : undefined,
      schema: z.array(driverOrderResponseSchema),
      signal,
    }
  );
}

/**
 * Actualiza el estado de una entrega asignada (`PATCH /tenants/{tenantId}/driver/orders/{orderId}/status`).
 */
export async function updateDriverOrderStatus(
  tenantId: string,
  orderId: string,
  payload: DriverOrderStatusRequest
): Promise<DriverOrderResponse> {
  const parsed = driverOrderStatusRequestSchema.parse(payload);
  return apiClient.patch<DriverOrderResponse>(
    `/tenants/${encodeURIComponent(tenantId)}/driver/orders/${encodeURIComponent(orderId)}/status`,
    cleanPayload(parsed),
    {
      schema: driverOrderResponseSchema,
    }
  );
}

/**
 * Actualiza el estado de delivery paso a paso (`PATCH /tenants/{tenantId}/driver/orders/{orderId}/delivery-status`).
 */
export async function updateDriverDeliveryStatus(
  tenantId: string,
  orderId: string,
  payload: DriverDeliveryStatusRequest
): Promise<DriverOrderResponse> {
  const parsed = driverDeliveryStatusRequestSchema.parse(payload);
  return apiClient.patch<DriverOrderResponse>(
    `/tenants/${encodeURIComponent(tenantId)}/driver/orders/${encodeURIComponent(orderId)}/delivery-status`,
    cleanPayload(parsed),
    {
      schema: driverOrderResponseSchema,
    }
  );
}

/**
 * Consulta la disponibilidad del repartidor autenticado (`GET /tenants/{tenantId}/driver/availability`).
 */
export async function fetchDriverAvailability(
  tenantId: string,
  signal?: AbortSignal
): Promise<DriverAvailabilityResponse> {
  return apiClient.get<DriverAvailabilityResponse>(
    `/tenants/${encodeURIComponent(tenantId)}/driver/availability`,
    {
      schema: driverAvailabilityResponseSchema,
      signal,
    }
  );
}

/**
 * Cambia la disponibilidad del repartidor autenticado (`PATCH /tenants/{tenantId}/driver/availability`).
 */
export async function updateDriverAvailability(
  tenantId: string,
  payload: DriverAvailabilityUpdateRequest
): Promise<DriverAvailabilityResponse> {
  const parsed = driverAvailabilityUpdateRequestSchema.parse(payload);
  return apiClient.patch<DriverAvailabilityResponse>(
    `/tenants/${encodeURIComponent(tenantId)}/driver/availability`,
    cleanPayload(parsed),
    {
      schema: driverAvailabilityResponseSchema,
    }
  );
}

/**
 * Solicitudes en cola pendientes para el repartidor (`GET /tenants/{tenantId}/driver/offers`).
 */
export async function fetchDriverOffers(
  tenantId: string,
  signal?: AbortSignal
): Promise<DeliveryOfferResponse[]> {
  return apiClient.get<DeliveryOfferResponse[]>(
    `/tenants/${encodeURIComponent(tenantId)}/driver/offers`,
    {
      schema: z.array(deliveryOfferResponseSchema),
      signal,
    }
  );
}

/**
 * Acepta o rechaza una solicitud de pedido en cola (`POST /tenants/{tenantId}/driver/offers/{offerId}/respond`).
 */
export async function respondToDriverOffer(
  tenantId: string,
  offerId: string,
  payload: DeliveryOfferDecisionRequest
): Promise<DeliveryOfferResponse> {
  const parsed = deliveryOfferDecisionRequestSchema.parse(payload);
  return apiClient.post<DeliveryOfferResponse>(
    `/tenants/${encodeURIComponent(tenantId)}/driver/offers/${encodeURIComponent(offerId)}/respond`,
    cleanPayload(parsed),
    {
      schema: deliveryOfferResponseSchema,
    }
  );
}

/**
 * Seguimiento en vivo de una entrega asignada (`GET /tenants/{tenantId}/driver/orders/{orderId}/tracking`).
 */
export async function fetchDriverOrderTracking(
  tenantId: string,
  orderId: string,
  includeHistory = false,
  signal?: AbortSignal
): Promise<DeliveryTrackingResponse> {
  return apiClient.get<DeliveryTrackingResponse>(
    `/tenants/${encodeURIComponent(tenantId)}/driver/orders/${encodeURIComponent(orderId)}/tracking`,
    {
      params: { includeHistory },
      schema: deliveryTrackingResponseSchema,
      signal,
    }
  );
}

/**
 * Envía un ping de geolocalización del repartidor (`PUT /tenants/{tenantId}/driver/orders/{orderId}/location`).
 */
export async function sendDriverOrderLocation(
  tenantId: string,
  orderId: string,
  payload: DriverLocationUpdateRequest
): Promise<DeliveryTrackingResponse> {
  const parsed = driverLocationUpdateRequestSchema.parse(payload);
  return apiClient.put<DeliveryTrackingResponse>(
    `/tenants/${encodeURIComponent(tenantId)}/driver/orders/${encodeURIComponent(orderId)}/location`,
    cleanPayload(parsed),
    {
      schema: deliveryTrackingResponseSchema,
    }
  );
}
