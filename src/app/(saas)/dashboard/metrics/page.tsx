import React from "react";
import type { Metadata } from "next";
import { MetricsComparisonView } from "@/modules/dashboard/components/MetricsComparisonView";

export const metadata: Metadata = {
  title: "Métricas y Comparativas",
  description:
    "Análisis comparativo mensual, anual y por rangos personalizados de ventas netas, costos, gastos y márgenes por producto.",
};

export default function DashboardMetricsPage() {
  return <MetricsComparisonView />;
}
