import React from "react";
import type { Metadata } from "next";
import { ExpensesManagerView } from "@/modules/dashboard/components/ExpensesManagerView";

export const metadata: Metadata = {
  title: "Gastos y Egresos",
  description:
    "Registro y gestión de gastos operativos, no operativos e impuesto a la renta del restaurante.",
};

export default function DashboardExpensesPage() {
  return <ExpensesManagerView />;
}
