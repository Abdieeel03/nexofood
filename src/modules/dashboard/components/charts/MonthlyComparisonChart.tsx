"use client";

import React, { useId, useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { formatCurrencyPEN } from "@/lib/format";
import { formatPercent } from "../../utils/date-ranges";

export interface ComparisonChartPoint {
  key: string;
  label: string;
  shortLabel: string;
  netSales: number;
  costsAndExpenses: number;
  netProfit: number;
  grossProfit?: number;
  totalOrders?: number;
  netMarginPercentage?: number;
  compareNetSales?: number;
  compareNetProfit?: number;
  compareLabel?: string;
}

export interface MonthlyComparisonChartProps {
  title: string;
  caption: string;
  points: ComparisonChartPoint[];
  showYoYComparison?: boolean;
  yoYLabel?: string;
  compact?: boolean;
  isLoading?: boolean;
  headerAction?: React.ReactNode;
}

function buildAxisTicks(minVal: number, maxVal: number): number[] {
  const safeMax = maxVal <= 0 ? 100 : maxVal;
  const safeMin = minVal < 0 ? minVal : 0;
  const range = safeMax - safeMin;
  const rawStep = range / 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep || 1)));
  const niceNorm = rawStep / magnitude;
  const niceFactor =
    niceNorm <= 1 ? 1 : niceNorm <= 2 ? 2 : niceNorm <= 5 ? 5 : 10;
  const step = niceFactor * magnitude;

  const ticks: number[] = [];
  const startTick = safeMin < 0 ? Math.floor(safeMin / step) * step : 0;
  const endTick = Math.ceil(safeMax / step) * step;

  for (let v = startTick; v <= endTick + step * 0.01; v += step) {
    ticks.push(Math.round(v * 100) / 100);
  }
  return ticks.length >= 2 ? ticks : [0, 100];
}

function formatCompactCurrency(val: number): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? "-" : "";
  if (abs >= 1_000_000) return `${sign}S/ ${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}S/ ${(abs / 1_000).toFixed(1)}k`;
  return `${sign}S/ ${abs.toFixed(0)}`;
}

export function MonthlyComparisonChart({
  title,
  caption,
  points,
  showYoYComparison = false,
  yoYLabel = "Año anterior",
  compact = false,
  isLoading = false,
  headerAction,
}: MonthlyComparisonChartProps) {
  const titleId = useId();
  const descId = useId();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  const [showSales, setShowSales] = useState(true);
  const [showCosts, setShowCosts] = useState(true);
  const [showNetProfit, setShowNetProfit] = useState(true);
  const [showCompare, setShowCompare] = useState(true);

  const hasCompareData =
    showYoYComparison &&
    points.some((p) => p.compareNetSales !== undefined);

  const { ticks, minAxis, maxAxis } = useMemo(() => {
    const values: number[] = [0];
    for (const p of points) {
      if (showSales) values.push(p.netSales);
      if (showCosts) values.push(p.costsAndExpenses);
      if (showNetProfit) values.push(p.netProfit);
      if (hasCompareData && showCompare && p.compareNetSales !== undefined) {
        values.push(p.compareNetSales);
      }
    }
    const minV = Math.min(...values);
    const maxV = Math.max(...values);
    const computedTicks = buildAxisTicks(minV, maxV);
    return {
      ticks: computedTicks,
      minAxis: computedTicks[0] ?? 0,
      maxAxis: computedTicks[computedTicks.length - 1] ?? 100,
    };
  }, [points, showSales, showCosts, showNetProfit, hasCompareData, showCompare]);

  const svgWidth = 820;
  const svgHeight = compact ? 250 : 320;
  const padLeft = 68;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 40;
  const plotWidth = svgWidth - padLeft - padRight;
  const plotHeight = svgHeight - padTop - padBottom;

  const yScale = (value: number): number => {
    const span = maxAxis - minAxis || 1;
    return padTop + ((maxAxis - value) / span) * plotHeight;
  };

  const zeroY = yScale(0);
  const slotWidth = points.length > 0 ? plotWidth / points.length : plotWidth;
  const barWidth = Math.min(22, Math.max(8, slotWidth * 0.24));

  const profitLinePoints = useMemo(() => {
    if (!showNetProfit || points.length === 0) return "";
    return points
      .map((p, idx) => {
        const cx = padLeft + idx * slotWidth + slotWidth / 2;
        const cy = yScale(p.netProfit);
        return `${cx.toFixed(1)},${cy.toFixed(1)}`;
      })
      .join(" ");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points, showNetProfit, slotWidth, minAxis, maxAxis]);

  const activePoint =
    activeIndex !== null && points[activeIndex] ? points[activeIndex] : null;

  return (
    <figure className="rounded-2xl border border-outline-variant/70 bg-surface-card p-5 shadow-level-1 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-on-surface">{title}</h3>
          <figcaption
            id={descId}
            className="text-xs text-on-surface-variant mt-0.5 leading-relaxed"
          >
            {caption}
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
            <span>{showTable ? "Ocultar tabla" : "Ver tabla de datos"}</span>
          </button>
          {headerAction}
        </div>
      </div>

      {/* Controles de series */}
      <div
        className="flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Series visibles en el gráfico"
      >
        <button
          type="button"
          aria-pressed={showSales}
          onClick={() => setShowSales((v) => !v)}
          className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
            showSales
              ? "border-primary/40 bg-mint-subtle text-on-primary-fixed"
              : "border-outline-variant bg-surface-card text-on-surface-variant opacity-65"
          }`}
        >
          <span
            className="h-2.5 w-2.5 rounded-xs bg-[#006c49]"
            aria-hidden="true"
          />
          <span>Ventas Netas (sin IGV)</span>
        </button>

        <button
          type="button"
          aria-pressed={showCosts}
          onClick={() => setShowCosts((v) => !v)}
          className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
            showCosts
              ? "border-secondary/40 bg-tangerine-subtle text-on-secondary-fixed"
              : "border-outline-variant bg-surface-card text-on-surface-variant opacity-65"
          }`}
        >
          <span
            className="h-2.5 w-2.5 rounded-xs bg-[#c2410c]"
            aria-hidden="true"
          />
          <span>Costos + Gastos</span>
        </button>

        <button
          type="button"
          aria-pressed={showNetProfit}
          onClick={() => setShowNetProfit((v) => !v)}
          className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
            showNetProfit
              ? "border-on-surface/40 bg-surface-container text-on-surface"
              : "border-outline-variant bg-surface-card text-on-surface-variant opacity-65"
          }`}
        >
          <span
            className="h-2.5 w-2.5 rounded-full bg-[#0f172a]"
            aria-hidden="true"
          />
          <span>Ganancia Neta</span>
        </button>

        {hasCompareData && (
          <button
            type="button"
            aria-pressed={showCompare}
            onClick={() => setShowCompare((v) => !v)}
            className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
              showCompare
                ? "border-outline bg-surface-container-high text-on-surface"
                : "border-outline-variant bg-surface-card text-on-surface-variant opacity-65"
            }`}
          >
            <span
              className="h-2.5 w-2.5 rounded-xs bg-[#64748b]"
              aria-hidden="true"
            />
            <span>Ventas {yoYLabel}</span>
          </button>
        )}
      </div>

      {/* Panel de lectura al pasar el mouse o enfocar con teclado */}
      <div
        aria-live="polite"
        className="min-h-[36px] rounded-xl bg-surface-container-low/70 border border-outline-variant/50 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
      >
        {activePoint ? (
          <>
            <span className="font-bold text-on-surface">
              {activePoint.label}
            </span>
            <div className="flex flex-wrap items-center gap-4 tabular-nums">
              <span className="text-primary font-semibold">
                Ventas Netas: {formatCurrencyPEN(activePoint.netSales)}
              </span>
              <span className="text-secondary font-semibold">
                Costos + Gastos:{" "}
                {formatCurrencyPEN(activePoint.costsAndExpenses)}
              </span>
              <span
                className={`font-bold ${
                  activePoint.netProfit >= 0 ? "text-on-surface" : "text-error"
                }`}
              >
                Ganancia Neta: {formatCurrencyPEN(activePoint.netProfit)}
              </span>
              {hasCompareData &&
                activePoint.compareNetSales !== undefined && (
                  <span className="text-on-surface-variant font-semibold">
                    {activePoint.compareLabel ?? yoYLabel}:{" "}
                    {formatCurrencyPEN(activePoint.compareNetSales)}
                  </span>
                )}
            </div>
          </>
        ) : (
          <span className="text-on-surface-variant">
            Pasa el cursor o navega con Tab sobre cada periodo para inspeccionar
            los montos exactos.
          </span>
        )}
      </div>

      {isLoading ? (
        <div
          className="h-[240px] rounded-xl bg-surface-container-low animate-pulse"
          aria-busy="true"
          aria-label="Cargando gráfico comparativo"
        />
      ) : points.length === 0 ? (
        <div className="py-10 text-center text-sm text-on-surface-variant">
          No hay datos suficientes para graficar en el rango seleccionado.
        </div>
      ) : (
        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            role="img"
            aria-labelledby={titleId}
            aria-describedby={descId}
            className="w-full min-w-[560px] h-auto select-none"
          >
            <title id={titleId}>{title}</title>

            {/* Rejilla horizontal */}
            {ticks.map((tick) => {
              const y = yScale(tick);
              const isZero = Math.abs(tick) < 0.001;
              return (
                <g key={tick}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={svgWidth - padRight}
                    y2={y}
                    stroke={isZero ? "#6c7a71" : "#e3eae3"}
                    strokeWidth={isZero ? 1.5 : 1}
                    strokeDasharray={isZero ? undefined : "3 3"}
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="11"
                    fill="#3c4a42"
                    className="tabular-nums"
                  >
                    {formatCompactCurrency(tick)}
                  </text>
                </g>
              );
            })}

            {/* Grupos de barras por periodo */}
            {points.map((point, idx) => {
              const slotX = padLeft + idx * slotWidth;
              const centerX = slotX + slotWidth / 2;
              const isFocused = activeIndex === idx;

              // Calcular barras visibles dentro del slot
              const activeBars: Array<{
                key: string;
                val: number;
                color: string;
              }> = [];

              if (
                hasCompareData &&
                showCompare &&
                point.compareNetSales !== undefined
              ) {
                activeBars.push({
                  key: "compare",
                  val: point.compareNetSales,
                  color: "#94a3b8",
                });
              }
              if (showSales) {
                activeBars.push({
                  key: "sales",
                  val: point.netSales,
                  color: "#006c49",
                });
              }
              if (showCosts) {
                activeBars.push({
                  key: "costs",
                  val: point.costsAndExpenses,
                  color: "#c2410c",
                });
              }

              const gap = 3;
              const totalBarsWidth =
                activeBars.length * barWidth +
                Math.max(0, activeBars.length - 1) * gap;
              const startBarX = centerX - totalBarsWidth / 2;

              const ariaDesc = `${point.label}: Ventas netas ${formatCurrencyPEN(
                point.netSales
              )}, Costos y gastos ${formatCurrencyPEN(
                point.costsAndExpenses
              )}, Ganancia neta ${formatCurrencyPEN(point.netProfit)}`;

              return (
                <g
                  key={point.key}
                  tabIndex={0}
                  role="button"
                  aria-label={ariaDesc}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onMouseLeave={() => setActiveIndex(null)}
                  onFocus={() => setActiveIndex(idx)}
                  onBlur={() => setActiveIndex(null)}
                  className="cursor-pointer focus:outline-none"
                >
                  {/* Fondo resaltado al seleccionar */}
                  <rect
                    x={slotX + 2}
                    y={padTop}
                    width={Math.max(0, slotWidth - 4)}
                    height={plotHeight}
                    rx={6}
                    fill={isFocused ? "#eef6ee" : "transparent"}
                    stroke={isFocused ? "#006c49" : "transparent"}
                    strokeWidth={isFocused ? 1 : 0}
                  />

                  {activeBars.map((bar, bIdx) => {
                    const bx = startBarX + bIdx * (barWidth + gap);
                    const yVal = yScale(bar.val);
                    const barTop = Math.min(zeroY, yVal);
                    const barH = Math.max(2, Math.abs(zeroY - yVal));
                    return (
                      <rect
                        key={bar.key}
                        x={bx}
                        y={barTop}
                        width={barWidth}
                        height={barH}
                        rx={3}
                        fill={bar.color}
                        opacity={isFocused ? 1 : 0.92}
                      />
                    );
                  })}

                  <text
                    x={centerX}
                    y={svgHeight - 14}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight={isFocused ? "700" : "500"}
                    fill={isFocused ? "#006c49" : "#3c4a42"}
                  >
                    {point.shortLabel}
                  </text>
                </g>
              );
            })}

            {/* Línea de Ganancia Neta */}
            {showNetProfit && points.length > 0 && (
              <g className="pointer-events-none">
                {points.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#0f172a"
                    strokeWidth={2.5}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    points={profitLinePoints}
                  />
                )}
                {points.map((point, idx) => {
                  const cx = padLeft + idx * slotWidth + slotWidth / 2;
                  const cy = yScale(point.netProfit);
                  const isFocused = activeIndex === idx;
                  return (
                    <circle
                      key={point.key}
                      cx={cx}
                      cy={cy}
                      r={isFocused ? 6 : 4.5}
                      fill={point.netProfit >= 0 ? "#10b981" : "#ba1a1a"}
                      stroke="#0f172a"
                      strokeWidth={2}
                    />
                  );
                })}
              </g>
            )}
          </svg>
        </div>
      )}

      {/* Tabla semántica alternativa para accesibilidad e inspección detallada */}
      {showTable && points.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-outline-variant/60">
          <table className="w-full text-xs text-left border-collapse">
            <caption className="sr-only">
              Tabla de datos: {title}
            </caption>
            <thead>
              <tr className="bg-surface-container-low border-b border-outline-variant/60 text-on-surface-variant uppercase tracking-wider">
                <th scope="col" className="px-3 py-2.5 font-bold">
                  Periodo
                </th>
                <th scope="col" className="px-3 py-2.5 font-bold text-right">
                  Ventas Netas
                </th>
                <th scope="col" className="px-3 py-2.5 font-bold text-right">
                  Costos + Gastos
                </th>
                <th scope="col" className="px-3 py-2.5 font-bold text-right">
                  Ganancia Neta
                </th>
                {hasCompareData && (
                  <th scope="col" className="px-3 py-2.5 font-bold text-right">
                    Ventas {yoYLabel}
                  </th>
                )}
                <th scope="col" className="px-3 py-2.5 font-bold text-right">
                  Margen Neto
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/40">
              {points.map((p) => (
                <tr key={p.key} className="hover:bg-surface-container-low/40">
                  <th scope="row" className="px-3 py-2 font-semibold text-on-surface">
                    {p.label}
                  </th>
                  <td className="px-3 py-2 text-right tabular-nums font-medium text-on-surface">
                    {formatCurrencyPEN(p.netSales)}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-on-surface-variant">
                    {formatCurrencyPEN(p.costsAndExpenses)}
                  </td>
                  <td
                    className={`px-3 py-2 text-right tabular-nums font-bold ${
                      p.netProfit >= 0 ? "text-primary" : "text-error"
                    }`}
                  >
                    {formatCurrencyPEN(p.netProfit)}
                  </td>
                  {hasCompareData && (
                    <td className="px-3 py-2 text-right tabular-nums text-on-surface-variant">
                      {p.compareNetSales !== undefined
                        ? formatCurrencyPEN(p.compareNetSales)
                        : "—"}
                    </td>
                  )}
                  <td className="px-3 py-2 text-right tabular-nums text-on-surface-variant">
                    {formatPercent(p.netMarginPercentage)}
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
