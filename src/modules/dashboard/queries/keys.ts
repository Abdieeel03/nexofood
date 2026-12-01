import type {
  ExpensesListParams,
  FinancialSummaryParams,
} from "../services/analytics.service";

export const analyticsKeys = {
  all: ["analytics"] as const,
  tenant: (tenantId: string) => [...analyticsKeys.all, tenantId] as const,

  financialSummaries: (tenantId: string) =>
    [...analyticsKeys.tenant(tenantId), "financial-summary"] as const,
  financialSummary: (tenantId: string, params?: FinancialSummaryParams) =>
    [
      ...analyticsKeys.financialSummaries(tenantId),
      {
        fromDate: params?.fromDate ?? "",
        toDate: params?.toDate ?? "",
        paidOnly: params?.paidOnly ?? true,
      },
    ] as const,

  productMarginsAll: (tenantId: string) =>
    [...analyticsKeys.tenant(tenantId), "product-margins"] as const,
  productMargins: (tenantId: string, params?: FinancialSummaryParams) =>
    [
      ...analyticsKeys.productMarginsAll(tenantId),
      {
        fromDate: params?.fromDate ?? "",
        toDate: params?.toDate ?? "",
        paidOnly: params?.paidOnly ?? true,
      },
    ] as const,

  expenses: (tenantId: string) =>
    [...analyticsKeys.tenant(tenantId), "expenses"] as const,
  expensesList: (tenantId: string, params?: ExpensesListParams) =>
    [
      ...analyticsKeys.expenses(tenantId),
      "list",
      {
        fromDate: params?.fromDate ?? "",
        toDate: params?.toDate ?? "",
        type: params?.type ?? "",
        category: params?.category ?? "",
        page: params?.page ?? 0,
        size: params?.size ?? 20,
      },
    ] as const,
};
