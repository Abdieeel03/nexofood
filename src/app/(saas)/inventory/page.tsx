import type { Metadata } from "next";
import { InventoryManagerView } from "@/modules/inventory";

export const metadata: Metadata = {
  title: "Inventario y Costos",
  description:
    "Gestiona existencias de productos, ingresos de stock con costo unitario e historial de compras en NexoFood.",
};

export default function InventoryPage() {
  return <InventoryManagerView />;
}
