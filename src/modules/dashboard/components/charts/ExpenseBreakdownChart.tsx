"use client";

import React, { useId, useMemo, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Icon } from "@/components/ui/Icon";
import { formatCurrencyPEN } from "@/lib/format";
import {
  EXPENSE_CATEGORY_META,
  EXPENSE_TYPE_META,
  type ExpenseCategoryBreakdownResponse,
} from "@/schemas/analytics.schema";
import { formatPercent } from "../../utils/date-ranges";

export interface ExpenseBreakdownChartProps {
  expensesByCategory: ExpenseCategoryBreakdownResponse[];
  periodLabel: string;
  isLoading?: boolean;
}

export function ExpenseBreakdownChart({
  expensesByCategory,
  periodLabel,
  isLoading = false,
}: ExpenseBreakdownChartProps) {
  const headingId = useId();
  const [showTable, setShowTable] = useState(false);

  const sorted = useMemo(
    () =>
      [...expensesByCategory].sort((a, b) => b.totalAmount - a.totalAmount),
    [expensesByCategory]
  );

  const totalAmount = useMemo(
    () => sorted.reduce((acc, item) => acc + item.totalAmount, 0),
    [sorted]
  );

  const maxAmount = sorted[0]?.totalAmount ?? 1;

  return (
    <figure
      aria-labelledby={headingId}
      className="rounded-2xl border border-outline-variant/70 bg-surface-card p-5 shadow-level-1 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id={headingId} className="text-base font-bold text-on-surface">
            Distribución de Gastos por Categoría — {periodLabel}
          </h3>
          <figcaption className="text-xs text-on-surface-variant mt-0.5 leading-relaxed">
            Total acumulado:{" "}
            <strong className="text-on-surface tabular-nums">
              {formatCurrencyPEN(totalAmount)}
            </strong>{" "}
            en {sorted.length} categoría{sorted.length === 1 ? "" : "s"}.
          </figcaption>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-expanded={showTable}
            onClick={() => setShowTable((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-container-low/60 px-3 py-1.5 text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
          >
            <Icon name={showTable ? "bar_chart" : "table_chart"} size={16} />
            <span>{showTable ? "Ocultar tabla" : "Ver tabla"}</span>
          </button>
          <Link
            href="/dashboard/expenses"
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-on-primary hover:bg-on-primary-fixed-variant transition-colors"
          >
            <span>Gestionar gastos</span>
            <Icon name="arrow_forward" size={14} />
          </Link>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3 animate-pulse" aria-busy="true">
          <div className="h-8 rounded-lg bg-surface-container-low" />
          <div className="h-8 rounded-lg bg-surface-container-low" />
          <div className="h-8 rounded-lg bg-surface-container-low" />
        </div>
      ) : sorted.length === 0 ? (
        <div className="rounded-xl border border-outline-variant/50 bg-surface-container-low/40 p-6 text-center space-y-2">
          <p className="text-sm font-semibold text-on-surface">
            Sin gastos registrados en este periodo
          </p>
          <p className="text-xs text-on-surface-variant">
            Registra alquiler, planilla, servicios o comisiones para calcular tu
            ganancia operativa y neta real.
          </p>
          <div className="pt-1">
            <Link
              href="/dashboard/expenses"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
            >
              <span>Registrar primer gasto</span>
              <Icon name="add_circle" size={15} />
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {sorted.map((item) => {
            const share =
              totalAmount > 0 ? (item.totalAmount / totalAmount) * 100 : 0;
            const barPercent =
              maxAmount > 0 ? Math.max(4, (item.totalAmount / maxAmount) * 100) : 0;
            const barColor =
              item.type === "OPERATING"
                ? "bg-[#c2410c]"
                : item.type === "INCOME_TAX"
                ? "bg-[#ba1a1a]"
                : "bg-[#475569]";

            return (
              <div key={`${item.type}-${item.category}`} className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-on-surface truncate">
                      {EXPENSE_CATEGORY_META[item.category]}
                    </span>
                    <Badge
                      variant={
                        item.type === "OPERATING"
                          ? "secondary"
                          : item.type === "INCOME_TAX"
                          ? "danger"
                          : "neutral"
                      }
                      size="sm"
                    >
                      {EXPENSE_TYPE_META[item.type]}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2 tabular-nums">
                    <span className="font-bold text-on-surface">
                      {formatCurrencyPEN(item.totalAmount)}
                    </span>
                    <span className="text-on-surface-variant w-12 text-right">
                      {formatPercent(share)}
                    </span>
                  </div>
                </div>
                <div
                  className="h-2.5 w-full rounded-full bg-surface-container-high overflow-hidden"
                  role="progressbar"
                  aria-valuenow={Math.round(share)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${EXPENSE_CATEGORY_META[item.category]}: ${formatPercent(share)}`}
                >
                  <div
                    className={`h-full rounded-full ${barColor} transition-all duration-300`}
                    style={{ width: `${barPercent}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showTable && sorted.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-outline-variant/60">
          <table className="w-full text-xs text-left border-collapse">
            <caption className="sr-only">
              Desglose de gastos por categoría para {periodLabel}
            </caption>
            <thead>
              <tr className="bg-surface-container-low border-b border-outline-variant/60 text-on-surface-variant uppercase tracking-wider">
                <th scope="col" className="px-3 py-2 font-bold">
                  Categoría
                </th>
                <th scope="col" className="px-3 py-2 font-bold">
                  Tipo
                </th>
                <th scope="col" className="px-3 py-2 font-bold text-right">
                  Monto
                </th>
                <th scope="col" className="px-3 py-2 font-bold text-right">
                  Participación
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/40">
              {sorted.map((item) => {
                const share =
                  totalAmount > 0 ? (item.totalAmount / totalAmount) * 100 : 0;
                return (
                  <tr
                    key={`${item.type}-${item.category}-row`}
                    className="hover:bg-surface-container-low/40"
                  >
                    <th scope="row" className="px-3 py-2 font-semibold text-on-surface">
                      {EXPENSE_CATEGORY_META[item.category]}
                    </th>
                    <td className="px-3 py-2 text-on-surface-variant">
                      {EXPENSE_TYPE_META[item.type]}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums font-bold text-on-surface">
                      {formatCurrencyPEN(item.totalAmount)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-on-surface-variant">
                      {formatPercent(share)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </figure>
  );
}
