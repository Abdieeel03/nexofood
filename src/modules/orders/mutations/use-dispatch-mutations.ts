"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { InvitationActionType } from "@/schemas/common.schema";
import type {
  DeliveryOfferResponse,
  DriverAvailabilityResponse,
  DriverOrderResponse,
  DriverTargetDeliveryStatus,
} from "@/schemas/driver.schema";
import type { OrderResponse } from "@/schemas/order.schema";
import { ordersKeys } from "../queries/keys";
import {
  reassignDispatchOrder,
  triggerAutoDispatch,
} from "../services/dispatch.service";
import {
  respondToDriverOffer,
  updateDriverAvailability,
  updateDriverDeliveryStatus,
} from "../services/driver.service";

export function useUpdateDriverDeliveryStatusMutation(
  tenantId: string | undefined
) {
  const queryClient = useQueryClient();

  return useMutation<
    DriverOrderResponse,
    Error,
    { orderId: string; deliveryStatus: DriverTargetDeliveryStatus }
  >({
    mutationFn: ({ orderId, deliveryStatus }) => {
      if (!tenantId) {
        return Promise.reject(
          new Error("No hay restaurante activo seleccionado.")
        );
      }
      return updateDriverDeliveryStatus(tenantId, orderId, { deliveryStatus });
    },
    onSettled: (_data, _err, { orderId }) => {
      if (!tenantId) return;
      void queryClient.invalidateQueries({ queryKey: ordersKeys.tenant(tenantId) });
      void queryClient.invalidateQueries({
        queryKey: ["tracking", tenantId, orderId],
      });
    },
  });
}

export function useUpdateDriverAvailabilityMutation(
  tenantId: string | undefined
) {
  const queryClient = useQueryClient();

  return useMutation<DriverAvailabilityResponse, Error, { isAvailable: boolean }>({
    mutationFn: ({ isAvailable }) => {
      if (!tenantId) {
        return Promise.reject(
          new Error("No hay restaurante activo seleccionado.")
        );
      }
      return updateDriverAvailability(tenantId, { isAvailable });
    },
    onSuccess: (data) => {
      if (!tenantId) return;
      queryClient.setQueryData(ordersKeys.driverAvailability(tenantId), data);
    },
    onSettled: () => {
      if (!tenantId) return;
      void queryClient.invalidateQueries({
        queryKey: ordersKeys.driverRoot(tenantId),
      });
      void queryClient.invalidateQueries({
        queryKey: ordersKeys.dispatchOverview(tenantId),
      });
    },
  });
}

export function useRespondDeliveryOfferMutation(
  tenantId: string | undefined
) {
  const queryClient = useQueryClient();

  return useMutation<
    DeliveryOfferResponse,
    Error,
    { offerId: string; decision: InvitationActionType }
  >({
    mutationFn: ({ offerId, decision }) => {
      if (!tenantId) {
        return Promise.reject(
          new Error("No hay restaurante activo seleccionado.")
        );
      }
      return respondToDriverOffer(tenantId, offerId, { decision });
    },
    onSettled: () => {
      if (!tenantId) return;
      void queryClient.invalidateQueries({ queryKey: ordersKeys.tenant(tenantId) });
    },
  });
}

export function useReassignDispatchOrderMutation(
  tenantId: string | undefined
) {
  const queryClient = useQueryClient();

  return useMutation<
    OrderResponse,
    Error,
    { orderId: string; driverUserId: string | null }
  >({
    mutationFn: ({ orderId, driverUserId }) => {
      if (!tenantId) {
        return Promise.reject(
          new Error("No hay restaurante activo seleccionado.")
        );
      }
      return reassignDispatchOrder(tenantId, orderId, { driverUserId });
    },
    onSettled: () => {
      if (!tenantId) return;
      void queryClient.invalidateQueries({ queryKey: ordersKeys.tenant(tenantId) });
      void queryClient.invalidateQueries({ queryKey: ["tracking", tenantId] });
    },
  });
}

export function useAutoDispatchOrderMutation(tenantId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation<OrderResponse, Error, { orderId: string }>({
    mutationFn: ({ orderId }) => {
      if (!tenantId) {
        return Promise.reject(
          new Error("No hay restaurante activo seleccionado.")
        );
      }
      return triggerAutoDispatch(tenantId, orderId);
    },
    onSettled: () => {
      if (!tenantId) return;
      void queryClient.invalidateQueries({ queryKey: ordersKeys.tenant(tenantId) });
    },
  });
}
