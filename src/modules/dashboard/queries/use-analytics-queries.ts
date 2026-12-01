"use client";

import {
  keepPreviousData,
  useQueries,
  useQuery,
} from "@tanstack/react-query";
import {
  getExpenses,
  getFinancialSummary,
  getProductMargins,
  type ExpensesListParams,
  type FinancialSummaryParams,
} from "../services/analytics.service";
import type { DateRangeDescriptor } from "../utils/date-ranges";
import { analyticsKeys } from "./keys";

const ANALYTICS_STALE_TIME_MS = 60_000;

export function useFinancialSummaryQuery(
  tenantId: string | undefined,
  params?: FinancialSummaryParams,
  enabled = true
) {
  return useQuery({
    queryKey: analyticsKeys.financialSummary(tenantId ?? "", params),
    queryFn: ({ signal }) => getFinancialSummary(tenantId!, params, signal),
    enabled: Boolean(tenantId) && enabled,
    staleTime: ANALYTICS_STALE_TIME_MS,
  });
}

export function useProductMarginsQuery(
  tenantId: string | undefined,
  params?: FinancialSummaryParams,
  enabled = true
) {
  return useQuery({
    queryKey: analyticsKeys.productMargins(tenantId ?? "", params),
    queryFn: ({ signal }) => getProductMargins(tenantId!, params, signal),
    enabled: Boolean(tenantId) && enabled,
    staleTime: ANALYTICS_STALE_TIME_MS,
  });
}

/**
 * Ejecuta consultas paralelas de `financial-summary` para series temporales
 * (ej. últimos 6 meses, 12 meses de un año o comparativa multianual).
 */
export function useFinancialSummaryBatchQueries(
  tenantId: string | undefined,
  periods: DateRangeDescriptor[],
  paidOnly: boolean,
  enabled = true
) {
  return useQueries({
    queries: periods.map((period) => ({
      queryKey: analyticsKeys.financialSummary(tenantId ?? "", {
        fromDate: period.fromDate,
        toDate: period.toDate,
        paidOnly,
      }),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        getFinancialSummary(
          tenantId!,
          {
            fromDate: period.fromDate,
            toDate: period.toDate,
            paidOnly,
          },
          signal
        ),
      enabled: Boolean(tenantId) && enabled,
      staleTime: ANALYTICS_STALE_TIME_MS,
    })),
  });
}

export function useExpensesQuery(
  tenantId: string | undefined,
  params?: ExpensesListParams,
  enabled = true
) {
  return useQuery({
    queryKey: analyticsKeys.expensesList(tenantId ?? "", params),
    queryFn: ({ signal }) => getExpenses(tenantId!, params, signal),
    enabled: Boolean(tenantId) && enabled,
    placeholderData: keepPreviousData,
  });
}
