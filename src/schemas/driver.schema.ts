import { z } from "zod";
import {
  deliveryStatusEnum,
  invitationActionTypeEnum,
  orderStatusEnum,
  uuidSchema,
} from "./common.schema";

// ─── Enums & Request DTOs (Driver & Dispatch) ────────────────────────────────

export const driverOrderStatusEnum = z.enum([
  "EN_PREPARACION",
  "LISTO_PARA_ENTREGA",
  "EN_CAMINO",
  "ENTREGADO",
]);
export type DriverOrderStatus = z.infer<typeof driverOrderStatusEnum>;

export const driverTargetStatusEnum = z.enum(["EN_CAMINO", "ENTREGADO"]);
export type DriverTargetStatus = z.infer<typeof driverTargetStatusEnum>;

export const driverOrderStatusRequestSchema = z.object({
  status: driverTargetStatusEnum,
});
export type DriverOrderStatusRequest = z.infer<
  typeof driverOrderStatusRequestSchema
>;

export const driverTargetDeliveryStatusEnum = z.enum([
  "REPARTIDOR_LLEGO",
  "EN_CAMINO",
  "ENTREGADO",
]);
export type DriverTargetDeliveryStatus = z.infer<
  typeof driverTargetDeliveryStatusEnum
>;

export const driverDeliveryStatusRequestSchema = z.object({
  deliveryStatus: driverTargetDeliveryStatusEnum,
});
export type DriverDeliveryStatusRequest = z.infer<
  typeof driverDeliveryStatusRequestSchema
>;

export const driverAvailabilityUpdateRequestSchema = z.object({
  isAvailable: z.boolean(),
});
export type DriverAvailabilityUpdateRequest = z.infer<
  typeof driverAvailabilityUpdateRequestSchema
>;

export const deliveryOfferDecisionRequestSchema = z.object({
  decision: invitationActionTypeEnum,
});
export type DeliveryOfferDecisionRequest = z.infer<
  typeof deliveryOfferDecisionRequestSchema
>;

export const dispatchReassignRequestSchema = z.object({
  driverUserId: uuidSchema().nullable(),
});
export type DispatchReassignRequest = z.infer<
  typeof dispatchReassignRequestSchema
>;

// ─── Response DTOs (Driver, sin importes ni datos fiscales) ──────────────────

export const driverOrderItemResponseSchema = z.object({
  id: uuidSchema(),
  productName: z.string(),
  quantity: z.number().int(),
  notes: z.string().nullable().optional(),
});
export type DriverOrderItemResponse = z.infer<
  typeof driverOrderItemResponseSchema
>;

export const driverOrderResponseSchema = z.object({
  id: uuidSchema(),
  orderNumber: z.string(),
  status: driverOrderStatusEnum,
  deliveryStatus: deliveryStatusEnum.nullable().optional(),
  customerFullName: z.string().nullable().optional(),
  customerPhone: z.string().nullable().optional(),
  deliveryAddress: z.string().nullable().optional(),
  deliveryLatitude: z.number().nullable().optional(),
  deliveryLongitude: z.number().nullable().optional(),
  pickupStoreName: z.string().nullable().optional(),
  pickupAddress: z.string().nullable().optional(),
  pickupPhone: z.string().nullable().optional(),
  pickupLatitude: z.number().nullable().optional(),
  pickupLongitude: z.number().nullable().optional(),
  estimatedDistanceKm: z.number().nullable().optional(),
  estimatedDeliveryMinutes: z.number().int().nullable().optional(),
  estimatedArrivalAt: z.string().nullable().optional(),
  etaMessage: z.string().nullable().optional(),
  arrivedAtStoreAt: z.string().nullable().optional(),
  dispatchedAt: z.string().nullable().optional(),
  deliveredAt: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  items: z.array(driverOrderItemResponseSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type DriverOrderResponse = z.infer<typeof driverOrderResponseSchema>;

export const driverAvailabilityResponseSchema = z.object({
  isAvailable: z.boolean(),
  activeAssignedCount: z.number().int().nonnegative(),
  canSetUnavailable: z.boolean(),
});
export type DriverAvailabilityResponse = z.infer<
  typeof driverAvailabilityResponseSchema
>;

export const deliveryOfferStatusEnum = z.enum([
  "PENDING",
  "ACCEPTED",
  "REJECTED",
  "EXPIRED",
  "CANCELLED",
]);
export type DeliveryOfferStatus = z.infer<typeof deliveryOfferStatusEnum>;

export const deliveryOfferResponseSchema = z.object({
  id: uuidSchema(),
  orderId: uuidSchema(),
  orderNumber: z.string(),
  driverId: uuidSchema(),
  driverName: z.string().nullable().optional(),
  status: deliveryOfferStatusEnum,
  distanceToStoreKm: z.number().nullable().optional(),
  pickupStoreName: z.string().nullable().optional(),
  pickupAddress: z.string().nullable().optional(),
  deliveryAddress: z.string().nullable().optional(),
  estimatedDistanceKm: z.number().nullable().optional(),
  estimatedDeliveryMinutes: z.number().int().nullable().optional(),
  createdAt: z.string(),
  respondedAt: z.string().nullable().optional(),
});
export type DeliveryOfferResponse = z.infer<typeof deliveryOfferResponseSchema>;

export const dispatchOrderSummarySchema = z.object({
  id: uuidSchema(),
  orderNumber: z.string(),
  status: orderStatusEnum,
  deliveryStatus: deliveryStatusEnum,
  customerFullName: z.string().nullable().optional(),
  customerPhone: z.string().nullable().optional(),
  deliveryAddress: z.string().nullable().optional(),
  deliveryStaffId: uuidSchema().nullable().optional(),
  deliveryStaffName: z.string().nullable().optional(),
  pendingOfferDriverId: uuidSchema().nullable().optional(),
  pendingOfferDriverName: z.string().nullable().optional(),
  rejectedOfferCount: z.number().int().nonnegative(),
  estimatedDistanceKm: z.number().nullable().optional(),
  estimatedDeliveryMinutes: z.number().int().nullable().optional(),
  createdAt: z.string(),
  arrivedAtStoreAt: z.string().nullable().optional(),
  dispatchedAt: z.string().nullable().optional(),
});
export type DispatchOrderSummary = z.infer<typeof dispatchOrderSummarySchema>;

export const dispatchDriverSummarySchema = z.object({
  userId: uuidSchema(),
  fullName: z.string(),
  email: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  isAvailable: z.boolean(),
  hasLocation: z.boolean(),
  distanceToStoreKm: z.number().nullable().optional(),
  lastLocationAt: z.string().nullable().optional(),
  activeOrderCount: z.number().int().nonnegative(),
  pendingOfferCount: z.number().int().nonnegative(),
  assignedOrders: z.array(dispatchOrderSummarySchema),
});
export type DispatchDriverSummary = z.infer<typeof dispatchDriverSummarySchema>;

export const dispatchOverviewResponseSchema = z.object({
  drivers: z.array(dispatchDriverSummarySchema),
  unassignedOrders: z.array(dispatchOrderSummarySchema),
  activeDeliveries: z.array(dispatchOrderSummarySchema),
});
export type DispatchOverviewResponse = z.infer<
  typeof dispatchOverviewResponseSchema
>;
