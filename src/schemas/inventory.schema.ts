import { z } from "zod";
import { uuidSchema } from "./common.schema";

// ─── Request DTOs (Inventory) ────────────────────────────────────────────────

export const stockEntryRequestSchema = z.object({
  productId: uuidSchema("ID de producto inválido"),
  quantity: z
    .number({ error: "La cantidad debe ser numérica" })
    .int("La cantidad debe ser un entero")
    .min(1, "La cantidad mínima es 1"),
  unitCost: z
    .number({ error: "El costo unitario debe ser numérico" })
    .min(0, "El costo unitario debe ser mayor o igual a 0.00")
    .max(99999999.99, "El costo unitario excede el límite permitido"),
  notes: z
    .string()
    .max(255, "Las notas no pueden exceder 255 caracteres")
    .nullable()
    .optional(),
});
export type StockEntryRequest = z.infer<typeof stockEntryRequestSchema>;

// ─── Response DTOs (Inventory) ───────────────────────────────────────────────

export const inventoryItemResponseSchema = z.object({
  productId: uuidSchema(),
  productName: z.string(),
  categoryId: uuidSchema().nullable(),
  categoryName: z.string().nullable(),
  imageUrl: z.string().nullable(),
  isAvailable: z.boolean(),
  currentStock: z.number().int(),
  reservedQuantity: z.number().int().nonnegative().optional().default(0),
  lastUnitCost: z.number().nullable(),
  totalEntriesCount: z.number().int(),
  totalAccumulatedCost: z.number(),
  updatedAt: z.string(),
});
export type InventoryItemResponse = z.infer<typeof inventoryItemResponseSchema>;

export const stockEntryResponseSchema = z.object({
  id: uuidSchema(),
  tenantId: uuidSchema(),
  productId: uuidSchema(),
  productName: z.string(),
  productStockId: uuidSchema(),
  quantity: z.number().int(),
  unitCost: z.number(),
  totalCost: z.number(),
  currentStock: z.number().int(),
  notes: z.string().nullable(),
  createdBy: uuidSchema().nullable(),
  createdAt: z.string(),
});
export type StockEntryResponse = z.infer<typeof stockEntryResponseSchema>;

export const stockReservationItemSchema = z.object({
  productId: uuidSchema(),
  productName: z.string(),
  quantity: z.number().int().nonnegative(),
  unitPrice: z.number().nullable().optional(),
});
export type StockReservationItem = z.infer<typeof stockReservationItemSchema>;

export const stockReservationResponseSchema = z.object({
  paymentId: uuidSchema(),
  mpOrderId: z.string().nullable().optional(),
  customerName: z.string().nullable().optional(),
  customerEmail: z.string().nullable().optional(),
  customerPhone: z.string().nullable().optional(),
  totalAmount: z.number(),
  currency: z.string().nullable().optional(),
  createdAt: z.string(),
  expiresAt: z.string().nullable().optional(),
  expired: z.boolean().nullable().optional(),
  items: z.array(stockReservationItemSchema),
});
export type StockReservationResponse = z.infer<
  typeof stockReservationResponseSchema
>;

export const bulkReleaseReservationsResponseSchema = z.object({
  releasedCount: z.number().int().nonnegative(),
  restoredUnits: z.number().int().nonnegative(),
});
export type BulkReleaseReservationsResponse = z.infer<
  typeof bulkReleaseReservationsResponseSchema
>;
