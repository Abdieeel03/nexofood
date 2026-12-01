"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { sendDriverOrderLocation } from "@/modules/orders/services/driver.service";
import type {
  DeliveryTrackingResponse,
  DriverLocationUpdateRequest,
} from "@/schemas/tracking.schema";
import { trackingKeys } from "../queries/keys";

export function useSendDriverOrderLocationMutation(
  tenantId: string | undefined
) {
  const queryClient = useQueryClient();

  return useMutation<
    DeliveryTrackingResponse,
    Error,
    { orderId: string; location: DriverLocationUpdateRequest }
  >({
    mutationFn: ({ orderId, location }) => {
      if (!tenantId) {
        return Promise.reject(new Error("No hay restaurante activo seleccionado."));
      }
      return sendDriverOrderLocation(tenantId, orderId, location);
    },
    onSuccess: (tracking) => {
      if (!tenantId) return;
      queryClient.setQueryData(
        trackingKeys.driverOrder(tenantId, tracking.orderId, false),
        tracking
      );
      queryClient.setQueryData(
        trackingKeys.order(tenantId, tracking.orderId, false),
        tracking
      );
      queryClient.setQueryData<DeliveryTrackingResponse[]>(
        trackingKeys.active(tenantId),
        (prev) => {
          if (!prev) return prev;
          const isTerminal =
            !tracking.trackingActive ||
            tracking.orderStatus === "ENTREGADO" ||
            tracking.orderStatus === "CANCELADO";

          if (isTerminal) {
            return prev.filter((item) => item.orderId !== tracking.orderId);
          }

          const exists = prev.some((item) => item.orderId === tracking.orderId);
          if (exists) {
            return prev.map((item) =>
              item.orderId === tracking.orderId ? tracking : item
            );
          }
          return [tracking, ...prev];
        }
      );
    },
  });
}
