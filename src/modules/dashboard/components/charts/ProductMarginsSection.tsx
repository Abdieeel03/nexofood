"use client";

import React, { useId, useMemo, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { Icon } from "@/components/ui/Icon";
import { formatCurrencyPEN } from "@/lib/format";
import type { ProductMarginResponse } from "@/schemas/analytics.schema";
import { formatPercent } from "../../utils/date-ranges";

export interface ProductMarginsSectionProps {
  margins: ProductMarginResponse[];
  periodLabel: string;
  isLoading?: boolean;
  isError?: boolean;
  errorMessage?: string;
}

export function ProductMarginsSection({
  margins,
  periodLabel,
  isLoading = false,
  isError = false,
  errorMessage,
}: ProductMarginsSectionProps) {
  const chartTitleId = useId();
  const [search, setSearch] = useState("");

  const topProducts = useMemo(() => margins.slice(0, 8), [margins]);
  const maxGrossProfit = useMemo(
    () =>
      Math.max(
        1,
        ...topProducts.map((p) => Math.max(p.netSales, Math.abs(p.grossProfit)))
      ),
    [topProducts]
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return margins;
    return margins.filter((m) => m.productName.toLowerCase().includes(q));
  }, [margins, search]);

  const columns: DataTableColumn<ProductMarginResponse>[] = [
    {
      key: "productName",
      header: "Producto",
      isRowHeader: true,
      render: (row) => (
        <span className="font-semibold text-on-surface">{row.productName}</span>
      ),
    },
    {
      key: "unitsSold",
      header: "Unidades",
      align: "right",
      render: (row) => (
        <span className="tabular-nums font-medium text-on-surface">
          {row.unitsSold}
        </span>
      ),
    },
    {
      key: "netSales",
      header: "Ventas netas",
      align: "right",
      render: (row) => (
        <span className="tabular-nums font-medium text-on-surface">
          {formatCurrencyPEN(row.netSales)}
        </span>
      ),
    },
    {
      key: "totalCost",
      header: "Costo total",
      align: "right",
      render: (row) => (
        <span className="tabular-nums text-on-surface-variant">
          {formatCurrencyPEN(row.totalCost)}
        </span>
      ),
    },
    {
      key: "grossProfit",
      header: "Ganancia bruta",
      align: "right",
      render: (row) => (
        <span
          className={`tabular-nums font-bold ${
            row.grossProfit >= 0 ? "text-primary" : "text-error"
          }`}
        >
          {formatCurrencyPEN(row.grossProfit)}
        </span>
      ),
    },
    {
      key: "grossMarginPercentage",
      header: "Margen bruto",
      align: "right",
      render: (row) => (
        <Badge
          variant={
            row.grossProfit < 0
              ? "danger"
              : row.grossMarginPercentage >= 45
              ? "success"
              : row.grossMarginPercentage >= 20
              ? "info"
              : "warning"
          }
          size="sm"
        >
          {formatPercent(row.grossMarginPercentage)}
        </Badge>
      ),
    },
    {
      key: "markupPercentage",
      header: "Retorno s/costo",
      align: "right",
      render: (row) => (
        <span className="tabular-nums font-semibold text-on-surface">
          {formatPercent(row.markupPercentage)}
        </span>
      ),
    },
  ];

  return (
    <section
      aria-label="Rentabilidad y márgenes por producto"
      className="space-y-4"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-on-surface">
            Rentabilidad y Margen por Producto — {periodLabel}
          </h2>
          <p className="text-xs text-on-surface-variant mt-0.5">
            Calculado únicamente sobre las unidades vendidas: Ventas netas (sin
            IGV) menos el costo unitario registrado en cada pedido.
          </p>
        </div>

        <div className="w-full sm:w-64">
          <label htmlFor="product-margin-search" className="sr-only">
            Buscar producto en reporte de márgenes
          </label>
          <div className="relative">
            <Icon
              name="search"
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none"
            />
            <input
              id="product-margin-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar producto..."
              className="w-full min-h-[38px] rounded-xl border border-outline-variant bg-surface-card pl-9 pr-3 py-1.5 text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none focus:border-primary"
            />
          </div>
        </div>
      </div>

      {isError && (
        <Alert variant="danger">
          {errorMessage ||
            "No pudimos cargar los márgenes por producto del restaurante."}
        </Alert>
      )}

      {/* Gráfico comparativo Top 8 productos */}
      {!isError && (isLoading || topProducts.length > 0) && (
        <figure
          aria-labelledby={chartTitleId}
          className="rounded-2xl border border-outline-variant/70 bg-surface-card p-5 shadow-level-1 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3
                id={chartTitleId}
                className="text-sm font-bold text-on-surface"
              >
                Top {topProducts.length} productos por ganancia bruta
              </h3>
              <figcaption className="text-xs text-on-surface-variant">
                Comparativa entre Ventas Netas (barra superior) y Ganancia Bruta
                (barra inferior).
              </figcaption>
            </div>
            <div className="flex items-center gap-4 text-xs text-on-surface-variant">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#006c49]" />
                Ganancia Bruta
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#bbcabf]" />
                Ventas Netas
              </span>
            </div>
          </div>

          {isLoading ? (
            <div className="h-44 rounded-xl bg-surface-container-low animate-pulse" />
          ) : (
            <div className="space-y-3">
              {topProducts.map((item, idx) => {
                const salesPct = Math.max(
                  3,
                  (item.netSales / maxGrossProfit) * 100
                );
                const profitPct = Math.max(
                  3,
                  (Math.max(0, item.grossProfit) / maxGrossProfit) * 100
                );
                return (
                  <div
                    key={item.productId ?? `${item.productName}-${idx}`}
                    className="space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-on-surface truncate">
                        {item.productName}{" "}
                        <span className="text-on-surface-variant font-normal">
                          ({item.unitsSold} und.)
                        </span>
                      </span>
                      <div className="flex items-center gap-3 tabular-nums">
                        <span className="text-on-surface-variant">
                          Ventas: {formatCurrencyPEN(item.netSales)}
                        </span>
                        <span
                          className={`font-bold ${
                            item.grossProfit >= 0
                              ? "text-primary"
                              : "text-error"
                          }`}
                        >
                          Ganancia: {formatCurrencyPEN(item.grossProfit)}
                        </span>
                        <span className="text-on-surface font-semibold">
                          Margen {formatPercent(item.grossMarginPercentage)}
                        </span>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="h-2 w-full rounded-full bg-surface-container-low overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#bbcabf]"
                          style={{ width: `${salesPct}%` }}
                        />
                      </div>
                      <div className="h-2 w-full rounded-full bg-surface-container-low overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            item.grossProfit >= 0
                              ? "bg-[#006c49]"
                              : "bg-[#ba1a1a]"
                          }`}
                          style={{ width: `${profitPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </figure>
      )}

      {/* Tabla completa de márgenes por producto */}
      <DataTable
        caption={`Rentabilidad detallada por producto (${periodLabel})`}
        columns={columns}
        data={filteredRows}
        keyExtractor={(row, idx) => row.productId ?? `${row.productName}-${idx}`}
        isLoading={isLoading}
        emptyTitle="Sin ventas por producto en este periodo"
        emptyDescription="Cuando existan pedidos contabilizados en el rango seleccionado verás el margen y rentabilidad de cada plato."
        emptyIcon="restaurant_menu"
      />
    </section>
  );
}
