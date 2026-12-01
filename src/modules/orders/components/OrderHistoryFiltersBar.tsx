"use client";

import React, { useId, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import {
  DELIVERY_TYPE_META,
  ORDER_STATUS_META,
} from "@/lib/order-state-machine";
import type { DeliveryType, OrderStatus } from "@/schemas/common.schema";
import { localDateTimeToUtcIso } from "../utils/time";

export interface OrderHistoryFilterValues {
  search: string;
  deliveryType: DeliveryType | "ALL";
  status: OrderStatus | "ALL";
  fromDateLocal: string;
  toDateLocal: string;
  size: number;
}

export interface OrderHistoryFiltersBarProps {
  filters: OrderHistoryFilterValues;
  onApply: (next: OrderHistoryFilterValues) => void;
  onReset: () => void;
  excludeDelivery?: boolean;
}

const ALL_DELIVERY_TYPES: DeliveryType[] = ["DELIVERY", "TAKEAWAY", "DINE_IN"];
const NON_DELIVERY_TYPES: DeliveryType[] = ["DINE_IN", "TAKEAWAY"];
const ORDER_STATUSES: OrderStatus[] = [
  "PENDIENTE",
  "EN_PREPARACION",
  "LISTO_PARA_ENTREGA",
  "EN_CAMINO",
  "ENTREGADO",
  "CANCELADO",
];

function toLocalDateTimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function OrderHistoryFiltersBar({
  filters,
  onApply,
  onReset,
  excludeDelivery = false,
}: OrderHistoryFiltersBarProps) {
  const deliveryTypeOptions = excludeDelivery
    ? NON_DELIVERY_TYPES
    : ALL_DELIVERY_TYPES;
  const [draft, setDraft] = useState<OrderHistoryFilterValues>(filters);
  const [dateError, setDateError] = useState<string | null>(null);

  const searchId = useId();
  const deliveryId = useId();
  const statusId = useId();
  const fromId = useId();
  const toId = useId();
  const sizeId = useId();
  const dateErrId = useId();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (draft.fromDateLocal && draft.toDateLocal) {
      const fromIso = localDateTimeToUtcIso(draft.fromDateLocal);
      const toIso = localDateTimeToUtcIso(draft.toDateLocal);
      if (fromIso && toIso && Date.parse(fromIso) > Date.parse(toIso)) {
        setDateError("La fecha inicial no puede ser posterior a la fecha final.");
        return;
      }
    }

    setDateError(null);
    onApply(draft);
  };

  const applyQuickRange = (daysBack: number | null) => {
    if (daysBack === null) {
      const next: OrderHistoryFilterValues = {
        ...draft,
        fromDateLocal: "",
        toDateLocal: "",
      };
      setDraft(next);
      setDateError(null);
      onApply(next);
      return;
    }

    const now = new Date();
    const start = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - daysBack,
      0,
      0
    );
    const end = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      23,
      59
    );

    const next: OrderHistoryFilterValues = {
      ...draft,
      fromDateLocal: toLocalDateTimeInputValue(start),
      toDateLocal: toLocalDateTimeInputValue(end),
    };
    setDraft(next);
    setDateError(null);
    onApply(next);
  };

  const handleReset = () => {
    const initial: OrderHistoryFilterValues = {
      search: "",
      deliveryType: "ALL",
      status: "ALL",
      fromDateLocal: "",
      toDateLocal: "",
      size: filters.size,
    };
    setDraft(initial);
    setDateError(null);
    onReset();
  };

  return (
    <section
      aria-label="Filtros del historial de pedidos"
      className="rounded-2xl border border-outline-variant/70 bg-surface-card p-4 shadow-level-1 space-y-3"
    >
      <search>
        <form
          onSubmit={handleSubmit}
          aria-label="Buscar en historial de pedidos"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end"
        >
          <div className="flex flex-col gap-1 lg:col-span-3">
            <label
              htmlFor={searchId}
              className="text-xs font-semibold text-on-surface-variant"
            >
              Buscar pedido o cliente
            </label>
            <div className="relative">
              <Icon
                name="search"
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-outline"
              />
              <input
                id={searchId}
                type="search"
                placeholder="Ej. ORD-0012 o nombre..."
                value={draft.search}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, search: e.target.value }))
                }
                className="w-full rounded-xl border border-outline-variant bg-surface-container-low pl-9 pr-3 py-2 text-xs font-medium text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1 lg:col-span-2">
            <label
              htmlFor={fromId}
              className="text-xs font-semibold text-on-surface-variant"
            >
              Desde
            </label>
            <input
              id={fromId}
              type="datetime-local"
              value={draft.fromDateLocal}
              aria-invalid={dateError ? "true" : undefined}
              aria-describedby={dateError ? dateErrId : undefined}
              onChange={(e) => {
                setDateError(null);
                setDraft((prev) => ({
                  ...prev,
                  fromDateLocal: e.target.value,
                }));
              }}
              className="rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-xs font-medium text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>

          <div className="flex flex-col gap-1 lg:col-span-2">
            <label
              htmlFor={toId}
              className="text-xs font-semibold text-on-surface-variant"
            >
              Hasta
            </label>
            <input
              id={toId}
              type="datetime-local"
              value={draft.toDateLocal}
              aria-invalid={dateError ? "true" : undefined}
              aria-describedby={dateError ? dateErrId : undefined}
              onChange={(e) => {
                setDateError(null);
                setDraft((prev) => ({ ...prev, toDateLocal: e.target.value }));
              }}
              className="rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-xs font-medium text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>

          <div className="flex flex-col gap-1 lg:col-span-2">
            <label
              htmlFor={statusId}
              className="text-xs font-semibold text-on-surface-variant"
            >
              Estado
            </label>
            <select
              id={statusId}
              value={draft.status}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  status: e.target.value as OrderStatus | "ALL",
                }))
              }
              className="rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-xs font-medium text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value="ALL">Todos los estados</option>
              {ORDER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {ORDER_STATUS_META[st].label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1 lg:col-span-1">
            <label
              htmlFor={deliveryId}
              className="text-xs font-semibold text-on-surface-variant"
            >
              Modalidad
            </label>
            <select
              id={deliveryId}
              value={draft.deliveryType}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  deliveryType: e.target.value as DeliveryType | "ALL",
                }))
              }
              className="rounded-xl border border-outline-variant bg-surface-container-low px-2.5 py-2 text-xs font-medium text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value="ALL">
                {excludeDelivery ? "Salón y llevar" : "Todas"}
              </option>
              {deliveryTypeOptions.map((type) => (
                <option key={type} value={type}>
                  {DELIVERY_TYPE_META[type].label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1 lg:col-span-1">
            <label
              htmlFor={sizeId}
              className="text-xs font-semibold text-on-surface-variant"
            >
              Por página
            </label>
            <select
              id={sizeId}
              value={draft.size}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  size: Number(e.target.value) || 20,
                }))
              }
              className="rounded-xl border border-outline-variant bg-surface-container-low px-2.5 py-2 text-xs font-medium text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
          </div>

          <div className="flex items-center gap-2 lg:col-span-1">
            <Button
              type="submit"
              variant="primary"
              size="sm"
              icon="filter_alt"
              iconPosition="left"
              className="flex-1"
            >
              Buscar
            </Button>
          </div>
        </form>
      </search>

      {dateError && (
        <p id={dateErrId} role="alert" className="text-xs font-semibold text-error">
          {dateError}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-outline-variant/50 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-on-surface-variant font-medium mr-1">
            Rango rápido:
          </span>
          <button
            type="button"
            onClick={() => applyQuickRange(0)}
            className="rounded-lg border border-outline-variant bg-surface-container-low px-2.5 py-1 font-semibold text-on-surface hover:text-primary cursor-pointer transition-colors"
          >
            Hoy
          </button>
          <button
            type="button"
            onClick={() => applyQuickRange(1)}
            className="rounded-lg border border-outline-variant bg-surface-container-low px-2.5 py-1 font-semibold text-on-surface hover:text-primary cursor-pointer transition-colors"
          >
            Desde ayer
          </button>
          <button
            type="button"
            onClick={() => applyQuickRange(6)}
            className="rounded-lg border border-outline-variant bg-surface-container-low px-2.5 py-1 font-semibold text-on-surface hover:text-primary cursor-pointer transition-colors"
          >
            Últimos 7 días
          </button>
          <button
            type="button"
            onClick={() => applyQuickRange(29)}
            className="rounded-lg border border-outline-variant bg-surface-container-low px-2.5 py-1 font-semibold text-on-surface hover:text-primary cursor-pointer transition-colors"
          >
            Últimos 30 días
          </button>
          <button
            type="button"
            onClick={() => applyQuickRange(null)}
            className="rounded-lg border border-outline-variant bg-surface-container-low px-2.5 py-1 font-semibold text-on-surface hover:text-primary cursor-pointer transition-colors"
          >
            Todo el historial
          </button>
        </div>

        <Button type="button" variant="ghost" size="sm" onClick={handleReset}>
          Limpiar filtros
        </Button>
      </div>
    </section>
  );
}
