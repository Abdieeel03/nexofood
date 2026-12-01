"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { getApiErrorMessage } from "@/lib/api-client";
import { ORDER_STATUS_META } from "@/lib/order-state-machine";
import {
  canCreateTableOrder,
  canViewOrders,
  getDefaultRoleHomePath,
} from "@/lib/permissions";
import { useSessionTenant } from "@/modules/app/components/SessionTenantProvider";
import { CancelOrderDialog } from "@/modules/orders/components/CancelOrderDialog";
import {
  OrderHistoryFiltersBar,
  type OrderHistoryFilterValues,
} from "@/modules/orders/components/OrderHistoryFiltersBar";
import { OrdersTableView } from "@/modules/orders/components/OrdersTableView";
import { TicketAuditDrawer } from "@/modules/orders/components/TicketAuditDrawer";
import { useUpdateOrderStatusMutation } from "@/modules/orders/mutations/use-order-mutations";
import { useOrdersQuery } from "@/modules/orders/queries/use-saas-orders-query";
import type { OrdersListParams } from "@/modules/orders/services/orders.service";
import { localDateTimeToUtcIso } from "@/modules/orders/utils/time";
import type { OrderStatus } from "@/schemas/common.schema";
import type { OrderResponse } from "@/schemas/order.schema";

const INITIAL_HISTORY_FILTERS: OrderHistoryFilterValues = {
  search: "",
  deliveryType: "ALL",
  status: "ALL",
  fromDateLocal: "",
  toDateLocal: "",
  size: 20,
};

export default function OrderHistoryPage() {
  const { user, activeTenant, activeRole, systemRole, isLoadingTenant } =
    useSessionTenant();

  const [filters, setFilters] = useState<OrderHistoryFilterValues>(
    INITIAL_HISTORY_FILTERS
  );
  const [page, setPage] = useState(0);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [cancelOrder, setCancelOrder] = useState<OrderResponse | null>(null);
  const [transitionError, setTransitionError] = useState<string | null>(null);

  const queryParams: OrdersListParams = useMemo(
    () => ({
      search: filters.search.trim() || undefined,
      deliveryType:
        filters.deliveryType === "ALL" ? undefined : filters.deliveryType,
      status: filters.status === "ALL" ? undefined : filters.status,
      fromDate: localDateTimeToUtcIso(filters.fromDateLocal),
      toDate: localDateTimeToUtcIso(filters.toDateLocal),
      page,
      size: filters.size,
      sort: "createdAt,desc",
    }),
    [filters, page]
  );

  const hasAccess = canViewOrders(activeRole, systemRole);
  const ordersQuery = useOrdersQuery(
    activeTenant?.id,
    queryParams,
    Boolean(activeTenant) && hasAccess,
    { refetchInterval: false }
  );

  const updateStatusMutation = useUpdateOrderStatusMutation(activeTenant?.id);

  if (isLoadingTenant) {
    return (
      <div className="space-y-6 animate-pulse" aria-busy="true">
        <div className="h-14 rounded-2xl bg-surface-container" />
        <div className="h-28 rounded-2xl bg-surface-container" />
        <div className="h-96 rounded-2xl bg-surface-container" />
      </div>
    );
  }

  if (!activeTenant) {
    return (
      <div className="rounded-2xl border border-outline-variant/70 bg-surface-card p-8 text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-container text-primary">
          <Icon name="storefront" size={28} />
        </div>
        <div className="space-y-1">
          <h1 className="text-xl font-extrabold text-on-surface">
            No hay restaurante activo
          </h1>
          <p className="text-sm text-on-surface-variant max-w-md mx-auto">
            Selecciona un restaurante para consultar su historial de pedidos.
          </p>
        </div>
      </div>
    );
  }

  if (!hasAccess) {
    const homeHref = getDefaultRoleHomePath(activeRole, systemRole);
    return (
      <Alert
        variant="danger"
        title="Acceso restringido"
        action={
          <Link
            href={homeHref}
            className="inline-flex items-center gap-1.5 text-xs font-bold underline"
          >
            Ir a mi vista operativa
          </Link>
        }
      >
        El historial de pedidos de <strong>{activeTenant.name}</strong> está
        restringido a propietarios y administradores.
      </Alert>
    );
  }

  const filteredPageData = ordersQuery.data
    ? activeRole === "MESERO"
      ? {
          ...ordersQuery.data,
          content: ordersQuery.data.content.filter(
            (order) => order.deliveryType !== "DELIVERY"
          ),
        }
      : ordersQuery.data
    : undefined;

  const totalElements = ordersQuery.data?.totalElements ?? 0;

  const handleTransitionStatus = (orderId: string, nextStatus: OrderStatus) => {
    setTransitionError(null);
    updateStatusMutation.mutate(
      { orderId, status: nextStatus },
      {
        onSuccess: () => {
          if (nextStatus === "CANCELADO") {
            setCancelOrder(null);
          }
        },
        onError: (err) => {
          setTransitionError(
            `${getApiErrorMessage(err)} (No se aplicó el cambio a "${ORDER_STATUS_META[nextStatus].label}").`
          );
        },
      }
    );
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-on-surface">
            Historial de Pedidos
          </h1>
          <p className="mt-1 text-sm text-on-surface-variant flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              Archivo completo paginado de {activeTenant.name}
            </span>
            {ordersQuery.data && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-on-surface-variant tabular-nums">
                <Icon name="receipt_long" size={14} />
                <span>{totalElements} pedido(s) encontrados</span>
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canCreateTableOrder(activeRole, systemRole) && (
            <Link
              href="/orders/table"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-primary text-xs font-bold text-on-primary hover:bg-on-primary-fixed-variant transition-colors"
            >
              <Icon name="table_restaurant" size={16} />
              <span>Registrar mesa</span>
            </Link>
          )}

          <Link
            href="/orders"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-outline-variant bg-surface-card text-xs font-semibold text-on-surface hover:bg-surface-container-low hover:text-primary transition-colors"
          >
            <Icon name="view_kanban" size={16} />
            <span>Pedidos y Comandas</span>
          </Link>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => ordersQuery.refetch()}
            isLoading={ordersQuery.isFetching}
            icon="refresh"
            iconPosition="left"
          >
            Actualizar
          </Button>
        </div>
      </header>

      <OrderHistoryFiltersBar
        filters={filters}
        onApply={(next) => {
          setFilters(next);
          setPage(0);
        }}
        onReset={() => {
          setFilters(INITIAL_HISTORY_FILTERS);
          setPage(0);
        }}
        excludeDelivery={activeRole === "MESERO"}
      />

      {transitionError && (
        <Alert
          variant="danger"
          title="Transición de estado rechazada"
          onDismiss={() => setTransitionError(null)}
        >
          {transitionError}
        </Alert>
      )}

      <OrdersTableView
        pageData={filteredPageData}
        activeRole={activeRole}
        systemRole={systemRole}
        actorUserId={user.id}
        isLoading={ordersQuery.isLoading}
        isError={ordersQuery.isError}
        errorMessage={
          ordersQuery.error ? getApiErrorMessage(ordersQuery.error) : undefined
        }
        isUpdating={updateStatusMutation.isPending}
        onRetry={() => ordersQuery.refetch()}
        onPageChange={setPage}
        onSelectOrder={(order) => setSelectedOrderId(order.id)}
        onTransitionStatus={handleTransitionStatus}
      />

      <TicketAuditDrawer
        tenantId={activeTenant.id}
        orderId={selectedOrderId}
        activeRole={activeRole}
        systemRole={systemRole}
        actorUserId={user.id}
        onClose={() => setSelectedOrderId(null)}
      />

      <CancelOrderDialog
        order={cancelOrder}
        isSubmitting={updateStatusMutation.isPending}
        errorMessage={
          cancelOrder && updateStatusMutation.isError
            ? getApiErrorMessage(updateStatusMutation.error)
            : null
        }
        onClose={() => setCancelOrder(null)}
        onConfirm={(id) => handleTransitionStatus(id, "CANCELADO")}
      />
    </div>
  );
}
