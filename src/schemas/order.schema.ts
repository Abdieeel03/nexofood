import { z } from "zod";
import { validatePeruRuc } from "@/lib/input-filters";
import {
  deliveryStatusEnum,
  deliveryTypeEnum,
  orderStatusEnum,
  uuidSchema,
  wgs84LatSchema,
  wgs84LngSchema,
} from "./common.schema";

// ─── Request DTOs (6. Order) ─────────────────────────────────────────────────

export const billingTypeEnum = z.enum(["BOLETA", "FACTURA"]);
export type BillingType = z.infer<typeof billingTypeEnum>;

export const orderCheckoutRequestSchema = z
  .object({
    deliveryType: deliveryTypeEnum,
    customerAddressId: uuidSchema("ID de dirección inválido").nullable().optional(),
    deliveryAddress: z
      .string()
      .max(255, "La dirección no puede exceder 255 caracteres")
      .nullable()
      .optional(),
    deliveryLatitude: wgs84LatSchema.nullable().optional(),
    deliveryLongitude: wgs84LngSchema.nullable().optional(),
    billingType: billingTypeEnum.optional(),
    dni: z
      .string()
      .regex(/^\d{8}$/, "El DNI debe tener exactamente 8 dígitos")
      .nullable()
      .optional(),
    customerBillingName: z
      .string()
      .max(255, "El nombre para boleta no puede exceder 255 caracteres")
      .nullable()
      .optional(),
    ruc: z
      .string()
      .max(11, "El RUC debe tener exactamente 11 dígitos")
      .refine(
        (val) =>
          !val ||
          (/^(10|20)\d{9}$/.test(val) && validatePeruRuc(val).isValid),
        "El RUC debe tener 11 dígitos, empezar con 10 o 20 y ser válido"
      )
      .nullable()
      .optional(),
    businessName: z
      .string()
      .max(255, "La razón social no puede exceder 255 caracteres")
      .nullable()
      .optional(),
    fiscalAddress: z
      .string()
      .max(255, "La dirección fiscal no puede exceder 255 caracteres")
      .nullable()
      .optional(),
    notes: z
      .string()
      .max(1000, "Las notas no pueden exceder 1000 caracteres")
      .nullable()
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.billingType === "BOLETA" && !data.dni) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dni"],
        message: "Para Boleta debes ingresar tu DNI de 8 dígitos",
      });
    }
    if (data.billingType === "FACTURA" && !data.ruc) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ruc"],
        message: "Para Factura debes ingresar tu RUC (10 o 20) de 11 dígitos",
      });
    }
  });
export type OrderCheckoutRequest = z.infer<typeof orderCheckoutRequestSchema>;

export const orderCancelRequestSchema = z.object({
  reason: z
    .string()
    .max(500, "El motivo no puede exceder 500 caracteres")
    .nullable()
    .optional(),
});
export type OrderCancelRequest = z.infer<typeof orderCancelRequestSchema>;

export const orderStatusUpdateRequestSchema = z.object({
  status: orderStatusEnum,
});
export type OrderStatusUpdateRequest = z.infer<
  typeof orderStatusUpdateRequestSchema
>;

export const orderAssignStaffRequestSchema = z.object({
  deliveryStaffId: uuidSchema("ID de repartidor inválido"),
});
export type OrderAssignStaffRequest = z.infer<
  typeof orderAssignStaffRequestSchema
>;

export const tableOrderPaymentMethodEnum = z.enum([
  "EFECTIVO",
  "YAPE_PLIN",
  "TARJETA",
  "SALON",
]);
export type TableOrderPaymentMethod = z.infer<
  typeof tableOrderPaymentMethodEnum
>;

export const tableOrderItemRequestSchema = z.object({
  productId: uuidSchema("ID de producto inválido"),
  quantity: z.number().int().min(1, "Cantidad mínima 1").max(999, "Máximo 999"),
  notes: z
    .string()
    .max(500, "La nota del ítem no puede exceder 500 caracteres")
    .nullable()
    .optional(),
});
export type TableOrderItemRequest = z.infer<typeof tableOrderItemRequestSchema>;

export const tableOrderCreateRequestSchema = z
  .object({
    tableNumber: z
      .string()
      .trim()
      .min(1, "Ingresa el número o identificador de mesa")
      .max(30, "El identificador de mesa no puede exceder 30 caracteres"),
    paymentMethod: tableOrderPaymentMethodEnum.optional(),
    billingType: billingTypeEnum.optional(),
    dni: z
      .string()
      .regex(/^\d{8}$/, "El DNI debe tener exactamente 8 dígitos")
      .nullable()
      .optional(),
    customerBillingName: z
      .string()
      .max(255, "El nombre para boleta no puede exceder 255 caracteres")
      .nullable()
      .optional(),
    ruc: z
      .string()
      .max(11, "El RUC debe tener exactamente 11 dígitos")
      .refine(
        (val) =>
          !val ||
          (/^(10|20)\d{9}$/.test(val) && validatePeruRuc(val).isValid),
        "El RUC debe tener 11 dígitos, empezar con 10 o 20 y ser válido"
      )
      .nullable()
      .optional(),
    businessName: z
      .string()
      .max(255, "La razón social no puede exceder 255 caracteres")
      .nullable()
      .optional(),
    fiscalAddress: z
      .string()
      .max(255, "La dirección fiscal no puede exceder 255 caracteres")
      .nullable()
      .optional(),
    notes: z
      .string()
      .max(1000, "Las notas no pueden exceder 1000 caracteres")
      .nullable()
      .optional(),
    items: z
      .array(tableOrderItemRequestSchema)
      .min(1, "Agrega al menos un producto al pedido"),
  })
  .superRefine((data, ctx) => {
    if (data.billingType === "BOLETA" && !data.dni) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dni"],
        message: "Para Boleta debes ingresar el DNI de 8 dígitos",
      });
    }
    if (data.billingType === "FACTURA" && !data.ruc) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ruc"],
        message: "Para Factura debes ingresar el RUC (10 o 20) de 11 dígitos",
      });
    }
  });
export type TableOrderCreateRequest = z.infer<
  typeof tableOrderCreateRequestSchema
>;

// ─── Response DTOs (6. Order) ────────────────────────────────────────────────

export const orderItemResponseSchema = z.object({
  id: uuidSchema(),
  productId: uuidSchema().nullable(),
  productName: z.string(),
  taxId: uuidSchema().nullable(),
  taxRate: z.number(),
  taxAmount: z.number(),
  unitPrice: z.number(),
  quantity: z.number().int(),
  subtotal: z.number(),
  notes: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type OrderItemResponse = z.infer<typeof orderItemResponseSchema>;

export const orderResponseSchema = z.object({
  id: uuidSchema(),
  tenantId: uuidSchema(),
  tenantSlug: z.string(),
  tenantName: z.string(),
  customerId: uuidSchema(),
  customerUserId: uuidSchema(),
  customerFullName: z.string().nullable(),
  customerEmail: z.string().nullable(),
  customerPhone: z.string().nullable(),
  deliveryStaffId: uuidSchema().nullable(),
  deliveryStaffName: z.string().nullable(),
  orderNumber: z.string(),
  billingType: billingTypeEnum.nullable().optional(),
  dni: z.string().nullable().optional(),
  customerBillingName: z.string().nullable().optional(),
  ruc: z.string().nullable(),
  businessName: z.string().nullable().optional(),
  fiscalAddress: z.string().nullable().optional(),
  receiptNumber: z.string().nullable().optional(),
  receiptIssuedAt: z.string().nullable().optional(),
  issuerRuc: z.string().nullable().optional(),
  issuerBusinessName: z.string().nullable().optional(),
  issuerFiscalAddress: z.string().nullable().optional(),
  deliveryType: deliveryTypeEnum,
  tableNumber: z.string().nullable().optional(),
  status: orderStatusEnum,
  deliveryStatus: deliveryStatusEnum.nullable().optional(),
  deliveryAddress: z.string().nullable(),
  deliveryLatitude: z.number().nullable(),
  deliveryLongitude: z.number().nullable(),
  estimatedDistanceKm: z.number().nullable(),
  estimatedDeliveryMinutes: z.number().int().nullable(),
  estimatedArrivalAt: z.string().nullable(),
  etaMessage: z.string().nullable(),
  dispatchedAt: z.string().nullable(),
  deliveredAt: z.string().nullable(),
  subtotal: z.number(),
  taxTotal: z.number(),
  deliveryFee: z.number(),
  total: z.number(),
  notes: z.string().nullable(),
  items: z.array(orderItemResponseSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type OrderResponse = z.infer<typeof orderResponseSchema>;
