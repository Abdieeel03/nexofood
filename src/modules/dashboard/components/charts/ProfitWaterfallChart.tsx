"use client";

import React, { useId, useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { formatCurrencyPEN } from "@/lib/format";
import type { FinancialSummaryResponse } from "@/schemas/analytics.schema";

export interface ProfitWaterfallChartProps {
  summary: FinancialSummaryResponse | undefined;
  periodLabel: string;
  isLoading?: boolean;
}

interface WaterfallStep {
  key: string;
  label: string;
  shortLabel: string;
  delta: number;
  start: number;
  end: number;
  kind: "total" | "deduction" | "subtotal" | "final";
}

function buildWaterfallSteps(summary: FinancialSummaryResponse): WaterfallStep[] {
  const otherExpenses =
    summary.nonOperatingExpenses + summary.incomeTaxExpenses;

  return [
    {
      key: "grossSalesWithTax",
      label: "Ventas Brutas (con IGV)",
      shortLabel: "Brutas",
      delta: summary.grossSalesWithTax,
      start: 0,
      end: summary.grossSalesWithTax,
      kind: "total",
    },
    {
      key: "taxCollected",
      label: "Menos IGV recaudado",
      shortLabel: "-IGV",
      delta: -summary.taxCollected,
      start: summary.grossSalesWithTax,
      end: summary.netSales,
      kind: "deduction",
    },
    {
      key: "netSales",
      label: "Ventas Netas (sin IGV)",
      shortLabel: "Netas",
      delta: summary.netSales,
      start: 0,
      end: summary.netSales,
      kind: "subtotal",
    },
    {
      key: "cogs",
      label: "Menos Costo de Ventas (COGS)",
      shortLabel: "-COGS",
      delta: -summary.costOfGoodsSold,
      start: summary.netSales,
      end: summary.grossProfit,
      kind: "deduction",
    },
    {
      key: "grossProfit",
      label: "Ganancia Bruta",
      shortLabel: "G. Bruta",
      delta: summary.grossProfit,
      start: 0,
      end: summary.grossProfit,
      kind: "subtotal",
    },
    {
      key: "operatingExpenses",
      label: "Menos Gastos Operativos",
      shortLabel: "-G. Oper.",
      delta: -summary.operatingExpenses,
      start: summary.grossProfit,
      end: summary.operatingProfit,
      kind: "deduction",
    },
    {
      key: "operatingProfit",
      label: "Ganancia Operativa",
      shortLabel: "G. Oper.",
      delta: summary.operatingProfit,
      start: 0,
      end: summary.operatingProfit,
      kind: "subtotal",
    },
    {
      key: "otherExpenses",
      label: "Menos No Operativos e Imp. Renta",
      shortLabel: "-Otros/IR",
      delta: -otherExpenses,
      start: summary.operatingProfit,
      end: summary.netProfit,
      kind: "deduction",
    },
    {
      key: "netProfit",
      label: "Ganancia Neta Final",
      shortLabel: "G. Neta",
      delta: summary.netProfit,
      start: 0,
      end: summary.netProfit,
      kind: "final",
    },
  ];
}

function getStepColor(step: WaterfallStep): string {
  if (step.kind === "total") return "#005236";
  if (step.kind === "subtotal") return "#006c49";
  if (step.kind === "final") return step.end >= 0 ? "#10b981" : "#ba1a1a";
  return "#c2410c";
}

export function ProfitWaterfallChart({
  summary,
  periodLabel,
  isLoading = false,
}: ProfitWaterfallChartProps) {
  const titleId = useId();
  const descId = useId();
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  const steps = useMemo(
    () => (summary ? buildWaterfallSteps(summary) : []),
    [summary]
  );

  const { minVal, maxVal } = useMemo(() => {
    if (steps.length === 0) return { minVal: 0, maxVal: 100 };
    const all = [0];
    for (const s of steps) {
      all.push(s.start, s.end);
    }
    const min = Math.min(...all);
    const max = Math.max(...all, 100);
    return { minVal: min, maxVal: max * 1.08 };
  }, [steps]);

  const svgWidth = 820;
  const svgHeight = 300;
  const padLeft = 64;
  const padRight = 20;
  const padTop = 24;
  const padBottom = 42;
  const plotWidth = svgWidth - padLeft - padRight;
  const plotHeight = svgHeight - padTop - padBottom;

  const yScale = (val: number) => {
    const span = maxVal - minVal || 1;
    return padTop + ((maxVal - val) / span) * plotHeight;
  };

  const zeroY = yScale(0);
  const slotWidth = steps.length > 0 ? plotWidth / steps.length : plotWidth;
  const barWidth = Math.min(46, Math.max(24, slotWidth * 0.56));
  const activeStep = activeIdx !== null ? steps[activeIdx] ?? null : null;

  return (
    <figure className="rounded-2xl border border-outline-variant/70 bg-surface-card p-5 shadow-level-1 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-on-surface">
            Estado de Resultados en Cascada (P&amp;L) — {periodLabel}
          </h3>
          <figcaption
            id={descId}
            className="text-xs text-on-surface-variant mt-0.5 leading-relaxed"
          >
            Desglose paso a paso desde Ventas Brutas con IGV hasta la Ganancia
            Neta final.
          </figcaption>
        </div>

        <button
          type="button"
          aria-expanded={showTable}
          onClick={() => setShowTable((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-container-low/60 px-3 py-1.5 text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
        >
          <Icon name={showTable ? "bar_chart" : "table_chart"} size={16} />
          <span>{showTable ? "Ocultar tabla" : "Ver tabla P&L"}</span>
        </button>
      </div>

      <div
        aria-live="polite"
        className="min-h-[36px] rounded-xl bg-surface-container-low/70 border border-outline-variant/50 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
      >
        {activeStep ? (
          <>
            <span className="font-bold text-on-surface">
              {activeStep.label}
            </span>
            <div className="flex items-center gap-4 tabular-nums">
              <span
                className={`font-bold ${
                  activeStep.delta < 0 ? "text-secondary" : "text-primary"
                }`}
              >
                Variación: {formatCurrencyPEN(activeStep.delta)}
              </span>
              <span className="font-semibold text-on-surface">
                Saldo resultante: {formatCurrencyPEN(activeStep.end)}
              </span>
            </div>
          </>
        ) : (
          <span className="text-on-surface-variant">
            Selecciona o pasa el cursor sobre cada bloque para ver cómo impacta
            en la utilidad final.
          </span>
        )}
      </div>

      {isLoading ? (
        <div
          className="h-[260px] rounded-xl bg-surface-container-low animate-pulse"
          aria-busy="true"
        />
      ) : !summary ? (
        <div className="py-10 text-center text-sm text-on-surface-variant">
          Sin datos financieros disponibles para construir la cascada.
        </div>
      ) : (
        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            role="img"
            aria-labelledby={titleId}
            aria-describedby={descId}
            className="w-full min-w-[600px] h-auto select-none"
          >
            <title id={titleId}>
              Cascada de resultados financieros de {periodLabel}
            </title>

            {/* Línea base cero */}
            <line
              x1={padLeft}
              y1={zeroY}
              x2={svgWidth - padRight}
              y2={zeroY}
              stroke="#6c7a71"
              strokeWidth={1.5}
            />
            <text
              x={padLeft - 8}
              y={zeroY + 4}
              textAnchor="end"
              fontSize="11"
              fill="#3c4a42"
            >
              S/ 0
            </text>

            {/* Líneas conectoras */}
            {steps.map((step, idx) => {
              if (idx === steps.length - 1) return null;
              const next = steps[idx + 1];
              const x1 = padLeft + idx * slotWidth + slotWidth / 2 + barWidth / 2;
              const x2 =
                padLeft + (idx + 1) * slotWidth + slotWidth / 2 - barWidth / 2;
              const connectVal = next.kind === "deduction" ? step.end : next.end;
              const cy = yScale(connectVal);
              return (
                <line
                  key={`conn-${step.key}`}
                  x1={x1}
                  y1={cy}
                  x2={x2}
                  y2={cy}
                  stroke="#bbcabf"
                  strokeWidth={1.2}
                  strokeDasharray="3 3"
                />
              );
            })}

            {/* Bloques de cascada */}
            {steps.map((step, idx) => {
              const centerX = padLeft + idx * slotWidth + slotWidth / 2;
              const bx = centerX - barWidth / 2;
              const yStart = yScale(step.start);
              const yEnd = yScale(step.end);
              const topY = Math.min(yStart, yEnd);
              const height = Math.max(4, Math.abs(yEnd - yStart));
              const color = getStepColor(step);
              const isFocused = activeIdx === idx;

              return (
                <g
                  key={step.key}
                  tabIndex={0}
                  role="button"
                  aria-label={`${step.label}: ${formatCurrencyPEN(step.delta)}`}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onMouseLeave={() => setActiveIdx(null)}
                  onFocus={() => setActiveIdx(idx)}
                  onBlur={() => setActiveIdx(null)}
                  className="cursor-pointer focus:outline-none"
                >
                  <rect
                    x={bx}
                    y={topY}
                    width={barWidth}
                    height={height}
                    rx={4}
                    fill={color}
                    opacity={isFocused ? 1 : 0.9}
                    stroke={isFocused ? "#161d19" : "transparent"}
                    strokeWidth={isFocused ? 1.5 : 0}
                  />

                  <text
                    x={centerX}
                    y={Math.max(13, topY - 6)}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="700"
                    fill="#161d19"
                    className="tabular-nums"
                  >
                    {step.delta < 0
                      ? `-${Math.abs(step.delta).toFixed(0)}`
                      : step.delta.toFixed(0)}
                  </text>

                  <text
                    x={centerX}
                    y={svgHeight - 14}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight={isFocused ? "700" : "500"}
                    fill={isFocused ? "#006c49" : "#3c4a42"}
                  >
                    {step.shortLabel}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {showTable && steps.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-outline-variant/60">
          <table className="w-full text-xs text-left border-collapse">
            <caption className="sr-only">
              Estado de resultados P&amp;L de {periodLabel}
            </caption>
            <thead>
              <tr className="bg-surface-container-low border-b border-outline-variant/60 text-on-surface-variant uppercase tracking-wider">
                <th scope="col" className="px-3 py-2.5 font-bold">
                  Concepto contable
                </th>
                <th scope="col" className="px-3 py-2.5 font-bold text-right">
                  Impacto / Monto
                </th>
                <th scope="col" className="px-3 py-2.5 font-bold text-right">
                  Saldo acumulado
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/40">
              {steps.map((s) => (
                <tr key={s.key} className="hover:bg-surface-container-low/40">
                  <th
                    scope="row"
                    className={`px-3 py-2 ${
                      s.kind === "deduction"
                        ? "font-medium text-on-surface-variant pl-6"
                        : "font-bold text-on-surface"
                    }`}
                  >
                    {s.label}
                  </th>
                  <td
                    className={`px-3 py-2 text-right tabular-nums font-semibold ${
                      s.delta < 0 ? "text-secondary" : "text-on-surface"
                    }`}
                  >
                    {formatCurrencyPEN(s.delta)}
                  </td>
                  <td
                    className={`px-3 py-2 text-right tabular-nums font-bold ${
                      s.end >= 0 ? "text-primary" : "text-error"
                    }`}
                  >
                    {formatCurrencyPEN(s.end)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </figure>
  );
}
