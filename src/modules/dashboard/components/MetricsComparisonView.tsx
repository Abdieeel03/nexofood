"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Icon } from "@/components/ui/Icon";
import { getApiErrorMessage } from "@/lib/api-client";
import { formatCurrencyPEN, formatDate } from "@/lib/format";
import { canViewDashboard, getDefaultRoleHomePath } from "@/lib/permissions";
import { useSessionTenant } from "@/modules/app/components/SessionTenantProvider";
import type { FinancialSummaryResponse } from "@/schemas/analytics.schema";
import {
  useFinancialSummaryBatchQueries,
  useFinancialSummaryQuery,
  useProductMarginsQuery,
} from "../queries/use-analytics-queries";
import {
  calculateDeltaPercent,
  formatPercent,
  getPresetComparisonRanges,
  getYearMonthsRanges,
  getYearRange,
} from "../utils/date-ranges";
import { ExpenseBreakdownChart } from "./charts/ExpenseBreakdownChart";
import {
  MonthlyComparisonChart,
  type ComparisonChartPoint,
} from "./charts/MonthlyComparisonChart";
import { ProductMarginsSection } from "./charts/ProductMarginsSection";
import { ProfitWaterfallChart } from "./charts/ProfitWaterfallChart";
import { OwnerDashboardTabs } from "./OwnerDashboardTabs";
import {
  OwnerRestrictedFallback,
  RedirectingNotice,
  TenantSelectorFallback,
} from "./OwnerGuardState";

type ComparisonMode = "monthly" | "annual" | "custom";
type CustomPreset =
  | "this_month_vs_prev"
  | "this_year_vs_prev"
  | "last_30_vs_prev_30";

interface ComparativeKpiItem {
  key: string;
  label: string;
  formattedValue: string;
  subtext: string;
  deltaBadge: string | null;
  deltaTone: "success" | "danger" | "neutral";
}

function getTotalExpenses(s: FinancialSummaryResponse | undefined): number {
  if (!s) return 0;
  return s.operatingExpenses + s.nonOperatingExpenses + s.incomeTaxExpenses;
}

function formatDeltaBadge(
  current: number,
  previous: number,
  isPercentagePoints = false
): { text: string | null; tone: "success" | "danger" | "neutral" } {
  if (isPercentagePoints) {
    const diff = current - previous;
    if (!Number.isFinite(diff)) return { text: null, tone: "neutral" };
    const sign = diff > 0 ? "+" : "";
    return {
      text: `${sign}${diff.toFixed(1)} pp`,
      tone: diff > 0 ? "success" : diff < 0 ? "danger" : "neutral",
    };
  }
  const pct = calculateDeltaPercent(current, previous);
  if (pct === null) {
    return current > 0
      ? { text: "Nuevo", tone: "success" }
      : { text: null, tone: "neutral" };
  }
  const sign = pct > 0 ? "+" : "";
  return {
    text: `${sign}${pct.toFixed(1)}%`,
    tone: pct > 0 ? "success" : pct < 0 ? "danger" : "neutral",
  };
}

export function MetricsComparisonView() {
  const router = useRouter();
  const { user, activeTenant, activeRole, systemRole, switchTenant } =
    useSessionTenant();

  const shouldRedirectToOnboarding =
    systemRole === "USER" &&
    !activeTenant &&
    user.staffMemberships.length === 0;

  const isOwner = Boolean(
    activeTenant &&
      (activeRole === "OWNER" ||
        activeTenant.ownerId === user.id ||
        systemRole === "SUPERADMIN")
  );
  const canView = canViewDashboard(
    activeRole,
    systemRole,
    activeTenant?.ownerId,
    user.id
  );
  const hasOwnerAccess = isOwner && canView;
  const roleHomePath = getDefaultRoleHomePath(activeRole, systemRole);
  const shouldRedirectToRoleHome = Boolean(
    activeTenant && !hasOwnerAccess && roleHomePath !== "/dashboard"
  );

  useEffect(() => {
    if (shouldRedirectToOnboarding) {
      router.replace("/onboarding");
      return;
    }
    if (shouldRedirectToRoleHome) {
      router.replace(roleHomePath);
    }
  }, [
    shouldRedirectToOnboarding,
    shouldRedirectToRoleHome,
    roleHomePath,
    router,
  ]);

  const now = useMemo(() => new Date(), []);
  const currentYear = now.getFullYear();
  const currentMonthIdx = now.getMonth();

  const [mode, setMode] = useState<ComparisonMode>("monthly");
  const [paidOnly, setPaidOnly] = useState(true);

  // Estado Modo 1: Mensual
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [compareYoY, setCompareYoY] = useState<boolean>(true);

  // Estado Modo 2: Anual
  const fourYears = useMemo(
    () => [currentYear - 3, currentYear - 2, currentYear - 1, currentYear],
    [currentYear]
  );
  const [selectedAnnualYear, setSelectedAnnualYear] =
    useState<number>(currentYear);

  // Estado Modo 3: Periodo A vs Periodo B
  const initialPresets = useMemo(
    () => getPresetComparisonRanges("this_month_vs_prev"),
    []
  );
  const [activePreset, setActivePreset] = useState<CustomPreset | "custom">(
    "this_month_vs_prev"
  );
  const [periodAFrom, setPeriodAFrom] = useState(
    initialPresets.periodA.fromDate
  );
  const [periodATo, setPeriodATo] = useState(initialPresets.periodA.toDate);
  const [periodBFrom, setPeriodBFrom] = useState(
    initialPresets.periodB.fromDate
  );
  const [periodBTo, setPeriodBTo] = useState(initialPresets.periodB.toDate);

  const tenantId = activeTenant?.id ?? "";

  // Rangos por modo
  const selectedYearMonths = useMemo(
    () => getYearMonthsRanges(selectedYear),
    [selectedYear]
  );
  const prevYearMonths = useMemo(
    () => getYearMonthsRanges(selectedYear - 1),
    [selectedYear]
  );
  const fourYearRanges = useMemo(
    () => fourYears.map((y) => getYearRange(y)),
    [fourYears]
  );

  // Queries Modo Mensual
  const monthlyQueries = useFinancialSummaryBatchQueries(
    tenantId,
    selectedYearMonths,
    paidOnly,
    hasOwnerAccess && mode === "monthly"
  );
  const prevYearMonthlyQueries = useFinancialSummaryBatchQueries(
    tenantId,
    prevYearMonths,
    paidOnly,
    hasOwnerAccess && mode === "monthly" && compareYoY
  );
  const selectedYearFullQuery = useFinancialSummaryQuery(
    tenantId,
    {
      fromDate: `${selectedYear}-01-01`,
      toDate: `${selectedYear}-12-31`,
      paidOnly,
    },
    hasOwnerAccess && mode === "monthly"
  );
  const prevYearFullQuery = useFinancialSummaryQuery(
    tenantId,
    {
      fromDate: `${selectedYear - 1}-01-01`,
      toDate: `${selectedYear - 1}-12-31`,
      paidOnly,
    },
    hasOwnerAccess && mode === "monthly" && compareYoY
  );

  // Queries Modo Anual
  const annualQueries = useFinancialSummaryBatchQueries(
    tenantId,
    fourYearRanges,
    paidOnly,
    hasOwnerAccess && mode === "annual"
  );

  // Queries Modo Periodo A vs B
  const isCustomRangeValid =
    Boolean(periodAFrom && periodATo && periodAFrom <= periodATo) &&
    Boolean(periodBFrom && periodBTo && periodBFrom <= periodBTo);

  const periodAQuery = useFinancialSummaryQuery(
    tenantId,
    { fromDate: periodAFrom, toDate: periodATo, paidOnly },
    hasOwnerAccess && mode === "custom" && isCustomRangeValid
  );
  const periodBQuery = useFinancialSummaryQuery(
    tenantId,
    { fromDate: periodBFrom, toDate: periodBTo, paidOnly },
    hasOwnerAccess && mode === "custom" && isCustomRangeValid
  );

  // Rango activo para Cascada (P&L), Gastos por Categoría y Rentabilidad por Producto
  const detailRange = useMemo<{
    fromDate: string;
    toDate: string;
    label: string;
  }>(() => {
    if (mode === "monthly") {
      return {
        fromDate: `${selectedYear}-01-01`,
        toDate: `${selectedYear}-12-31`,
        label: `Año ${selectedYear}`,
      };
    }
    if (mode === "annual") {
      return {
        fromDate: `${selectedAnnualYear}-01-01`,
        toDate: `${selectedAnnualYear}-12-31`,
        label: `Año ${selectedAnnualYear}`,
      };
    }
    return {
      fromDate: periodAFrom,
      toDate: periodATo,
      label: `Periodo A (${formatDate(periodAFrom)} – ${formatDate(periodATo)})`,
    };
  }, [mode, selectedYear, selectedAnnualYear, periodAFrom, periodATo]);

  const productMarginsQuery = useProductMarginsQuery(
    tenantId,
    {
      fromDate: detailRange.fromDate,
      toDate: detailRange.toDate,
      paidOnly,
    },
    hasOwnerAccess && (mode !== "custom" || isCustomRangeValid)
  );

  // Summary principal y summary de comparación para tarjetas KPI
  const { primarySummary, referenceSummary, comparisonLabel } = useMemo(() => {
    if (mode === "monthly") {
      if (compareYoY) {
        return {
          primarySummary: selectedYearFullQuery.data,
          referenceSummary: prevYearFullQuery.data,
          comparisonLabel: `vs ${selectedYear - 1}`,
        };
      }
      // Sin YoY: compara mes de referencia dentro del año vs mes anterior
      const targetIdx =
        selectedYear === currentYear ? currentMonthIdx : 11;
      const prevIdx = targetIdx > 0 ? targetIdx - 1 : 0;
      const curMonthSummary = monthlyQueries[targetIdx]?.data;
      const prevMonthSummary =
        targetIdx > 0 ? monthlyQueries[prevIdx]?.data : undefined;
      return {
        primarySummary: selectedYearFullQuery.data,
        referenceSummary:
          curMonthSummary && prevMonthSummary ? undefined : undefined,
        comparisonLabel:
          curMonthSummary && prevMonthSummary && targetIdx > 0
            ? `Acumulado ${selectedYear}`
            : `Acumulado ${selectedYear}`,
      };
    }

    if (mode === "annual") {
      const idx = fourYears.indexOf(selectedAnnualYear);
      const primary = idx >= 0 ? annualQueries[idx]?.data : undefined;
      const ref = idx > 0 ? annualQueries[idx - 1]?.data : undefined;
      return {
        primarySummary: primary,
        referenceSummary: ref,
        comparisonLabel: idx > 0 ? `vs ${fourYears[idx - 1]}` : "Año base",
      };
    }

    return {
      primarySummary: periodAQuery.data,
      referenceSummary: periodBQuery.data,
      comparisonLabel: "vs Periodo B",
    };
  }, [
    mode,
    compareYoY,
    selectedYear,
    currentYear,
    currentMonthIdx,
    selectedYearFullQuery.data,
    prevYearFullQuery.data,
    monthlyQueries,
    fourYears,
    selectedAnnualYear,
    annualQueries,
    periodAQuery.data,
    periodBQuery.data,
  ]);

  const kpiItems = useMemo<ComparativeKpiItem[]>(() => {
    const s = primarySummary;
    const r = referenceSummary;
    const totalExp = getTotalExpenses(s);
    const refExp = getTotalExpenses(r);

    const makeDelta = (
      val: number,
      refVal: number | undefined,
      isPp = false,
      invertColor = false
    ) => {
      if (refVal === undefined) {
        return { text: null as string | null, tone: "neutral" as const };
      }
      const d = formatDeltaBadge(val, refVal, isPp);
      if (!invertColor || !d.text) return d;
      return {
        text: d.text,
        tone:
          d.tone === "success"
            ? ("danger" as const)
            : d.tone === "danger"
            ? ("success" as const)
            : ("neutral" as const),
      };
    };

    const salesDelta = makeDelta(s?.netSales ?? 0, r?.netSales);
    const cogsDelta = makeDelta(
      s?.costOfGoodsSold ?? 0,
      r?.costOfGoodsSold,
      false,
      true
    );
    const grossProfitDelta = makeDelta(s?.grossProfit ?? 0, r?.grossProfit);
    const expDelta = makeDelta(totalExp, r ? refExp : undefined, false, true);
    const opProfitDelta = makeDelta(
      s?.operatingProfit ?? 0,
      r?.operatingProfit
    );
    const netProfitDelta = makeDelta(s?.netProfit ?? 0, r?.netProfit);
    const netMarginDelta = makeDelta(
      s?.netMarginPercentage ?? 0,
      r?.netMarginPercentage,
      true
    );
    const ordersDelta = makeDelta(s?.totalOrders ?? 0, r?.totalOrders);
    const otherAndTaxExp = s
      ? s.nonOperatingExpenses + s.incomeTaxExpenses
      : 0;
    const stockPurchased = s?.stockPurchasesCost ?? 0;

    return [
      {
        key: "netSales",
        label: "1. Ventas Netas (sin IGV)",
        formattedValue: s ? formatCurrencyPEN(s.netSales) : "S/ 0.00",
        subtext: s
          ? `Cobrado c/IGV: ${formatCurrencyPEN(s.grossSalesWithTax)} · IGV: ${formatCurrencyPEN(s.taxCollected)}`
          : comparisonLabel,
        deltaBadge: salesDelta.text,
        deltaTone: salesDelta.tone,
      },
      {
        key: "cogs",
        label: "2. Costo de lo Vendido",
        formattedValue: s ? formatCurrencyPEN(s.costOfGoodsSold) : "S/ 0.00",
        subtext: s
          ? stockPurchased > 0
            ? `${s.totalUnitsSold} u. vendidas · Compras de stock: ${formatCurrencyPEN(stockPurchased)}`
            : `Costo de ${s.totalUnitsSold} unidades vendidas`
          : "Costo unitario de lo vendido",
        deltaBadge: cogsDelta.text,
        deltaTone: cogsDelta.tone,
      },
      {
        key: "grossProfit",
        label: "3. Ganancia Bruta",
        formattedValue: s ? formatCurrencyPEN(s.grossProfit) : "S/ 0.00",
        subtext: s
          ? `Ventas − Costo · Margen bruto: ${formatPercent(s.grossMarginPercentage)}`
          : "Ventas netas menos costo de lo vendido",
        deltaBadge: grossProfitDelta.text,
        deltaTone: grossProfitDelta.tone,
      },
      {
        key: "expenses",
        label: "4. Gastos del Negocio",
        formattedValue: formatCurrencyPEN(totalExp),
        subtext: s
          ? totalExp === 0
            ? "Sin gastos registrados (Neta = Bruta)"
            : `Operativos: ${formatCurrencyPEN(s.operatingExpenses)} · Otros/IR: ${formatCurrencyPEN(otherAndTaxExp)}`
          : "Operativos, otros e impuestos",
        deltaBadge: expDelta.text,
        deltaTone: expDelta.tone,
      },
      {
        key: "operatingProfit",
        label: "5. Ganancia Operativa",
        formattedValue: s ? formatCurrencyPEN(s.operatingProfit) : "S/ 0.00",
        subtext: s
          ? `Bruta − Gastos oper. · Margen: ${formatPercent(s.operatingMarginPercentage)}`
          : "Ganancia del negocio tras gastos diarios",
        deltaBadge: opProfitDelta.text,
        deltaTone: opProfitDelta.tone,
      },
      {
        key: "netProfit",
        label: "6. Ganancia Neta (Final)",
        formattedValue: s ? formatCurrencyPEN(s.netProfit) : "S/ 0.00",
        subtext: s
          ? `Lo que queda libre tras todo gasto · Margen: ${formatPercent(s.netMarginPercentage)}`
          : "Utilidad final del periodo",
        deltaBadge: netProfitDelta.text,
        deltaTone: netProfitDelta.tone,
      },
      {
        key: "netMargin",
        label: "Margen Neto %",
        formattedValue: s ? formatPercent(s.netMarginPercentage) : "0.0%",
        subtext: s
          ? `Ganancia neta / Ventas netas · Retorno s/costo: ${formatPercent(s.markupPercentage)}`
          : "(Ganancia Neta / Ventas Netas)",
        deltaBadge: netMarginDelta.text,
        deltaTone: netMarginDelta.tone,
      },
      {
        key: "orders",
        label: "Pedidos Contabilizados",
        formattedValue: s ? String(s.totalOrders) : "0",
        subtext: s
          ? `${s.totalUnitsSold} unidades vendidas en el periodo`
          : "Órdenes en el periodo",
        deltaBadge: ordersDelta.text,
        deltaTone: ordersDelta.tone,
      },
    ];
  }, [primarySummary, referenceSummary, comparisonLabel]);

  // Puntos para el gráfico principal según modo
  const chartPoints = useMemo<ComparisonChartPoint[]>(() => {
    if (mode === "monthly") {
      return selectedYearMonths.map((period, idx) => {
        const cur = monthlyQueries[idx]?.data;
        const prev = compareYoY ? prevYearMonthlyQueries[idx]?.data : undefined;
        return {
          key: period.key,
          label: period.label,
          shortLabel: period.shortLabel,
          netSales: cur?.netSales ?? 0,
          costsAndExpenses: cur
            ? cur.costOfGoodsSold + getTotalExpenses(cur)
            : 0,
          netProfit: cur?.netProfit ?? 0,
          grossProfit: cur?.grossProfit ?? 0,
          totalOrders: cur?.totalOrders ?? 0,
          netMarginPercentage: cur?.netMarginPercentage ?? 0,
          compareNetSales: compareYoY ? (prev?.netSales ?? 0) : undefined,
          compareNetProfit: compareYoY ? (prev?.netProfit ?? 0) : undefined,
          compareLabel: compareYoY
            ? `${period.shortLabel} ${selectedYear - 1}`
            : undefined,
        };
      });
    }

    if (mode === "annual") {
      return fourYearRanges.map((range, idx) => {
        const cur = annualQueries[idx]?.data;
        return {
          key: range.key,
          label: range.label,
          shortLabel: range.shortLabel,
          netSales: cur?.netSales ?? 0,
          costsAndExpenses: cur
            ? cur.costOfGoodsSold + getTotalExpenses(cur)
            : 0,
          netProfit: cur?.netProfit ?? 0,
          grossProfit: cur?.grossProfit ?? 0,
          totalOrders: cur?.totalOrders ?? 0,
          netMarginPercentage: cur?.netMarginPercentage ?? 0,
        };
      });
    }

    const pA = periodAQuery.data;
    const pB = periodBQuery.data;
    return [
      {
        key: "period-a",
        label: `Periodo A (${formatDate(periodAFrom)} – ${formatDate(periodATo)})`,
        shortLabel: "Periodo A",
        netSales: pA?.netSales ?? 0,
        costsAndExpenses: pA ? pA.costOfGoodsSold + getTotalExpenses(pA) : 0,
        netProfit: pA?.netProfit ?? 0,
        grossProfit: pA?.grossProfit ?? 0,
        totalOrders: pA?.totalOrders ?? 0,
        netMarginPercentage: pA?.netMarginPercentage ?? 0,
      },
      {
        key: "period-b",
        label: `Periodo B (${formatDate(periodBFrom)} – ${formatDate(periodBTo)})`,
        shortLabel: "Periodo B",
        netSales: pB?.netSales ?? 0,
        costsAndExpenses: pB ? pB.costOfGoodsSold + getTotalExpenses(pB) : 0,
        netProfit: pB?.netProfit ?? 0,
        grossProfit: pB?.grossProfit ?? 0,
        totalOrders: pB?.totalOrders ?? 0,
        netMarginPercentage: pB?.netMarginPercentage ?? 0,
      },
    ];
  }, [
    mode,
    selectedYearMonths,
    monthlyQueries,
    compareYoY,
    prevYearMonthlyQueries,
    selectedYear,
    fourYearRanges,
    annualQueries,
    periodAQuery.data,
    periodBQuery.data,
    periodAFrom,
    periodATo,
    periodBFrom,
    periodBTo,
  ]);

  const isMainChartLoading = useMemo(() => {
    if (mode === "monthly") {
      return (
        monthlyQueries.some((q) => q.isLoading) ||
        (compareYoY && prevYearMonthlyQueries.some((q) => q.isLoading))
      );
    }
    if (mode === "annual") {
      return annualQueries.some((q) => q.isLoading);
    }
    return periodAQuery.isLoading || periodBQuery.isLoading;
  }, [
    mode,
    monthlyQueries,
    compareYoY,
    prevYearMonthlyQueries,
    annualQueries,
    periodAQuery.isLoading,
    periodBQuery.isLoading,
  ]);

  const mainQueryError = useMemo(() => {
    if (mode === "monthly") {
      return (
        selectedYearFullQuery.error ??
        monthlyQueries.find((q) => q.isError)?.error ??
        null
      );
    }
    if (mode === "annual") {
      return annualQueries.find((q) => q.isError)?.error ?? null;
    }
    return periodAQuery.error ?? periodBQuery.error ?? null;
  }, [
    mode,
    selectedYearFullQuery.error,
    monthlyQueries,
    annualQueries,
    periodAQuery.error,
    periodBQuery.error,
  ]);

  const applyPreset = (preset: CustomPreset) => {
    const ranges = getPresetComparisonRanges(preset);
    setActivePreset(preset);
    setPeriodAFrom(ranges.periodA.fromDate);
    setPeriodATo(ranges.periodA.toDate);
    setPeriodBFrom(ranges.periodB.fromDate);
    setPeriodBTo(ranges.periodB.toDate);
  };

  if (shouldRedirectToOnboarding) {
    return (
      <RedirectingNotice message="Redirigiendo a la configuración inicial de tu restaurante..." />
    );
  }
  if (shouldRedirectToRoleHome) {
    return (
      <RedirectingNotice message="Redirigiendo a tu espacio operativo..." />
    );
  }
  if (activeTenant && !hasOwnerAccess) {
    return (
      <OwnerRestrictedFallback
        tenantName={activeTenant.name}
        redirectHref={roleHomePath}
      />
    );
  }
  if (!activeTenant) {
    return (
      <TenantSelectorFallback
        user={user}
        onSelectTenant={switchTenant}
        isSuperAdmin={systemRole === "SUPERADMIN"}
      />
    );
  }

  return (
    <div className="space-y-6">
      <OwnerDashboardTabs />

      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-on-surface tracking-tight">
            Métricas Financieras y Comparativas
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Analiza la evolución de ventas netas sin IGV, costos, gastos y
            márgenes reales de {activeTenant.name}.
          </p>
        </div>

        {/* Filtro global paidOnly */}
        <label className="inline-flex items-center gap-2.5 rounded-xl border border-outline-variant/80 bg-surface-card px-4 py-2.5 text-sm font-semibold text-on-surface shadow-level-1 cursor-pointer self-start">
          <input
            type="checkbox"
            checked={paidOnly}
            onChange={(e) => setPaidOnly(e.target.checked)}
            className="h-4 w-4 rounded border-outline-variant text-primary cursor-pointer"
          />
          <span>Solo pedidos pagados</span>
        </label>
      </header>

      {/* Selector de modo temporal */}
      <section
        aria-label="Controles de periodo y comparación"
        className="rounded-2xl border border-outline-variant/70 bg-surface-card p-5 shadow-level-1 space-y-4"
      >
        <div
          role="tablist"
          aria-label="Modo de comparación temporal"
          className="flex flex-wrap gap-2"
        >
          {(
            [
              {
                id: "monthly",
                label: "Mensual (Mes a Mes)",
                icon: "calendar_month",
              },
              {
                id: "annual",
                label: "Anual (Año contra Año)",
                icon: "date_range",
              },
              {
                id: "custom",
                label: "Periodo A vs Periodo B",
                icon: "compare_arrows",
              },
            ] as const
          ).map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMode(tab.id)}
                className={[
                  "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors cursor-pointer",
                  active
                    ? "bg-primary text-on-primary shadow-level-1"
                    : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface",
                ].join(" ")}
              >
                <Icon name={tab.icon} size={18} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {mode === "monthly" && (
          <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-outline-variant/40">
            <div className="flex items-center gap-2">
              <label
                htmlFor="metrics-year-select"
                className="text-xs font-bold uppercase tracking-wider text-on-surface-variant"
              >
                Año
              </label>
              <select
                id="metrics-year-select"
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="min-h-[40px] rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-1.5 text-sm font-semibold text-on-surface focus:outline-none focus:border-primary"
              >
                {[
                  currentYear,
                  currentYear - 1,
                  currentYear - 2,
                  currentYear - 3,
                ].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <label className="inline-flex items-center gap-2 text-sm font-semibold text-on-surface cursor-pointer">
              <input
                type="checkbox"
                checked={compareYoY}
                onChange={(e) => setCompareYoY(e.target.checked)}
                className="h-4 w-4 rounded border-outline-variant text-primary cursor-pointer"
              />
              <span>
                Comparar con año anterior ({selectedYear - 1})
              </span>
            </label>
          </div>
        )}

        {mode === "annual" && (
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-outline-variant/40">
            <p className="text-xs text-on-surface-variant">
              Comparativa paralela de los últimos 4 años ({fourYears[0]} –{" "}
              {fourYears[3]}). Selecciona el año de enfoque para ver su estado
              de resultados y productos:
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              {fourYears.map((y) => (
                <button
                  key={y}
                  type="button"
                  onClick={() => setSelectedAnnualYear(y)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                    selectedAnnualYear === y
                      ? "bg-secondary-container text-on-secondary"
                      : "bg-surface-container-low text-on-surface hover:bg-surface-container"
                  }`}
                >
                  {y}
                </button>
              ))}
            </div>
          </div>
        )}

        {mode === "custom" && (
          <div className="space-y-4 pt-2 border-t border-outline-variant/40">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mr-1">
                Periodos rápidos:
              </span>
              {(
                [
                  {
                    id: "this_month_vs_prev",
                    label: "Este mes vs Mes anterior",
                  },
                  {
                    id: "this_year_vs_prev",
                    label: "Este año vs Año pasado",
                  },
                  {
                    id: "last_30_vs_prev_30",
                    label: "Últimos 30 días vs 30 días previos",
                  },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    activePreset === p.id
                      ? "bg-primary text-on-primary"
                      : "bg-surface-container-low text-on-surface hover:bg-surface-container"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <fieldset className="rounded-xl border border-primary/30 bg-mint-subtle/30 p-3.5 space-y-2">
                <legend className="px-1.5 text-xs font-bold text-primary">
                  Periodo A (Principal)
                </legend>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="period-a-from"
                      className="block text-xs font-semibold text-on-surface-variant mb-1"
                    >
                      Desde
                    </label>
                    <input
                      id="period-a-from"
                      type="date"
                      value={periodAFrom}
                      onChange={(e) => {
                        setActivePreset("custom");
                        setPeriodAFrom(e.target.value);
                      }}
                      className="w-full min-h-[38px] rounded-lg border border-outline-variant bg-surface-card px-2.5 py-1 text-xs font-medium text-on-surface tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="period-a-to"
                      className="block text-xs font-semibold text-on-surface-variant mb-1"
                    >
                      Hasta
                    </label>
                    <input
                      id="period-a-to"
                      type="date"
                      value={periodATo}
                      onChange={(e) => {
                        setActivePreset("custom");
                        setPeriodATo(e.target.value);
                      }}
                      className="w-full min-h-[38px] rounded-lg border border-outline-variant bg-surface-card px-2.5 py-1 text-xs font-medium text-on-surface tabular-nums"
                    />
                  </div>
                </div>
              </fieldset>

              <fieldset className="rounded-xl border border-outline-variant bg-surface-container-low/50 p-3.5 space-y-2">
                <legend className="px-1.5 text-xs font-bold text-on-surface-variant">
                  Periodo B (Referencia)
                </legend>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="period-b-from"
                      className="block text-xs font-semibold text-on-surface-variant mb-1"
                    >
                      Desde
                    </label>
                    <input
                      id="period-b-from"
                      type="date"
                      value={periodBFrom}
                      onChange={(e) => {
                        setActivePreset("custom");
                        setPeriodBFrom(e.target.value);
                      }}
                      className="w-full min-h-[38px] rounded-lg border border-outline-variant bg-surface-card px-2.5 py-1 text-xs font-medium text-on-surface tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="period-b-to"
                      className="block text-xs font-semibold text-on-surface-variant mb-1"
                    >
                      Hasta
                    </label>
                    <input
                      id="period-b-to"
                      type="date"
                      value={periodBTo}
                      onChange={(e) => {
                        setActivePreset("custom");
                        setPeriodBTo(e.target.value);
                      }}
                      className="w-full min-h-[38px] rounded-lg border border-outline-variant bg-surface-card px-2.5 py-1 text-xs font-medium text-on-surface tabular-nums"
                    />
                  </div>
                </div>
              </fieldset>
            </div>

            {!isCustomRangeValid && (
              <Alert variant="warning">
                Asegúrate de que la fecha inicial sea menor o igual a la fecha
                final en ambos periodos.
              </Alert>
            )}
          </div>
        )}
      </section>

      {mainQueryError && (
        <Alert variant="danger" title="Error al consultar métricas">
          {getApiErrorMessage(
            mainQueryError,
            "No pudimos cargar los resúmenes financieros del periodo."
          )}
        </Alert>
      )}

      {/* Tarjetas KPI comparativas */}
      <section aria-label="Indicadores comparativos" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-on-surface">
            Indicadores de {detailRange.label}
          </h2>
          <span className="text-xs font-semibold text-on-surface-variant">
            Referencia de variación: {comparisonLabel}
          </span>
        </div>

        {primarySummary && (
          <div className="rounded-xl border border-outline-variant/60 bg-surface-container-low/60 px-4 py-3 text-xs text-on-surface-variant flex flex-wrap items-center gap-x-2 gap-y-1.5 tabular-nums">
            <span className="inline-flex items-center gap-1 font-bold text-on-surface mr-1">
              <Icon name="info" size={15} className="text-primary" />
              ¿Cómo se calcula?
            </span>
            <span>
              <strong className="text-on-surface">Ventas Netas</strong> (
              {formatCurrencyPEN(primarySummary.netSales)})
            </span>
            <span>−</span>
            <span>
              <strong className="text-on-surface">Costo vendido</strong> (
              {formatCurrencyPEN(primarySummary.costOfGoodsSold)})
            </span>
            <span>=</span>
            <span>
              <strong className="text-on-surface">Ganancia Bruta</strong> (
              {formatCurrencyPEN(primarySummary.grossProfit)})
            </span>
            <span>−</span>
            <span>
              <strong className="text-on-surface">Gastos Operativos</strong> (
              {formatCurrencyPEN(primarySummary.operatingExpenses)})
            </span>
            <span>=</span>
            <span>
              <strong className="text-on-surface">Ganancia Operativa</strong> (
              {formatCurrencyPEN(primarySummary.operatingProfit)})
            </span>
            <span>−</span>
            <span>
              <strong className="text-on-surface">Otros / IR</strong> (
              {formatCurrencyPEN(
                primarySummary.nonOperatingExpenses +
                  primarySummary.incomeTaxExpenses
              )}
              )
            </span>
            <span>=</span>
            <span
              className={`font-extrabold ${
                primarySummary.netProfit >= 0 ? "text-primary" : "text-error"
              }`}
            >
              Ganancia Neta ({formatCurrencyPEN(primarySummary.netProfit)})
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {kpiItems.map((item) => (
            <div
              key={item.key}
              className="rounded-2xl border border-outline-variant/60 bg-surface-card p-4 shadow-level-1 flex flex-col justify-between gap-2"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                  {item.label}
                </p>
                {item.deltaBadge && (
                  <Badge variant={item.deltaTone} size="sm">
                    {item.deltaBadge}
                  </Badge>
                )}
              </div>
              <p className="text-2xl font-extrabold text-on-surface tabular-nums">
                {item.formattedValue}
              </p>
              <p className="text-xs text-on-surface-variant tabular-nums">
                {item.subtext}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Gráfico principal comparativo */}
      <MonthlyComparisonChart
        title={
          mode === "monthly"
            ? `Evolución Mensual ${selectedYear}${compareYoY ? ` vs ${selectedYear - 1}` : ""}`
            : mode === "annual"
            ? `Comparativa Anual (${fourYears[0]} – ${fourYears[3]})`
            : "Comparativa Periodo A vs Periodo B"
        }
        caption={
          mode === "monthly"
            ? `Comparación mes a mes de ventas netas (sin IGV), costos + gastos y ganancia neta durante ${selectedYear}.`
            : mode === "annual"
            ? "Comparación interanual consolidada de ingresos netos, costos + gastos y ganancia neta."
            : `Comparación directa entre ${formatDate(periodAFrom)}–${formatDate(periodATo)} y ${formatDate(periodBFrom)}–${formatDate(periodBTo)}.`
        }
        points={chartPoints}
        showYoYComparison={mode === "monthly" && compareYoY}
        yoYLabel={String(selectedYear - 1)}
        isLoading={isMainChartLoading}
      />

      {/* Cascada P&L + Desglose de gastos */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7">
          <ProfitWaterfallChart
            summary={primarySummary}
            periodLabel={detailRange.label}
            isLoading={
              mode === "monthly"
                ? selectedYearFullQuery.isLoading
                : mode === "annual"
                ? annualQueries[fourYears.indexOf(selectedAnnualYear)]?.isLoading
                : periodAQuery.isLoading
            }
          />
        </div>

        <div className="xl:col-span-5">
          <ExpenseBreakdownChart
            expensesByCategory={primarySummary?.expensesByCategory ?? []}
            periodLabel={detailRange.label}
            isLoading={
              mode === "monthly"
                ? selectedYearFullQuery.isLoading
                : mode === "annual"
                ? annualQueries[fourYears.indexOf(selectedAnnualYear)]?.isLoading
                : periodAQuery.isLoading
            }
          />
        </div>
      </div>

      {/* Rentabilidad y Markup por Producto */}
      <ProductMarginsSection
        margins={productMarginsQuery.data ?? []}
        periodLabel={detailRange.label}
        isLoading={productMarginsQuery.isLoading}
        isError={productMarginsQuery.isError}
        errorMessage={
          productMarginsQuery.isError
            ? getApiErrorMessage(productMarginsQuery.error)
            : undefined
        }
      />
    </div>
  );
}
