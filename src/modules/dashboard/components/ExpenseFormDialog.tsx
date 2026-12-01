"use client";

import React, { useEffect, useId, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Alert, Button, Dialog, Icon } from "@/components/ui";
import { getApiErrorMessage } from "@/lib/api-client";
import {
  filterDecimalInput,
  handleNumericKeyDown,
  withInputFilter,
} from "@/lib/input-filters";
import {
  EXPENSE_CATEGORY_META,
  EXPENSE_TYPE_META,
  tenantExpenseRequestSchema,
  type TenantExpenseRequest,
  type TenantExpenseResponse,
} from "@/schemas/analytics.schema";
import {
  expenseCategoryEnum,
  expenseTypeEnum,
} from "@/schemas/common.schema";
import {
  useCreateExpenseMutation,
  useUpdateExpenseMutation,
} from "../mutations/use-expense-mutations";
import { toIsoDate } from "../utils/date-ranges";

export interface ExpenseFormDialogProps {
  tenantId: string;
  open: boolean;
  expense: TenantExpenseResponse | null;
  onClose: () => void;
}

function fieldClassName(hasError = false): string {
  return [
    "w-full min-h-[42px] rounded-xl border px-3.5 py-2 text-sm text-on-surface bg-surface-container-lowest transition-colors",
    "placeholder:text-on-surface-variant/70 focus:outline-none focus-visible:ring-2",
    hasError
      ? "border-error focus:border-error focus-visible:ring-error/25"
      : "border-outline-variant hover:border-outline focus:border-primary focus-visible:ring-primary/20",
  ].join(" ");
}

export const ExpenseFormDialog: React.FC<ExpenseFormDialogProps> = ({
  tenantId,
  open,
  expense,
  onClose,
}) => {
  const isEditing = Boolean(expense);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEditing ? "Editar gasto" : "Registrar nuevo gasto"}
      description={
        isEditing
          ? "Modifica los detalles contables del gasto registrado."
          : "Registra egresos operativos, no operativos o impuesto a la renta para calcular tu ganancia neta."
      }
      size="md"
      closedby="closerequest"
    >
      {open && (
        <ExpenseFormInner
          tenantId={tenantId}
          expense={expense}
          onClose={onClose}
        />
      )}
    </Dialog>
  );
};

interface ExpenseFormInnerProps {
  tenantId: string;
  expense: TenantExpenseResponse | null;
  onClose: () => void;
}

const ExpenseFormInner: React.FC<ExpenseFormInnerProps> = ({
  tenantId,
  expense,
  onClose,
}) => {
  const isEditing = Boolean(expense);
  const formId = useId();
  const [serverError, setServerError] = useState<string | null>(null);

  const createMutation = useCreateExpenseMutation(tenantId);
  const updateMutation = useUpdateExpenseMutation(tenantId);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TenantExpenseRequest>({
    resolver: zodResolver(tenantExpenseRequestSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: {
      type: expense?.type ?? "OPERATING",
      category: expense?.category ?? "RENT",
      description: expense?.description ?? "",
      amount: expense?.amount ?? 0,
      expenseDate: expense?.expenseDate ?? toIsoDate(new Date()),
      notes: expense?.notes ?? "",
    },
  });

  useEffect(() => {
    reset({
      type: expense?.type ?? "OPERATING",
      category: expense?.category ?? "RENT",
      description: expense?.description ?? "",
      amount: expense?.amount ?? ("" as unknown as number),
      expenseDate: expense?.expenseDate ?? toIsoDate(new Date()),
      notes: expense?.notes ?? "",
    });
  }, [expense, reset]);

  const isPending = createMutation.isPending || updateMutation.isPending;

  const onSubmit = async (values: TenantExpenseRequest) => {
    setServerError(null);
    const trimmedNotes = values.notes?.trim();
    const payload: TenantExpenseRequest = {
      type: values.type,
      category: values.category,
      description: values.description.trim(),
      amount: values.amount,
      expenseDate: values.expenseDate,
      notes: trimmedNotes && trimmedNotes.length > 0 ? trimmedNotes : null,
    };

    try {
      if (isEditing && expense) {
        await updateMutation.mutateAsync({ expenseId: expense.id, payload });
      } else {
        await createMutation.mutateAsync(payload);
      }
      onClose();
    } catch (err) {
      setServerError(
        getApiErrorMessage(err, "No se pudo guardar el gasto del restaurante.")
      );
    }
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="space-y-4"
    >
      {serverError && (
        <Alert variant="danger" title="Error al guardar">
          {serverError}
        </Alert>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={`${formId}-type`}
            className="text-sm font-semibold text-on-surface"
          >
            Tipo de gasto <span className="text-error">*</span>
          </label>
          <select
            id={`${formId}-type`}
            aria-invalid={errors.type ? "true" : "false"}
            className={fieldClassName(Boolean(errors.type))}
            {...register("type")}
          >
            {expenseTypeEnum.options.map((t) => (
              <option key={t} value={t}>
                {EXPENSE_TYPE_META[t]}
              </option>
            ))}
          </select>
          {errors.type?.message && (
            <p className="text-xs font-semibold text-error flex items-center gap-1">
              <Icon name="error" size={14} />
              <span>{errors.type.message}</span>
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={`${formId}-category`}
            className="text-sm font-semibold text-on-surface"
          >
            Categoría <span className="text-error">*</span>
          </label>
          <select
            id={`${formId}-category`}
            aria-invalid={errors.category ? "true" : "false"}
            className={fieldClassName(Boolean(errors.category))}
            {...register("category")}
          >
            {expenseCategoryEnum.options.map((cat) => (
              <option key={cat} value={cat}>
                {EXPENSE_CATEGORY_META[cat]}
              </option>
            ))}
          </select>
          {errors.category?.message && (
            <p className="text-xs font-semibold text-error flex items-center gap-1">
              <Icon name="error" size={14} />
              <span>{errors.category.message}</span>
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={`${formId}-description`}
          className="text-sm font-semibold text-on-surface"
        >
          Descripción <span className="text-error">*</span>
        </label>
        <input
          id={`${formId}-description`}
          type="text"
          maxLength={255}
          required
          autoFocus
          placeholder="Ej. Alquiler mensual del local o recibo de luz"
          aria-invalid={errors.description ? "true" : "false"}
          className={fieldClassName(Boolean(errors.description))}
          {...register("description")}
        />
        {errors.description?.message && (
          <p className="text-xs font-semibold text-error flex items-center gap-1">
            <Icon name="error" size={14} />
            <span>{errors.description.message}</span>
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={`${formId}-amount`}
            className="text-sm font-semibold text-on-surface"
          >
            Monto (S/) <span className="text-error">*</span>
          </label>
          <input
            id={`${formId}-amount`}
            type="text"
            inputMode="decimal"
            required
            placeholder="0.00"
            aria-invalid={errors.amount ? "true" : "false"}
            className={`${fieldClassName(Boolean(errors.amount))} tabular-nums`}
            onKeyDown={(e) => handleNumericKeyDown(e, { allowDecimal: true })}
            {...withInputFilter(
              register("amount", { valueAsNumber: true }),
              filterDecimalInput
            )}
          />
          {errors.amount?.message && (
            <p className="text-xs font-semibold text-error flex items-center gap-1">
              <Icon name="error" size={14} />
              <span>{errors.amount.message}</span>
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={`${formId}-expenseDate`}
            className="text-sm font-semibold text-on-surface"
          >
            Fecha contable <span className="text-error">*</span>
          </label>
          <input
            id={`${formId}-expenseDate`}
            type="date"
            required
            aria-invalid={errors.expenseDate ? "true" : "false"}
            className={`${fieldClassName(Boolean(errors.expenseDate))} tabular-nums`}
            {...register("expenseDate")}
          />
          {errors.expenseDate?.message && (
            <p className="text-xs font-semibold text-error flex items-center gap-1">
              <Icon name="error" size={14} />
              <span>{errors.expenseDate.message}</span>
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={`${formId}-notes`}
          className="text-sm font-semibold text-on-surface"
        >
          Notas adicionales (opcional)
        </label>
        <textarea
          id={`${formId}-notes`}
          rows={3}
          maxLength={1000}
          placeholder="Número de factura, comprobante o detalle interno..."
          aria-invalid={errors.notes ? "true" : "false"}
          className={fieldClassName(Boolean(errors.notes))}
          {...register("notes")}
        />
        {errors.notes?.message && (
          <p className="text-xs font-semibold text-error flex items-center gap-1">
            <Icon name="error" size={14} />
            <span>{errors.notes.message}</span>
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-outline-variant/50">
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={isPending}
        >
          Cancelar
        </Button>
        <Button type="submit" variant="primary" isLoading={isPending}>
          {isEditing ? "Guardar cambios" : "Registrar gasto"}
        </Button>
      </div>
    </form>
  );
};
