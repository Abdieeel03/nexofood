import { z } from "zod";
import { apiClient } from "@/lib/api-client";
import {
  financialSummaryResponseSchema,
  productMarginResponseSchema,
  tenantExpenseResponseSchema,
  type FinancialSummaryResponse,
  type ProductMarginResponse,
  type TenantExpenseRequest,
  type TenantExpenseResponse,
} from "@/schemas/analytics.schema";
import {
  cleanPayload,
  pageResponseSchema,
  type ApiResponse,
  type ExpenseCategory,
  type ExpenseType,
  type PageResponse,
} from "@/schemas/common.schema";

export interface FinancialSummaryParams {
  fromDate?: string;
  toDate?: string;
  paidOnly?: boolean;
}

export interface ExpensesListParams {
  fromDate?: string;
  toDate?: string;
  type?: ExpenseType;
  category?: ExpenseCategory;
  page?: number;
  size?: number;
}

const productMarginListSchema = z.array(productMarginResponseSchema);
const expensePageSchema = pageResponseSchema(tenantExpenseResponseSchema);

/**
 * Obtiene el resumen financiero y estado de resultados (P&L) del restaurante.
 */
export async function getFinancialSummary(
  tenantId: string,
  params?: FinancialSummaryParams,
  signal?: AbortSignal
): Promise<FinancialSummaryResponse> {
  return apiClient.get<FinancialSummaryResponse>(
    `/tenants/${encodeURIComponent(tenantId)}/dashboard/financial-summary`,
    {
      params: {
        fromDate: params?.fromDate || undefined,
        toDate: params?.toDate || undefined,
        paidOnly: params?.paidOnly,
      },
      schema: financialSummaryResponseSchema,
      signal,
    }
  );
}

/**
 * Obtiene las ventas netas, costo total, ganancia bruta, margen (%) y markup (%) por producto.
 */
export async function getProductMargins(
  tenantId: string,
  params?: FinancialSummaryParams,
  signal?: AbortSignal
): Promise<ProductMarginResponse[]> {
  return apiClient.get<ProductMarginResponse[]>(
    `/tenants/${encodeURIComponent(tenantId)}/dashboard/product-margins`,
    {
      params: {
        fromDate: params?.fromDate || undefined,
        toDate: params?.toDate || undefined,
        paidOnly: params?.paidOnly,
      },
      schema: productMarginListSchema,
      signal,
    }
  );
}

/**
 * Lista los gastos paginados del restaurante con filtros opcionales.
 */
export async function getExpenses(
  tenantId: string,
  params?: ExpensesListParams,
  signal?: AbortSignal
): Promise<PageResponse<TenantExpenseResponse>> {
  return apiClient.get<PageResponse<TenantExpenseResponse>>(
    `/tenants/${encodeURIComponent(tenantId)}/expenses`,
    {
      params: {
        fromDate: params?.fromDate || undefined,
        toDate: params?.toDate || undefined,
        type: params?.type || undefined,
        category: params?.category || undefined,
        page: params?.page,
        size: params?.size,
      },
      schema: expensePageSchema,
      signal,
    }
  );
}

/**
 * Registra un nuevo gasto para el restaurante.
 */
export async function createExpense(
  tenantId: string,
  payload: TenantExpenseRequest
): Promise<TenantExpenseResponse> {
  return apiClient.post<TenantExpenseResponse>(
    `/tenants/${encodeURIComponent(tenantId)}/expenses`,
    cleanPayload(payload),
    { schema: tenantExpenseResponseSchema }
  );
}

/**
 * Actualiza un gasto existente del restaurante.
 */
export async function updateExpense(
  tenantId: string,
  expenseId: string,
  payload: TenantExpenseRequest
): Promise<TenantExpenseResponse> {
  return apiClient.put<TenantExpenseResponse>(
    `/tenants/${encodeURIComponent(tenantId)}/expenses/${encodeURIComponent(expenseId)}`,
    cleanPayload(payload),
    { schema: tenantExpenseResponseSchema }
  );
}

/**
 * Elimina un gasto registrado del restaurante.
 */
export async function deleteExpense(
  tenantId: string,
  expenseId: string
): Promise<ApiResponse<null>> {
  return apiClient.deleteRaw<null>(
    `/tenants/${encodeURIComponent(tenantId)}/expenses/${encodeURIComponent(expenseId)}`
  );
}
