"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { TenantExpenseRequest } from "@/schemas/analytics.schema";
import { analyticsKeys } from "../queries/keys";
import {
  createExpense,
  deleteExpense,
  updateExpense,
} from "../services/analytics.service";

export function useCreateExpenseMutation(tenantId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: TenantExpenseRequest) =>
      createExpense(tenantId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: analyticsKeys.expenses(tenantId),
      });
      queryClient.invalidateQueries({
        queryKey: analyticsKeys.financialSummaries(tenantId),
      });
    },
  });
}

export function useUpdateExpenseMutation(tenantId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      expenseId,
      payload,
    }: {
      expenseId: string;
      payload: TenantExpenseRequest;
    }) => updateExpense(tenantId, expenseId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: analyticsKeys.expenses(tenantId),
      });
      queryClient.invalidateQueries({
        queryKey: analyticsKeys.financialSummaries(tenantId),
      });
    },
  });
}

export function useDeleteExpenseMutation(tenantId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (expenseId: string) => deleteExpense(tenantId, expenseId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: analyticsKeys.expenses(tenantId),
      });
      queryClient.invalidateQueries({
        queryKey: analyticsKeys.financialSummaries(tenantId),
      });
    },
  });
}
