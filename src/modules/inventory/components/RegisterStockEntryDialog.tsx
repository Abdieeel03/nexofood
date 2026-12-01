"use client";

import React, { useEffect, useId, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Alert, Badge, Button, Dialog, Icon } from "@/components/ui";
import { getApiErrorMessage } from "@/lib/api-client";
import { formatCurrencyPEN } from "@/lib/format";
import {
  filterDecimalInput,
  filterIntegerInput,
  handleNumericKeyDown,
  withInputFilter,
} from "@/lib/input-filters";
import {
  CatalogFormField,
  getFieldAriaProps,
  inputClassName,
} from "@/modules/catalog/components/CatalogField";
import { uuidSchema } from "@/schemas/common.schema";
import type {
  InventoryItemResponse,
  StockEntryResponse,
} from "@/schemas/inventory.schema";
import { useRegisterStockEntryMutation } from "../mutations/use-inventory-mutations";

const NOTE_PRESETS = [
  "Stock inicial",
  "Compra proveedor",
  "Reposición diaria",
  "Producción propia",
];

const stockEntryFormSchema = z.object({
  productId: uuidSchema("Selecciona un producto válido"),
  quantity: z
    .number({ error: "Ingresa una cantidad entera válida" })
    .int("La cantidad debe ser un número entero")
    .min(1, "La cantidad mínima a ingresar es 1 unidad")
    .max(999999, "La cantidad excede el máximo permitido"),
  unitCost: z
    .number({ error: "Ingresa un costo unitario válido" })
    .min(0, "El costo unitario debe ser mayor o igual a S/ 0.00")
    .max(99999999.99, "El costo unitario excede el límite permitido")
    .refine(
      (val) => Number(val.toFixed(2)) === val,
      "Máximo 2 decimales permitidos"
    ),
  notes: z
    .string()
    .trim()
    .max(255, "Las notas no pueden exceder 255 caracteres")
    .optional(),
});

type StockEntryFormValues = z.infer<typeof stockEntryFormSchema>;

export interface RegisterStockEntryDialogProps {
  tenantId: string;
  open: boolean;
  preselectedProductId?: string | null;
  products: InventoryItemResponse[];
  onClose: () => void;
  onSuccess?: (entry: StockEntryResponse) => void;
}

export const RegisterStockEntryDialog: React.FC<
  RegisterStockEntryDialogProps
> = ({
  tenantId,
  open,
  preselectedProductId,
  products,
  onClose,
  onSuccess,
}) => {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Registrar ingreso de stock"
      description="Ingresa nuevas unidades al inventario indicando su costo unitario de compra o producción."
      size="md"
      closedby="closerequest"
    >
      {open && (
        <RegisterStockEntryInner
          tenantId={tenantId}
          preselectedProductId={preselectedProductId}
          products={products}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      )}
    </Dialog>
  );
};

interface RegisterStockEntryInnerProps {
  tenantId: string;
  preselectedProductId?: string | null;
  products: InventoryItemResponse[];
  onClose: () => void;
  onSuccess?: (entry: StockEntryResponse) => void;
}

const RegisterStockEntryInner: React.FC<RegisterStockEntryInnerProps> = ({
  tenantId,
  preselectedProductId,
  products,
  onClose,
  onSuccess,
}) => {
  const formId = useId();
  const [serverError, setServerError] = useState<string | null>(null);
  const registerMutation = useRegisterStockEntryMutation(tenantId);

  const initialProduct =
    products.find((p) => p.productId === preselectedProductId) ??
    products[0] ??
    null;

  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors, dirtyFields },
  } = useForm<StockEntryFormValues>({
    resolver: zodResolver(stockEntryFormSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: {
      productId: preselectedProductId ?? initialProduct?.productId ?? "",
      quantity: 10,
      unitCost:
        initialProduct?.lastUnitCost !== null &&
        initialProduct?.lastUnitCost !== undefined
          ? Number(initialProduct.lastUnitCost.toFixed(2))
          : 0,
      notes: "",
    },
  });

  const watchedProductId = useWatch({ control, name: "productId" });
  const watchedQuantity = useWatch({ control, name: "quantity" });
  const watchedUnitCost = useWatch({ control, name: "unitCost" });
  const watchedNotes = useWatch({ control, name: "notes" }) ?? "";

  const selectedProduct =
    products.find((p) => p.productId === watchedProductId) ?? null;

  useEffect(() => {
    if (preselectedProductId && !watchedProductId) {
      setValue("productId", preselectedProductId, { shouldValidate: true });
    }
  }, [preselectedProductId, watchedProductId, setValue]);

  const handleProductSelectChange = (nextProductId: string) => {
    setValue("productId", nextProductId, {
      shouldDirty: true,
      shouldValidate: true,
    });
    const found = products.find((p) => p.productId === nextProductId);
    if (found && !dirtyFields.unitCost) {
      setValue(
        "unitCost",
        found.lastUnitCost !== null ? Number(found.lastUnitCost.toFixed(2)) : 0,
        { shouldValidate: true }
      );
    }
  };

  const safeQty =
    typeof watchedQuantity === "number" &&
    Number.isFinite(watchedQuantity) &&
    watchedQuantity > 0
      ? Math.floor(watchedQuantity)
      : 0;
  const safeUnitCost =
    typeof watchedUnitCost === "number" &&
    Number.isFinite(watchedUnitCost) &&
    watchedUnitCost >= 0
      ? watchedUnitCost
      : 0;

  const liveBatchTotal = safeQty * safeUnitCost;
  const projectedStock = (selectedProduct?.currentStock ?? 0) + safeQty;

  const incrementQty = (delta: number) => {
    const next = Math.max(1, safeQty + delta);
    setValue("quantity", next, { shouldDirty: true, shouldValidate: true });
  };

  const onSubmit = async (values: StockEntryFormValues) => {
    setServerError(null);
    try {
      const created = await registerMutation.mutateAsync({
        productId: values.productId,
        quantity: values.quantity,
        unitCost: values.unitCost,
        notes:
          values.notes && values.notes.trim().length > 0
            ? values.notes.trim()
            : undefined,
      });
      onSuccess?.(created);
      onClose();
    } catch (err) {
      setServerError(
        getApiErrorMessage(err, "No se pudo registrar el ingreso de stock.")
      );
    }
  };

  if (products.length === 0) {
    return (
      <div className="space-y-4">
        <Alert variant="info" title="No hay productos en el catálogo">
          Primero crea al menos un producto en tu catálogo para poder registrar
          ingresos de stock y costos.
        </Alert>
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={onClose}>
            Cerrar
          </Button>
          <Button href="/catalog" variant="primary" icon="restaurant_menu">
            Ir al Catálogo
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {serverError && (
        <Alert variant="danger" title="Error al registrar ingreso">
          {serverError}
        </Alert>
      )}

      <CatalogFormField
        id={`${formId}-productId`}
        label="Producto"
        required
        error={errors.productId?.message}
        helperText="Selecciona el plato o bebida al que deseas sumar existencias."
      >
        <select
          id={`${formId}-productId`}
          required
          value={watchedProductId}
          onChange={(e) => handleProductSelectChange(e.target.value)}
          className={inputClassName(Boolean(errors.productId))}
          {...getFieldAriaProps(
            `${formId}-productId`,
            errors.productId?.message,
            true
          )}
        >
          <option value="" disabled>
            Selecciona un producto...
          </option>
          {products.map((item) => (
            <option key={item.productId} value={item.productId}>
              {item.productName} — Stock actual: {item.currentStock} uds.
            </option>
          ))}
        </select>
      </CatalogFormField>

      {selectedProduct && (
        <div className="rounded-xl border border-outline-variant/60 bg-surface-container-low/60 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-on-surface-variant">
              Stock actual:
            </span>
            <Badge
              variant={
                selectedProduct.currentStock === 0
                  ? "danger"
                  : selectedProduct.currentStock <= 5
                    ? "warning"
                    : "success"
              }
              size="sm"
            >
              {selectedProduct.currentStock} uds.
            </Badge>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-on-surface-variant">
              Último costo unitario:
            </span>
            <strong className="text-on-surface tabular-nums">
              {formatCurrencyPEN(selectedProduct.lastUnitCost ?? 0)}
            </strong>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
        <div className="space-y-2">
          <CatalogFormField
            id={`${formId}-quantity`}
            label="Cantidad a ingresar (uds.)"
            required
            error={errors.quantity?.message}
            helperText="Entero mayor a 0."
          >
            <input
              id={`${formId}-quantity`}
              type="text"
              inputMode="numeric"
              required
              autoFocus={Boolean(preselectedProductId)}
              placeholder="Ej. 20"
              className={`${inputClassName(Boolean(errors.quantity))} tabular-nums`}
              onKeyDown={(e) => handleNumericKeyDown(e)}
              {...getFieldAriaProps(
                `${formId}-quantity`,
                errors.quantity?.message,
                true
              )}
              {...withInputFilter(
                register("quantity", { valueAsNumber: true }),
                filterIntegerInput
              )}
            />
          </CatalogFormField>

          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Incrementos rápidos de cantidad"
          >
            {[1, 5, 10, 25].map((step) => (
              <button
                key={step}
                type="button"
                onClick={() => incrementQty(step)}
                className="rounded-lg border border-outline-variant/80 bg-surface-container-lowest px-2.5 py-1 text-xs font-bold text-on-surface-variant hover:border-primary hover:bg-mint-subtle/50 hover:text-primary transition-colors cursor-pointer tabular-nums"
              >
                +{step}
              </button>
            ))}
          </div>
        </div>

        <CatalogFormField
          id={`${formId}-unitCost`}
          label="Costo unitario (S/)"
          required
          error={errors.unitCost?.message}
          helperText="Costo por unidad en este lote (≥ S/ 0.00)."
        >
          <input
            id={`${formId}-unitCost`}
            type="text"
            inputMode="decimal"
            required
            placeholder="0.00"
            className={`${inputClassName(Boolean(errors.unitCost))} tabular-nums`}
            onKeyDown={(e) => handleNumericKeyDown(e, { allowDecimal: true })}
            {...getFieldAriaProps(
              `${formId}-unitCost`,
              errors.unitCost?.message,
              true
            )}
            {...withInputFilter(
              register("unitCost", { valueAsNumber: true }),
              filterDecimalInput
            )}
          />
        </CatalogFormField>
      </div>

      <div className="rounded-xl border border-primary-fixed-dim/70 bg-mint-subtle/55 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-0.5">
          <p className="text-xs font-bold uppercase tracking-wider text-on-primary-fixed-variant">
            Costo total del lote ({safeQty} × {formatCurrencyPEN(safeUnitCost)})
          </p>
          {selectedProduct && (
            <p className="text-xs text-on-surface-variant">
              Stock resultante tras el ingreso:{" "}
              <strong className="text-on-surface tabular-nums">
                {projectedStock} uds.
              </strong>
            </p>
          )}
        </div>
        <div className="text-right">
          <span className="text-xl font-extrabold text-primary tabular-nums">
            {formatCurrencyPEN(liveBatchTotal)}
          </span>
        </div>
      </div>

      <div className="space-y-2">
        <CatalogFormField
          id={`${formId}-notes`}
          label="Notas o referencia (opcional)"
          error={errors.notes?.message}
          helperText={`${watchedNotes.length}/255 caracteres.`}
        >
          <input
            id={`${formId}-notes`}
            type="text"
            maxLength={255}
            placeholder="Ej. Stock inicial, Compra proveedor, Factura F001-234..."
            className={inputClassName(Boolean(errors.notes))}
            {...getFieldAriaProps(
              `${formId}-notes`,
              errors.notes?.message,
              true
            )}
            {...register("notes")}
          />
        </CatalogFormField>

        <div className="flex flex-wrap items-center gap-1.5">
          {NOTE_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() =>
                setValue("notes", preset, {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }
              className="inline-flex items-center gap-1 rounded-full border border-outline-variant/70 bg-surface-container-low px-2.5 py-1 text-xs font-semibold text-on-surface-variant hover:border-primary hover:text-primary transition-colors cursor-pointer"
            >
              <Icon name="sell" size={12} />
              {preset}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-outline-variant/50">
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={registerMutation.isPending}
        >
          Cancelar
        </Button>
        <Button
          type="submit"
          variant="primary"
          icon="add_box"
          iconPosition="left"
          isLoading={registerMutation.isPending}
        >
          Registrar ingreso
        </Button>
      </div>
    </form>
  );
};
