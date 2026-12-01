"use client";

import { useQuery } from "@tanstack/react-query";
import { apiClient, ApiError, getApiErrorMessage } from "@/lib/api-client";
import { validatePeruRuc } from "@/lib/input-filters";
import {
  dniLookupResponseSchema,
  rucLookupResponseSchema,
  type DniLookupResponse,
  type RucLookupResponse,
} from "@/schemas/billing.schema";

export function useRucLookup(rawRuc: string) {
  const ruc = rawRuc.trim();
  const isReady = /^(10|20)\d{9}$/.test(ruc) && validatePeruRuc(ruc).isValid;

  const query = useQuery<RucLookupResponse, ApiError | Error>({
    queryKey: ["lookup", "ruc", ruc],
    enabled: isReady,
    staleTime: 1000 * 60 * 60 * 6,
    retry: false,
    queryFn: () =>
      apiClient.get<RucLookupResponse>(`/lookup/ruc/${encodeURIComponent(ruc)}`, {
        schema: rucLookupResponseSchema,
      }),
  });

  const isFallback = Boolean(query.data?.unavailable);
  const notFoundOrInvalidError =
    query.isError && query.error
      ? getApiErrorMessage(query.error, "No pudimos consultar el RUC.")
      : null;

  return {
    isReady,
    data: query.data ?? null,
    isLoading: isReady && query.isFetching,
    isFallback,
    errorMessage: notFoundOrInvalidError,
  };
}

export function useDniLookup(rawDni: string) {
  const dni = rawDni.trim();
  const isReady = /^\d{8}$/.test(dni);

  const query = useQuery<DniLookupResponse, ApiError | Error>({
    queryKey: ["lookup", "dni", dni],
    enabled: isReady,
    staleTime: 1000 * 60 * 60 * 24,
    retry: false,
    queryFn: () =>
      apiClient.get<DniLookupResponse>(`/lookup/dni/${encodeURIComponent(dni)}`, {
        schema: dniLookupResponseSchema,
      }),
  });

  const isFallback = Boolean(query.data?.unavailable);
  const notFoundOrInvalidError =
    query.isError && query.error
      ? getApiErrorMessage(query.error, "No pudimos consultar el DNI.")
      : null;

  return {
    isReady,
    data: query.data ?? null,
    isLoading: isReady && query.isFetching,
    isFallback,
    errorMessage: notFoundOrInvalidError,
  };
}
