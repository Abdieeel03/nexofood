"use client";

import React, { Suspense, useEffect, useId, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Alert,
  Badge,
  Button,
  DataTable,
  Icon,
  Pagination,
  type DataTableColumn,
} from "@/components/ui";
import { getApiErrorMessage } from "@/lib/api-client";
import { formatCurrencyPEN, formatDateTime } from "@/lib/format";
import {
  canManageCatalog,
  canViewCatalog,
  getDefaultRoleHomePath,
} from "@/lib/permissions";
import { useSessionTenant } from "@/modules/app/components/SessionTenantProvider";
import { inputClassName } from "@/modules/catalog/components/CatalogField";
import { useCategoriesQuery } from "@/modules/catalog/queries/use-catalog-queries";
import type {
  InventoryItemResponse,
  StockEntryResponse,
} from "@/schemas/inventory.schema";
import {
  useInventoryStatusQuery,
  useStockEntriesQuery,
  useStockReservationsQuery,
} from "../queries/use-inventory-queries";
import { RegisterStockEntryDialog } from "./RegisterStockEntryDialog";
import { StockReservationsPanel } from "./StockReservationsPanel";

type InventoryTabId = "status" | "reservations" | "entries";

const TABS: Array<{ id: InventoryTabId; label: string; icon: string }> = [
  { id: "status", label: "Estado de stock", icon: "inventory_2" },
  { id: "reservations", label: "Reservas activas", icon: "lock_clock" },
  { id: "entries", label: "Historial de ingresos", icon: "history" },
];

const LOW_STOCK_THRESHOLD = 5;

interface UrlProductSyncProps {
  onSelectProduct: (productId: string) => void;
}

const UrlProductSync: React.FC<UrlProductSyncProps> = ({ onSelectProduct }) => {
  const searchParams = useSearchParams();
  const router = useRouter();
  const handledProductRef = useRef<string | null>(null);
  const queryProductId = searchParams.get("productId");

  useEffect(() => {
    if (queryProductId && handledProductRef.current !== queryProductId) {
      handledProductRef.current = queryProductId;
      onSelectProduct(queryProductId);
      router.replace("/inventory", { scroll: false });
    }
  }, [queryProductId, onSelectProduct, router]);

  return null;
};

export const InventoryManagerView: React.FC = () => {
  const { activeTenant, activeRole, systemRole, isLoadingTenant } =
    useSessionTenant();
  const filterId = useId();

  const [activeTab, setActiveTab] = useState<InventoryTabId>("status");
  const tabRefs = useRef<Record<InventoryTabId, HTMLButtonElement | null>>({
    status: null,
    reservations: null,
    entries: null,
  });

  // Filtros de Estado de Stock
  const [searchInput, setSearchInput] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sort, setSort] = useState("name,asc");
  const [statusPage, setStatusPage] = useState(0);
  const [statusSize, setStatusSize] = useState(20);

  // Filtros de Historial de Ingresos
  const [historyProductId, setHistoryProductId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [entriesPage, setEntriesPage] = useState(0);
  const [entriesSize] = useState(20);

  // Modal de registro de lote
  const [entryDialogOpen, setEntryDialogOpen] = useState(false);
  const [preselectedProductId, setPreselectedProductId] = useState<
    string | null
  >(null);
  const [failedThumbnails, setFailedThumbnails] = useState<
    Record<string, boolean>
  >({});
  const [feedback, setFeedback] = useState<{
    variant: "success" | "danger";
    message: string;
  } | null>(null);

  const tenantId = activeTenant?.id;
  const hasPermission = Boolean(
    tenantId && canViewCatalog(activeRole, systemRole)
  );
  const canEdit = canManageCatalog(activeRole, systemRole);

  // Snapshot amplio para KPIs y selector de productos del modal
  const snapshotQuery = useInventoryStatusQuery(
    tenantId,
    { page: 0, size: 200, sort: "name,asc" },
    hasPermission
  );

  const inventoryQuery = useInventoryStatusQuery(
    tenantId,
    {
      categoryId: categoryId || undefined,
      search: searchInput.trim() || undefined,
      availableOnly,
      page: statusPage,
      size: statusSize,
      sort,
    },
    hasPermission
  );

  const entriesQuery = useStockEntriesQuery(
    tenantId,
    {
      productId: historyProductId || undefined,
      fromDate: fromDate || undefined,
      toDate: toDate || undefined,
      page: entriesPage,
      size: entriesSize,
      sort: "createdAt,desc",
    },
    hasPermission && activeTab === "entries"
  );

  const reservationsQuery = useStockReservationsQuery(tenantId, hasPermission);

  const categoriesQuery = useCategoriesQuery(
    tenantId,
    { activeOnly: false },
    hasPermission
  );

  const allProducts = useMemo(
    () => snapshotQuery.data?.content ?? inventoryQuery.data?.content ?? [],
    [snapshotQuery.data?.content, inventoryQuery.data?.content]
  );

  const reservations = useMemo(
    () => reservationsQuery.data ?? [],
    [reservationsQuery.data]
  );

  const kpis = useMemo(() => {
    const totalProducts =
      snapshotQuery.data?.totalElements ?? allProducts.length;
    let totalUnits = 0;
    let totalReservedFromProducts = 0;
    let outOfStockCount = 0;
    let lowStockCount = 0;
    let totalAccumulatedCost = 0;
    let totalEntriesCount = 0;

    for (const item of allProducts) {
      totalUnits += item.currentStock;
      totalReservedFromProducts += item.reservedQuantity ?? 0;
      if (item.currentStock === 0) {
        outOfStockCount += 1;
      } else if (item.currentStock <= LOW_STOCK_THRESHOLD) {
        lowStockCount += 1;
      }
      totalAccumulatedCost += item.totalAccumulatedCost;
      totalEntriesCount += item.totalEntriesCount;
    }

    let totalReservedFromReservations = 0;
    let expiredReservationsCount = 0;
    for (const res of reservations) {
      if (res.expired) {
        expiredReservationsCount += 1;
      }
      for (const item of res.items) {
        totalReservedFromReservations += item.quantity;
      }
    }

    const totalReservedUnits = reservationsQuery.data
      ? totalReservedFromReservations
      : totalReservedFromProducts;

    return {
      totalProducts,
      totalUnits,
      totalReservedUnits,
      reservationsCount: reservations.length,
      expiredReservationsCount,
      outOfStockCount,
      lowStockCount,
      alertCount: outOfStockCount + lowStockCount,
      totalAccumulatedCost,
      totalEntriesCount,
    };
  }, [
    allProducts,
    reservations,
    reservationsQuery.data,
    snapshotQuery.data?.totalElements,
  ]);

  const openStockEntryDialog = (productId?: string | null) => {
    setPreselectedProductId(productId ?? null);
    setEntryDialogOpen(true);
  };

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    currentIndex: number
  ) => {
    let nextIndex: number | null = null;
    if (e.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % TABS.length;
    } else if (e.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    }
    if (nextIndex !== null) {
      e.preventDefault();
      const nextTab = TABS[nextIndex];
      setActiveTab(nextTab.id);
      tabRefs.current[nextTab.id]?.focus();
    }
  };

  if (isLoadingTenant) {
    return (
      <div className="space-y-6 animate-pulse" aria-busy="true">
        <div className="h-9 w-64 rounded-xl bg-surface-container-high" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          <div className="h-28 rounded-2xl bg-surface-container-high" />
          <div className="h-28 rounded-2xl bg-surface-container-high" />
          <div className="h-28 rounded-2xl bg-surface-container-high" />
          <div className="h-28 rounded-2xl bg-surface-container-high" />
          <div className="h-28 rounded-2xl bg-surface-container-high" />
        </div>
        <div className="h-80 rounded-2xl bg-surface-container-high" />
      </div>
    );
  }

  if (!activeTenant) {
    const isSuperAdmin = systemRole === "SUPERADMIN";
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-on-surface">
            Inventario
          </h1>
          <p className="mt-1 text-sm text-on-surface-variant">
            Control de existencias, ingresos de mercadería y costos unitarios.
          </p>
        </div>

        <div className="flex flex-col items-center justify-center text-center rounded-2xl border border-dashed border-outline-variant bg-surface-card p-10 md:p-12 shadow-level-1">
          <div className="h-14 w-14 rounded-2xl bg-surface-container flex items-center justify-center text-primary mb-4">
            <Icon name="inventory_2" size={30} />
          </div>
          <h2 className="text-lg font-bold text-on-surface">
            {isSuperAdmin
              ? "No hay un restaurante seleccionado"
              : "Aún no tienes un restaurante activo"}
          </h2>
          <p className="mt-1.5 text-sm text-on-surface-variant max-w-md leading-relaxed">
            {isSuperAdmin
              ? "Selecciona o crea un restaurante para administrar su inventario y lotes de stock."
              : "Completa el registro de tu restaurante en la configuración inicial para empezar a registrar productos e ingresos de stock."}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Button
              href={isSuperAdmin ? "/superadmin" : "/onboarding"}
              variant="primary"
              icon={isSuperAdmin ? "shield_person" : "rocket_launch"}
              iconPosition="left"
            >
              {isSuperAdmin ? "Ir al Panel Global" : "Completar configuración"}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!canViewCatalog(activeRole, systemRole)) {
    const fallbackHref = getDefaultRoleHomePath(activeRole, systemRole);
    return (
      <div className="space-y-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-on-surface">
          Inventario
        </h1>
        <Alert
          variant="danger"
          title="Acceso restringido"
          action={
            <Button href={fallbackHref} variant="outline" size="sm">
              Volver a mi inicio
            </Button>
          }
        >
          El control de inventario y costos está restringido a propietarios y
          administradores de este restaurante.
        </Alert>
      </div>
    );
  }

  const categories = categoriesQuery.data ?? [];
  const statusPageData = inventoryQuery.data;
  const inventoryItems = statusPageData?.content ?? [];
  const entriesPageData = entriesQuery.data;
  const stockEntries = entriesPageData?.content ?? [];

  const hasActiveStatusFilters =
    Boolean(searchInput.trim()) ||
    Boolean(categoryId) ||
    availableOnly ||
    sort !== "name,asc";

  const hasActiveEntriesFilters =
    Boolean(historyProductId) || Boolean(fromDate) || Boolean(toDate);

  const resetStatusFilters = () => {
    setSearchInput("");
    setCategoryId("");
    setAvailableOnly(false);
    setSort("name,asc");
    setStatusPage(0);
  };

  const resetEntriesFilters = () => {
    setHistoryProductId("");
    setFromDate("");
    setToDate("");
    setEntriesPage(0);
  };

  const statusColumns: DataTableColumn<InventoryItemResponse>[] = [
    {
      key: "product",
      header: "Producto",
      isRowHeader: true,
      render: (item) => {
        const hasValidImage =
          Boolean(item.imageUrl) && !failedThumbnails[item.productId];
        return (
          <div className="flex items-center gap-3 min-w-0 w-full sm:min-w-[220px] sm:max-w-sm">
            <div className="h-11 w-11 rounded-xl border border-outline-variant/80 bg-surface-container-low overflow-hidden flex items-center justify-center shrink-0">
              {hasValidImage && item.imageUrl ? (
                <Image
                  src={item.imageUrl}
                  alt={item.productName}
                  width={44}
                  height={44}
                  unoptimized
                  className="h-full w-full object-cover"
                  onError={() =>
                    setFailedThumbnails((prev) => ({
                      ...prev,
                      [item.productId]: true,
                    }))
                  }
                />
              ) : (
                <Icon
                  name="lunch_dining"
                  size={20}
                  className="text-on-surface-variant/70"
                />
              )}
            </div>
            <div className="min-w-0">
              <p className="font-bold text-on-surface truncate">
                {item.productName}
              </p>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                {item.categoryName ? (
                  <span className="text-xs text-on-surface-variant">
                    {item.categoryName}
                  </span>
                ) : (
                  <span className="text-xs text-on-surface-variant/70">
                    Sin categoría
                  </span>
                )}
                {!item.isAvailable && (
                  <Badge variant="neutral" size="sm">
                    Oculto en tienda
                  </Badge>
                )}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      key: "currentStock",
      header: "Stock actual",
      align: "center",
      render: (item) => {
        const reservedQty = item.reservedQuantity ?? 0;
        const stockBadge =
          item.currentStock === 0 ? (
            <Badge variant="danger" size="md" dot>
              0 uds. · Agotado
            </Badge>
          ) : item.currentStock <= LOW_STOCK_THRESHOLD ? (
            <Badge variant="warning" size="md" dot>
              {item.currentStock} uds. · Stock bajo
            </Badge>
          ) : (
            <Badge variant="success" size="md" dot>
              {item.currentStock} uds.
            </Badge>
          );

        if (reservedQty <= 0) {
          return stockBadge;
        }

        return (
          <div className="inline-flex flex-col items-center gap-1.5">
            {stockBadge}
            <Badge variant="warning" size="sm">
              {reservedQty} en reserva de pago
            </Badge>
          </div>
        );
      },
    },
    {
      key: "lastUnitCost",
      header: "Último costo unitario",
      align: "right",
      render: (item) => (
        <span className="font-bold text-on-surface tabular-nums">
          {formatCurrencyPEN(item.lastUnitCost ?? 0)}
        </span>
      ),
    },
    {
      key: "totalAccumulatedCost",
      header: "Inversión acumulada",
      align: "right",
      render: (item) => (
        <div className="flex flex-col items-end gap-0.5 tabular-nums">
          <span className="font-extrabold text-on-surface">
            {formatCurrencyPEN(item.totalAccumulatedCost)}
          </span>
          <span className="text-xs text-on-surface-variant">
            {item.totalEntriesCount}{" "}
            {item.totalEntriesCount === 1 ? "ingreso" : "ingresos"}
          </span>
        </div>
      ),
    },
    {
      key: "actions",
      header: "Acciones",
      align: "right",
      render: (item) => (
        <div className="inline-flex flex-wrap items-center justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            icon="history"
            iconPosition="left"
            onClick={() => {
              setHistoryProductId(item.productId);
              setEntriesPage(0);
              setActiveTab("entries");
            }}
          >
            Historial
          </Button>
          {canEdit && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon="add"
              iconPosition="left"
              onClick={() => openStockEntryDialog(item.productId)}
            >
              + Ingresar stock
            </Button>
          )}
        </div>
      ),
    },
  ];

  const entriesColumns: DataTableColumn<StockEntryResponse>[] = [
    {
      key: "createdAt",
      header: "Fecha de ingreso",
      render: (entry) => (
        <span className="text-xs font-semibold text-on-surface tabular-nums whitespace-nowrap">
          {formatDateTime(entry.createdAt)}
        </span>
      ),
    },
    {
      key: "productName",
      header: "Producto",
      isRowHeader: true,
      render: (entry) => (
        <span className="font-bold text-on-surface">{entry.productName}</span>
      ),
    },
    {
      key: "quantity",
      header: "Cantidad",
      align: "center",
      render: (entry) => (
        <Badge variant="success" size="md">
          +{entry.quantity} uds.
        </Badge>
      ),
    },
    {
      key: "unitCost",
      header: "Costo unitario",
      align: "right",
      render: (entry) => (
        <span className="font-semibold text-on-surface tabular-nums">
          {formatCurrencyPEN(entry.unitCost)}
        </span>
      ),
    },
    {
      key: "totalCost",
      header: "Costo total lote",
      align: "right",
      render: (entry) => (
        <span className="font-extrabold text-primary tabular-nums">
          {formatCurrencyPEN(entry.totalCost)}
        </span>
      ),
    },
    {
      key: "notes",
      header: "Notas / Referencia",
      render: (entry) =>
        entry.notes ? (
          <span className="text-xs text-on-surface-variant line-clamp-2 max-w-xs">
            {entry.notes}
          </span>
        ) : (
          <span className="text-xs text-on-surface-variant/65">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      {canEdit && (
        <Suspense fallback={null}>
          <UrlProductSync
            onSelectProduct={(pid) => {
              openStockEntryDialog(pid);
            }}
          />
        </Suspense>
      )}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-on-surface">
            Inventario y Costos
          </h1>
          <p className="mt-1 text-sm text-on-surface-variant">
            Control de stock, lotes de compra y costos unitarios de{" "}
            <strong className="font-semibold text-on-surface">
              {activeTenant.name}
            </strong>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            href="/catalog"
            variant="outline"
            size="md"
            icon="restaurant_menu"
            iconPosition="left"
          >
            Ir al Catálogo
          </Button>
          {canEdit && (
            <Button
              type="button"
              variant="primary"
              size="md"
              icon="add"
              iconPosition="left"
              onClick={() => openStockEntryDialog(null)}
            >
              + Ingresar stock
            </Button>
          )}
        </div>
      </div>

      {/* KPI Summary Cards */}
      <section
        aria-label="Indicadores de inventario"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4"
      >
        <div className="rounded-2xl border border-outline-variant/70 bg-surface-card p-5 shadow-level-1 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
              Total productos
            </p>
            <p className="mt-2 text-2xl font-extrabold text-on-surface tabular-nums">
              {kpis.totalProducts}
            </p>
            <p className="mt-1 text-xs text-on-surface-variant">
              Registrados en carta
            </p>
          </div>
          <div className="h-11 w-11 rounded-xl bg-surface-container flex items-center justify-center text-primary shrink-0">
            <Icon name="lunch_dining" size={22} />
          </div>
        </div>

        <div className="rounded-2xl border border-outline-variant/70 bg-surface-card p-5 shadow-level-1 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
              Unidades en stock
            </p>
            <p className="mt-2 text-2xl font-extrabold text-primary tabular-nums">
              {kpis.totalUnits} uds.
            </p>
            <p className="mt-1 text-xs text-on-surface-variant">
              Disponibles para venta
            </p>
          </div>
          <div className="h-11 w-11 rounded-xl bg-mint-subtle flex items-center justify-center text-primary shrink-0">
            <Icon name="inventory_2" size={22} />
          </div>
        </div>

        <div className="rounded-2xl border border-outline-variant/70 bg-surface-card p-5 shadow-level-1 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
              En reserva de pago
            </p>
            <p
              className={`mt-2 text-2xl font-extrabold tabular-nums ${
                kpis.totalReservedUnits > 0
                  ? "text-[#b45309]"
                  : "text-on-surface"
              }`}
            >
              {kpis.totalReservedUnits} uds.
            </p>
            <p className="mt-1 text-xs text-on-surface-variant tabular-nums">
              {kpis.reservationsCount > 0 ? (
                <>
                  {kpis.reservationsCount}{" "}
                  {kpis.reservationsCount === 1
                    ? "compra en curso"
                    : "compras en curso"}
                  {kpis.expiredReservationsCount > 0 &&
                    ` · ${kpis.expiredReservationsCount} ${
                      kpis.expiredReservationsCount === 1
                        ? "vencida"
                        : "vencidas"
                    }`}
                </>
              ) : (
                "Sin unidades retenidas"
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab("reservations")}
            aria-label="Ver reservas activas"
            title="Ver reservas activas"
            className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 transition-opacity hover:opacity-85 cursor-pointer ${
              kpis.totalReservedUnits > 0
                ? "bg-[#fef3c7] text-[#92400e]"
                : "bg-surface-container text-on-surface-variant"
            }`}
          >
            <Icon name="lock_clock" size={22} />
          </button>
        </div>

        <div className="rounded-2xl border border-outline-variant/70 bg-surface-card p-5 shadow-level-1 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
              Agotados / Stock bajo
            </p>
            <p
              className={`mt-2 text-2xl font-extrabold tabular-nums ${
                kpis.outOfStockCount > 0
                  ? "text-error"
                  : kpis.lowStockCount > 0
                    ? "text-secondary"
                    : "text-on-surface"
              }`}
            >
              {kpis.alertCount}
            </p>
            <p className="mt-1 text-xs text-on-surface-variant tabular-nums">
              {kpis.outOfStockCount} agotados · {kpis.lowStockCount} con ≤{" "}
              {LOW_STOCK_THRESHOLD} uds.
            </p>
          </div>
          <div
            className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 ${
              kpis.outOfStockCount > 0
                ? "bg-error-container text-on-error-container"
                : "bg-tangerine-subtle text-secondary"
            }`}
          >
            <Icon name="warning" size={22} />
          </div>
        </div>

        <div className="rounded-2xl border border-outline-variant/70 bg-surface-card p-5 shadow-level-1 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
              Inversión acumulada
            </p>
            <p className="mt-2 text-2xl font-extrabold text-on-surface tabular-nums">
              {formatCurrencyPEN(kpis.totalAccumulatedCost)}
            </p>
            <p className="mt-1 text-xs text-on-surface-variant tabular-nums">
              En {kpis.totalEntriesCount}{" "}
              {kpis.totalEntriesCount === 1 ? "lote ingresado" : "lotes ingresados"}
            </p>
          </div>
          <div className="h-11 w-11 rounded-xl bg-surface-container flex items-center justify-center text-primary shrink-0">
            <Icon name="payments" size={22} />
          </div>
        </div>
      </section>

      {feedback && (
        <Alert variant={feedback.variant} onDismiss={() => setFeedback(null)}>
          {feedback.message}
        </Alert>
      )}

      {/* Tabs: Estado de stock | Reservas activas | Historial de ingresos */}
      <div>
        <div
          role="tablist"
          aria-label="Secciones de inventario"
          className="flex flex-nowrap overflow-x-auto border-b border-outline-variant/80 gap-2"
        >
          {TABS.map((tab, index) => {
            const isSelected = activeTab === tab.id;
            const tabLabel =
              tab.id === "reservations"
                ? `${tab.label} (${reservations.length})`
                : tab.label;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                id={`inventory-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
                className={[
                  "relative shrink-0 inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap",
                  "after:content-[''] after:absolute after:inset-x-0 after:bottom-0 after:border-b-[3px] after:transition-colors",
                  isSelected
                    ? "text-primary after:border-primary"
                    : "text-on-surface-variant hover:text-on-surface after:border-transparent",
                ].join(" ")}
              >
                <Icon name={tab.icon} size={18} />
                <span>{tabLabel}</span>
              </button>
            );
          })}
        </div>

        <div
          role="tabpanel"
          aria-labelledby={`inventory-tab-${activeTab}`}
          className="pt-5 space-y-5"
        >
          {activeTab === "status" ? (
            <>
              <div className="rounded-2xl border border-outline-variant/70 bg-surface-card p-4 shadow-level-1 space-y-4">
                <search
                  aria-label="Buscar y filtrar inventario"
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
                >
                  <div className="flex flex-col gap-1 lg:col-span-2">
                    <label
                      htmlFor={`${filterId}-search`}
                      className="text-xs font-bold text-on-surface-variant"
                    >
                      Buscar producto
                    </label>
                    <div className="relative">
                      <Icon
                        name="search"
                        size={18}
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant"
                      />
                      <input
                        id={`${filterId}-search`}
                        type="search"
                        value={searchInput}
                        onChange={(e) => {
                          setSearchInput(e.target.value);
                          setStatusPage(0);
                        }}
                        placeholder="Buscar por nombre del plato o bebida..."
                        className={`${inputClassName(false)} pl-10`}
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor={`${filterId}-category`}
                      className="text-xs font-bold text-on-surface-variant"
                    >
                      Categoría
                    </label>
                    <select
                      id={`${filterId}-category`}
                      value={categoryId}
                      onChange={(e) => {
                        setCategoryId(e.target.value);
                        setStatusPage(0);
                      }}
                      className={inputClassName(false)}
                    >
                      <option value="">Todas las categorías</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor={`${filterId}-sort`}
                      className="text-xs font-bold text-on-surface-variant"
                    >
                      Ordenar por
                    </label>
                    <select
                      id={`${filterId}-sort`}
                      value={sort}
                      onChange={(e) => {
                        setSort(e.target.value);
                        setStatusPage(0);
                      }}
                      className={inputClassName(false)}
                    >
                      <option value="name,asc">Nombre (A–Z)</option>
                      <option value="stock,asc">Menor stock primero</option>
                      <option value="stock,desc">Mayor stock primero</option>
                      <option value="cost,desc">Mayor costo unitario</option>
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 min-h-[44px]">
                    <div className="inline-flex items-center gap-2">
                      <input
                        id={`${filterId}-availableOnly`}
                        type="checkbox"
                        checked={availableOnly}
                        onChange={(e) => {
                          setAvailableOnly(e.target.checked);
                          setStatusPage(0);
                        }}
                        className="h-4 w-4 rounded border-outline-variant text-primary cursor-pointer"
                      />
                      <label
                        htmlFor={`${filterId}-availableOnly`}
                        className="text-xs font-semibold text-on-surface cursor-pointer select-none"
                      >
                        Solo disponibles
                      </label>
                    </div>

                    {hasActiveStatusFilters && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={resetStatusFilters}
                      >
                        Limpiar
                      </Button>
                    )}
                  </div>
                </search>
              </div>

              {inventoryQuery.isError && (
                <Alert
                  variant="danger"
                  title="No se pudo cargar el inventario"
                  action={
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void inventoryQuery.refetch()}
                    >
                      Reintentar
                    </Button>
                  }
                >
                  {getApiErrorMessage(inventoryQuery.error)}
                </Alert>
              )}

              <DataTable
                caption="Estado actual de stock y costos por producto"
                columns={statusColumns}
                data={inventoryItems}
                keyExtractor={(item) => item.productId}
                isLoading={inventoryQuery.isLoading}
                emptyIcon="inventory_2"
                emptyTitle="No se encontraron productos en inventario"
                emptyDescription={
                  hasActiveStatusFilters
                    ? "Ningún producto coincide con tu búsqueda actual. Prueba limpiando los filtros."
                    : "Crea tus productos primero en el Catálogo; luego aparecerán aquí para registrar sus ingresos de stock."
                }
              />

              {statusPageData && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-on-surface-variant">
                    <label htmlFor={`${filterId}-size`}>Mostrar:</label>
                    <select
                      id={`${filterId}-size`}
                      value={statusSize}
                      onChange={(e) => {
                        setStatusSize(Number(e.target.value));
                        setStatusPage(0);
                      }}
                      className="rounded-lg border border-outline-variant bg-surface-card px-2 py-1 text-xs font-semibold text-on-surface"
                    >
                      <option value={10}>10</option>
                      <option value={20}>20</option>
                      <option value={50}>50</option>
                    </select>
                  </div>

                  <div className="flex-1 min-w-[260px]">
                    <Pagination
                      page={statusPageData.page}
                      totalPages={statusPageData.totalPages}
                      totalElements={statusPageData.totalElements}
                      pageSize={statusPageData.size}
                      first={statusPageData.first}
                      last={statusPageData.last}
                      isLoading={inventoryQuery.isFetching}
                      onPageChange={setStatusPage}
                    />
                  </div>
                </div>
              )}
            </>
          ) : activeTab === "reservations" ? (
            <StockReservationsPanel
              tenantId={activeTenant.id}
              canEdit={canEdit}
              reservations={reservations}
              isLoading={reservationsQuery.isLoading}
              isFetching={reservationsQuery.isFetching}
              isError={reservationsQuery.isError}
              error={reservationsQuery.error}
              onRetry={() => void reservationsQuery.refetch()}
              onFeedback={setFeedback}
            />
          ) : (
            <>
              <div className="rounded-2xl border border-outline-variant/70 bg-surface-card p-4 shadow-level-1">
                <search
                  aria-label="Filtrar historial de ingresos de stock"
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
                >
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor={`${filterId}-entry-product`}
                      className="text-xs font-bold text-on-surface-variant"
                    >
                      Producto
                    </label>
                    <select
                      id={`${filterId}-entry-product`}
                      value={historyProductId}
                      onChange={(e) => {
                        setHistoryProductId(e.target.value);
                        setEntriesPage(0);
                      }}
                      className={inputClassName(false)}
                    >
                      <option value="">Todos los productos</option>
                      {allProducts.map((p) => (
                        <option key={p.productId} value={p.productId}>
                          {p.productName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor={`${filterId}-fromDate`}
                      className="text-xs font-bold text-on-surface-variant"
                    >
                      Desde fecha
                    </label>
                    <input
                      id={`${filterId}-fromDate`}
                      type="date"
                      value={fromDate}
                      onChange={(e) => {
                        setFromDate(e.target.value);
                        setEntriesPage(0);
                      }}
                      className={inputClassName(false)}
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor={`${filterId}-toDate`}
                      className="text-xs font-bold text-on-surface-variant"
                    >
                      Hasta fecha
                    </label>
                    <input
                      id={`${filterId}-toDate`}
                      type="date"
                      value={toDate}
                      onChange={(e) => {
                        setToDate(e.target.value);
                        setEntriesPage(0);
                      }}
                      className={inputClassName(false)}
                    />
                  </div>

                  <div className="flex items-center justify-end min-h-[44px]">
                    {hasActiveEntriesFilters && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={resetEntriesFilters}
                      >
                        Limpiar filtros
                      </Button>
                    )}
                  </div>
                </search>
              </div>

              {entriesQuery.isError && (
                <Alert
                  variant="danger"
                  title="Error al cargar el historial de ingresos"
                  action={
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void entriesQuery.refetch()}
                    >
                      Reintentar
                    </Button>
                  }
                >
                  {getApiErrorMessage(entriesQuery.error)}
                </Alert>
              )}

              <DataTable
                caption="Historial paginado de ingresos de stock y costos unitarios"
                columns={entriesColumns}
                data={stockEntries}
                keyExtractor={(entry) => entry.id}
                isLoading={entriesQuery.isLoading}
                emptyIcon="history"
                emptyTitle="Sin ingresos de stock registrados"
                emptyDescription={
                  hasActiveEntriesFilters
                    ? "No hay ingresos de stock en el rango o producto seleccionado."
                    : "Haz clic en '+ Ingresar stock' para registrar tu primer lote con costo unitario."
                }
              />

              {entriesPageData && (
                <Pagination
                  page={entriesPageData.page}
                  totalPages={entriesPageData.totalPages}
                  totalElements={entriesPageData.totalElements}
                  pageSize={entriesPageData.size}
                  first={entriesPageData.first}
                  last={entriesPageData.last}
                  isLoading={entriesQuery.isFetching}
                  onPageChange={setEntriesPage}
                />
              )}
            </>
          )}
        </div>
      </div>

      {canEdit && tenantId && (
        <RegisterStockEntryDialog
          tenantId={tenantId}
          open={entryDialogOpen}
          preselectedProductId={preselectedProductId}
          products={allProducts}
          onClose={() => {
            setEntryDialogOpen(false);
            setPreselectedProductId(null);
          }}
          onSuccess={(entry) => {
            setFeedback({
              variant: "success",
              message: `Ingreso registrado: +${entry.quantity} uds. de "${entry.productName}" por ${formatCurrencyPEN(entry.totalCost)} (stock actual: ${entry.currentStock} uds.).`,
            });
          }}
        />
      )}
    </div>
  );
};
