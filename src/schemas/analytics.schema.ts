import { z } from "zod";
import {
  expenseCategoryEnum,
  expenseTypeEnum,
  uuidSchema,
  type ExpenseCategory,
  type ExpenseType,
  type StorefrontStyle,
} from "./common.schema";

// ─── Request DTOs (10. Analytics / Dashboard) ────────────────────────────────

export const tenantExpenseRequestSchema = z.object({
  type: expenseTypeEnum,
  category: expenseCategoryEnum,
  description: z
    .string()
    .trim()
    .min(1, "La descripción del gasto es requerida")
    .max(255, "La descripción no puede exceder 255 caracteres"),
  amount: z
    .number({ error: "El monto debe ser numérico" })
    .min(0.01, "El monto mínimo es 0.01")
    .max(99999999.99, "El monto máximo es 99999999.99"),
  expenseDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Formato de fecha requerido: YYYY-MM-DD"),
  notes: z
    .string()
    .max(1000, "Las notas no pueden exceder 1000 caracteres")
    .nullable()
    .optional(),
});
export type TenantExpenseRequest = z.infer<typeof tenantExpenseRequestSchema>;

// ─── Response DTOs (10. Analytics / Dashboard) ───────────────────────────────

export const tenantExpenseResponseSchema = z.object({
  id: uuidSchema(),
  tenantId: uuidSchema(),
  createdBy: uuidSchema().nullable(),
  type: expenseTypeEnum,
  category: expenseCategoryEnum,
  description: z.string(),
  amount: z.number(),
  expenseDate: z.string(),
  notes: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type TenantExpenseResponse = z.infer<typeof tenantExpenseResponseSchema>;

export const expenseCategoryBreakdownResponseSchema = z.object({
  category: expenseCategoryEnum,
  type: expenseTypeEnum,
  totalAmount: z.number(),
});
export type ExpenseCategoryBreakdownResponse = z.infer<
  typeof expenseCategoryBreakdownResponseSchema
>;

export const financialSummaryResponseSchema = z.object({
  tenantId: uuidSchema(),
  fromDate: z.string(),
  toDate: z.string(),
  paidOnly: z.boolean(),
  totalOrders: z.number(),
  totalUnitsSold: z.number(),
  grossSalesWithTax: z.number(),
  netSales: z.number(),
  taxCollected: z.number(),
  deliveryFeesCollected: z.number(),
  costOfGoodsSold: z.number(),
  grossProfit: z.number(),
  operatingExpenses: z.number(),
  operatingProfit: z.number(),
  nonOperatingExpenses: z.number(),
  incomeTaxExpenses: z.number(),
  netProfit: z.number(),
  grossMarginPercentage: z.number(),
  operatingMarginPercentage: z.number(),
  netMarginPercentage: z.number(),
  markupPercentage: z.number(),
  expensesByCategory: z.array(expenseCategoryBreakdownResponseSchema),
});
export type FinancialSummaryResponse = z.infer<
  typeof financialSummaryResponseSchema
>;

export const productMarginResponseSchema = z.object({
  productId: uuidSchema().nullable(),
  productName: z.string(),
  unitsSold: z.number(),
  netSales: z.number(),
  taxCollected: z.number(),
  totalCost: z.number(),
  grossProfit: z.number(),
  grossMarginPercentage: z.number(),
  markupPercentage: z.number(),
});
export type ProductMarginResponse = z.infer<typeof productMarginResponseSchema>;

// ─── Metadatos de Visualización (es-PE) ──────────────────────────────────────

export const EXPENSE_TYPE_META: Record<ExpenseType, string> = {
  OPERATING: "Operativo",
  NON_OPERATING: "No operativo",
  INCOME_TAX: "Impuesto a la renta",
};

export const EXPENSE_CATEGORY_META: Record<ExpenseCategory, string> = {
  RENT: "Alquiler",
  PAYROLL: "Planilla / Personal",
  UTILITIES: "Servicios (Luz, Agua, Internet)",
  MARKETING: "Marketing y Publicidad",
  PACKAGING: "Empaques y Descartables",
  PLATFORM_FEES: "Comisiones de Plataforma",
  MAINTENANCE: "Mantenimiento",
  INCOME_TAX: "Impuesto a la Renta",
  FINANCIAL: "Gastos Financieros",
  OTHER: "Otros",
};

export const STOREFRONT_STYLE_META: Record<
  StorefrontStyle,
  { label: string; description: string }
> = {
  MODERN: {
    label: "Moderno",
    description:
      "Portada inmersiva con banner a sangre, acentos cálidos en naranja y tarjetas dinámicas.",
  },
  MINIMALIST: {
    label: "Minimalista",
    description:
      "Diseño editorial sereno con tipografía serif, filtros zen y lectura limpia sin distracciones.",
  },
  ENTERPRISE: {
    label: "Enterprise Soft",
    description:
      "Estética ejecutiva suave con barra de marca, métricas operativas y tarjetas de alta claridad.",
  },
  CLASSIC: {
    label: "Clásico",
    description:
      "Carta tradicional de taberna con tipografía clásica, marco para banner y tonos terracota.",
  },
};
