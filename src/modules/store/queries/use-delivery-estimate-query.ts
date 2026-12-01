"use client";

import { useQuery } from "@tanstack/react-query";
import {
  deliveryEstimateResponseSchema,
  type DeliveryEstimateResponse,
} from "@/schemas/tracking.schema";
import { apiClient } from "@/lib/api-client";
import { storeKeys } from "./keys";

export function useDeliveryEstimateQuery(
  slug: string | null,
  lat: number | null,
  lng: number | null,
  enabled = true,
  subtotal?: number | null
) {
  const hasValidCoords =
    lat !== null &&
    lng !== null &&
    Number.isFinite(lat) &&
    Number.isFinite(lng);
  const normalizedSubtotal =
    typeof subtotal === "number" && Number.isFinite(subtotal) && subtotal >= 0
      ? Math.round(subtotal * 100) / 100
      : null;

  return useQuery<DeliveryEstimateResponse>({
    queryKey: storeKeys.deliveryEstimate(slug ?? "", lat, lng, normalizedSubtotal),
    enabled: Boolean(slug && hasValidCoords && enabled),
    queryFn: () =>
      apiClient.get<DeliveryEstimateResponse>(
        `/store/${encodeURIComponent(slug!)}/delivery-estimate`,
        {
          params: {
            lat: lat!,
            lng: lng!,
            subtotal: normalizedSubtotal ?? undefined,
          },
          schema: deliveryEstimateResponseSchema,
        }
      ),
    staleTime: 30 * 1000,
  });
}
