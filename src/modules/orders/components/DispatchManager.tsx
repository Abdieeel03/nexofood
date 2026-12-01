"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Icon } from "@/components/ui/Icon";
import { getApiErrorMessage } from "@/lib/api-client";
import {
  DELIVERY_STATUS_META,
  ORDER_STATUS_META,
} from "@/lib/order-state-machine";
import type {
  DispatchDriverSummary,
  DispatchOrderSummary,
} from "@/schemas/driver.schema";
import {
  useAutoDispatchOrderMutation,
  useReassignDispatchOrderMutation,
} from "../mutations/use-dispatch-mutations";
import { useDispatchOverviewQuery } from "../queries/use-dispatch-queries";
import { formatRelativeTimestamp } from "../utils/time";

export interface DispatchManagerProps {
  tenantId: string;
  tenantName: string;
}

type OrderFilterKey = "UNASSIGNED" | "ASSIGNED" | "ALL";

export function DispatchManager({ tenantId, tenantName }: DispatchManagerProps) {
  const [filter, setFilter] = useState<OrderFilterKey>("ALL");
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [reassignTargetOrder, setReassignTargetOrder] =
    useState<DispatchOrderSummary | null>(null);
  const [selectedDriverId, setSelectedDriverId] = useState<string>("");

  const overviewQuery = useDispatchOverviewQuery(tenantId);
  const reassignMutation = useReassignDispatchOrderMutation(tenantId);
  const autoDispatchMutation = useAutoDispatchOrderMutation(tenantId);

  const drivers = useMemo(
    () => overviewQuery.data?.drivers ?? [],
    [overviewQuery.data?.drivers]
  );
  const unassignedOrders = useMemo(
    () => overviewQuery.data?.unassignedOrders ?? [],
    [overviewQuery.data?.unassignedOrders]
  );
  const activeDeliveries = useMemo(
    () => overviewQuery.data?.activeDeliveries ?? [],
    [overviewQuery.data?.activeDeliveries]
  );

  const stats = useMemo(() => {
    const availableDrivers = drivers.filter((d) => d.isAvailable).length;
    const allOrders = [...unassignedOrders, ...activeDeliveries];
    const waitingOrArrived = allOrders.filter(
      (o) =>
        o.deliveryStatus === "ESPERANDO_REPARTIDOR" ||
        o.deliveryStatus === "REPARTIDOR_LLEGO"
    ).length;
    const onRoute = allOrders.filter(
      (o) => o.deliveryStatus === "EN_CAMINO"
    ).length;

    return {
      availableDrivers,
      totalDrivers: drivers.length,
      unassigned: unassignedOrders.length,
      waitingOrArrived,
      onRoute,
    };
  }, [drivers, unassignedOrders, activeDeliveries]);

  const filteredOrders = useMemo(() => {
    if (filter === "UNASSIGNED") return unassignedOrders;
    if (filter === "ASSIGNED") return activeDeliveries;
    return [...unassignedOrders, ...activeDeliveries];
  }, [filter, unassignedOrders, activeDeliveries]);

  const openReassignModal = (order: DispatchOrderSummary) => {
    setActionError(null);
    setActionSuccess(null);
    setReassignTargetOrder(order);
    setSelectedDriverId(order.deliveryStaffId ?? "");
  };

  const handleConfirmReassign = () => {
    if (!reassignTargetOrder || !selectedDriverId) return;
    setActionError(null);
    setActionSuccess(null);
    reassignMutation.mutate(
      { orderId: reassignTargetOrder.id, driverUserId: selectedDriverId },
      {
        onSuccess: (updated) => {
          setActionSuccess(
            `Pedido ${updated.orderNumber} asignado a ${updated.deliveryStaffName || "repartidor"}.`
          );
          setReassignTargetOrder(null);
        },
        onError: (err) => {
          setActionError(getApiErrorMessage(err));
        },
      }
    );
  };

  const handleUnassignOrder = (order: DispatchOrderSummary) => {
    setActionError(null);
    setActionSuccess(null);
    reassignMutation.mutate(
      { orderId: order.id, driverUserId: null },
      {
        onSuccess: (updated) => {
          setActionSuccess(
            `Se liberó al repartidor del pedido ${updated.orderNumber}.`
          );
        },
        onError: (err) => {
          setActionError(getApiErrorMessage(err));
        },
      }
    );
  };

  const handleAutoDispatch = (order: DispatchOrderSummary) => {
    setActionError(null);
    setActionSuccess(null);
    autoDispatchMutation.mutate(
      { orderId: order.id },
      {
        onSuccess: (updated) => {
          setActionSuccess(
            updated.deliveryStaffName
              ? `Pedido ${updated.orderNumber} asignado automáticamente a ${updated.deliveryStaffName}.`
              : `Se envió solicitud al repartidor disponible más cercano para ${updated.orderNumber}.`
          );
        },
        onError: (err) => {
          setActionError(getApiErrorMessage(err));
        },
      }
    );
  };

  return (
    <div className="space-y-6 pb-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-on-surface">
            Gestión de Despacho y Repartidores
          </h1>
          <p className="mt-1 text-sm text-on-surface-variant flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              Control manual de colas y reasignaciones en {tenantName}
            </span>
            {overviewQuery.dataUpdatedAt > 0 && (
              <span className="inline-flex items-center gap-1 text-xs text-outline tabular-nums">
                <Icon name="sync" size={13} />
                <span>
                  Actualizado{" "}
                  {formatRelativeTimestamp(overviewQuery.dataUpdatedAt)}
                </span>
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/orders"
            className="inline-flex items-center gap-1.5 rounded-xl border border-outline-variant bg-surface-card px-3 py-2 text-xs font-semibold text-on-surface hover:bg-surface-container-low hover:text-primary"
          >
            <Icon name="receipt_long" size={16} />
            <span>Pedidos</span>
          </Link>
          <Link
            href="/tracking"
            className="inline-flex items-center gap-1.5 rounded-xl border border-outline-variant bg-surface-card px-3 py-2 text-xs font-semibold text-on-surface hover:bg-surface-container-low hover:text-primary"
          >
            <Icon name="share_location" size={16} />
            <span>Mapa en vivo</span>
          </Link>
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon="refresh"
            iconPosition="left"
            isLoading={overviewQuery.isFetching}
            onClick={() => overviewQuery.refetch()}
          >
            Actualizar
          </Button>
        </div>
      </header>

      {/* KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-outline-variant/70 bg-surface-card p-4 shadow-level-1">
          <p className="text-xs font-semibold text-on-surface-variant">
            Repartidores disponibles
          </p>
          <p className="mt-1 text-2xl font-extrabold text-primary tabular-nums">
            {stats.availableDrivers}{" "}
            <span className="text-sm font-semibold text-on-surface-variant">
              / {stats.totalDrivers}
            </span>
          </p>
        </div>
        <div className="rounded-2xl border border-outline-variant/70 bg-surface-card p-4 shadow-level-1">
          <p className="text-xs font-semibold text-on-surface-variant">
            Pedidos sin repartidor
          </p>
          <p className="mt-1 text-2xl font-extrabold text-on-surface tabular-nums">
            {stats.unassigned}
          </p>
        </div>
        <div className="rounded-2xl border border-outline-variant/70 bg-surface-card p-4 shadow-level-1">
          <p className="text-xs font-semibold text-on-surface-variant">
            Esperando / En local
          </p>
          <p className="mt-1 text-2xl font-extrabold text-on-surface tabular-nums">
            {stats.waitingOrArrived}
          </p>
        </div>
        <div className="rounded-2xl border border-outline-variant/70 bg-surface-card p-4 shadow-level-1">
          <p className="text-xs font-semibold text-on-surface-variant">
            En camino al cliente
          </p>
          <p className="mt-1 text-2xl font-extrabold text-primary tabular-nums">
            {stats.onRoute}
          </p>
        </div>
      </section>

      {actionError && (
        <Alert
          variant="danger"
          title="Error en gestión de despacho"
          onDismiss={() => setActionError(null)}
        >
          {actionError}
        </Alert>
      )}
      {actionSuccess && (
        <Alert
          variant="success"
          title="Despacho actualizado"
          onDismiss={() => setActionSuccess(null)}
        >
          {actionSuccess}
        </Alert>
      )}

      {overviewQuery.isLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 animate-pulse">
          <div className="lg:col-span-5 h-72 rounded-2xl bg-surface-card border border-outline-variant/60" />
          <div className="lg:col-span-7 h-72 rounded-2xl bg-surface-card border border-outline-variant/60" />
        </div>
      ) : overviewQuery.isError ? (
        <Alert
          variant="danger"
          title="No se pudo cargar el panel de despacho"
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => overviewQuery.refetch()}
            >
              Reintentar
            </Button>
          }
        >
          {getApiErrorMessage(overviewQuery.error)}
        </Alert>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Columna izquierda: Repartidores y su carga actual */}
          <section
            aria-label="Repartidores del restaurante"
            className="lg:col-span-5 rounded-2xl border border-outline-variant/70 bg-surface-card p-4 sm:p-5 shadow-level-1 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-on-surface flex items-center gap-2">
                <Icon name="two_wheeler" size={20} className="text-primary" />
                <span>Repartidores ({drivers.length})</span>
              </h2>
            </div>

            {drivers.length === 0 ? (
              <p className="text-sm text-on-surface-variant py-6 text-center">
                No hay miembros activos con rol Repartidor en este restaurante.
              </p>
            ) : (
              <div className="space-y-3">
                {drivers.map((driver: DispatchDriverSummary) => (
                  <div
                    key={driver.userId}
                    className="rounded-xl border border-outline-variant/60 bg-surface-container-low/40 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-on-surface truncate">
                          {driver.fullName}
                        </p>
                        <p className="text-xs text-on-surface-variant truncate">
                          {driver.phone || driver.email}
                        </p>
                      </div>
                      <Badge
                        variant={driver.isAvailable ? "success" : "neutral"}
                        size="sm"
                        dot
                      >
                        {driver.isAvailable ? "Disponible" : "No disponible"}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-on-surface-variant">
                      <span className="inline-flex items-center gap-1 rounded-full bg-surface-card border border-outline-variant/60 px-2.5 py-0.5 font-semibold tabular-nums">
                        Pedidos: {driver.activeOrderCount}
                      </span>
                      {driver.pendingOfferCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-mint-subtle px-2.5 py-0.5 font-semibold text-primary tabular-nums">
                          Ofertas en cola: {driver.pendingOfferCount}
                        </span>
                      )}
                      {typeof driver.distanceToStoreKm === "number" && (
                        <span className="inline-flex items-center gap-1 text-xs tabular-nums">
                          <Icon name="near_me" size={13} className="text-primary" />
                          {driver.distanceToStoreKm.toFixed(1)} km del local
                        </span>
                      )}
                    </div>

                    {driver.assignedOrders.length > 0 && (
                      <div className="space-y-2 pt-1 border-t border-outline-variant/40">
                        {driver.assignedOrders.map((ord) => {
                          const dMeta = DELIVERY_STATUS_META[ord.deliveryStatus];
                          return (
                            <div
                              key={ord.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-card border border-outline-variant/50 px-2.5 py-2"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-extrabold text-on-surface tabular-nums">
                                    {ord.orderNumber}
                                  </span>
                                  <Badge variant={dMeta.variant} size="sm">
                                    {dMeta.label}
                                  </Badge>
                                </div>
                                <p className="text-[11px] text-on-surface-variant truncate max-w-[200px]">
                                  {ord.deliveryAddress || ord.customerFullName}
                                </p>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => openReassignModal(ord)}
                                  className="rounded-lg border border-outline-variant px-2 py-1 text-[11px] font-bold text-primary hover:bg-mint-subtle/50 cursor-pointer"
                                >
                                  Reasignar
                                </button>
                                <button
                                  type="button"
                                  disabled={reassignMutation.isPending}
                                  onClick={() => handleUnassignOrder(ord)}
                                  className="rounded-lg border border-outline-variant px-2 py-1 text-[11px] font-bold text-error hover:bg-error-container/40 cursor-pointer disabled:opacity-50"
                                >
                                  Liberar
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Columna derecha: Pedidos con delivery */}
          <section
            aria-label="Pedidos con delivery activos"
            className="lg:col-span-7 rounded-2xl border border-outline-variant/70 bg-surface-card p-4 sm:p-5 shadow-level-1 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-on-surface flex items-center gap-2">
                <Icon name="local_shipping" size={20} className="text-primary" />
                <span>Pedidos con Delivery ({filteredOrders.length})</span>
              </h2>

              <div className="flex items-center gap-1.5">
                {(
                  [
                    { key: "ALL", label: "Todos" },
                    { key: "UNASSIGNED", label: `Sin asignar (${unassignedOrders.length})` },
                    { key: "ASSIGNED", label: `Asignados (${activeDeliveries.length})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    aria-pressed={filter === tab.key}
                    onClick={() => setFilter(tab.key)}
                    className={`rounded-full px-3 py-1 text-xs font-bold border transition-colors cursor-pointer ${
                      filter === tab.key
                        ? "border-primary bg-primary text-on-primary"
                        : "border-outline-variant bg-surface-container-low text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredOrders.length === 0 ? (
              <p className="text-sm text-on-surface-variant py-8 text-center">
                No hay pedidos con delivery en este filtro.
              </p>
            ) : (
              <div className="space-y-3">
                {filteredOrders.map((order) => {
                  const orderMeta = ORDER_STATUS_META[order.status];
                  const delMeta = DELIVERY_STATUS_META[order.deliveryStatus];
                  const isUnassigned = !order.deliveryStaffId;
                  const canAutoDispatch =
                    isUnassigned && order.status === "LISTO_PARA_ENTREGA";

                  return (
                    <article
                      key={order.id}
                      className="rounded-xl border border-outline-variant/70 bg-surface-container-low/40 p-3.5 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-base font-extrabold text-on-surface tabular-nums">
                              {order.orderNumber}
                            </span>
                            <Badge variant={orderMeta.variant} size="sm">
                              {orderMeta.label}
                            </Badge>
                            <Badge variant={delMeta.variant} size="sm" dot>
                              {delMeta.label}
                            </Badge>
                          </div>
                          <p className="text-xs font-semibold text-on-surface">
                            {order.customerFullName || "Comensal"}
                            {order.customerPhone ? ` · ${order.customerPhone}` : ""}
                          </p>
                          <p className="text-xs text-on-surface-variant">
                            {order.deliveryAddress || "Sin dirección"}
                          </p>
                        </div>

                        <div className="text-right text-xs text-on-surface-variant shrink-0">
                          <p className="tabular-nums">
                            {formatRelativeTimestamp(order.createdAt)}
                          </p>
                          {order.deliveryStaffName ? (
                            <p className="mt-1 font-bold text-primary">
                              Repartidor: {order.deliveryStaffName}
                            </p>
                          ) : order.pendingOfferDriverName ? (
                            <p className="mt-1 font-semibold text-on-surface">
                              En cola → {order.pendingOfferDriverName}
                            </p>
                          ) : (
                            <p className="mt-1 font-semibold text-error">
                              Sin repartidor
                            </p>
                          )}
                          {order.rejectedOfferCount > 0 && (
                            <p className="text-[11px] text-outline">
                              Rechazada {order.rejectedOfferCount} vez
                              {order.rejectedOfferCount === 1 ? "" : "es"}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-outline-variant/40">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          icon="swap_horiz"
                          iconPosition="left"
                          onClick={() => openReassignModal(order)}
                        >
                          {isUnassigned ? "Asignar repartidor" : "Reasignar"}
                        </Button>

                        {!isUnassigned && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            icon="person_remove"
                            iconPosition="left"
                            isLoading={reassignMutation.isPending}
                            onClick={() => handleUnassignOrder(order)}
                          >
                            Liberar
                          </Button>
                        )}

                        {canAutoDispatch && (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            icon="bolt"
                            iconPosition="left"
                            isLoading={autoDispatchMutation.isPending}
                            onClick={() => handleAutoDispatch(order)}
                          >
                            Auto-asignar / Enviar a cola
                          </Button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      <Dialog
        open={Boolean(reassignTargetOrder)}
        onClose={() => setReassignTargetOrder(null)}
        size="sm"
        title={
          reassignTargetOrder
            ? `Asignar repartidor · ${reassignTargetOrder.orderNumber}`
            : "Asignar repartidor"
        }
        description="Selecciona un repartidor activo para asignar o reasignar este pedido."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={reassignMutation.isPending}
              onClick={() => setReassignTargetOrder(null)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              isLoading={reassignMutation.isPending}
              disabled={!selectedDriverId}
              onClick={handleConfirmReassign}
            >
              Guardar asignación
            </Button>
          </>
        }
      >
        <div className="space-y-2">
          {drivers.length === 0 ? (
            <p className="text-sm text-on-surface-variant">
              No hay repartidores activos disponibles en este restaurante.
            </p>
          ) : (
            drivers.map((driver) => {
              const isSelected = selectedDriverId === driver.userId;
              return (
                <label
                  key={driver.userId}
                  className={`flex items-center justify-between gap-3 rounded-xl border p-3 cursor-pointer transition-colors ${
                    isSelected
                      ? "border-primary bg-mint-subtle/40"
                      : "border-outline-variant bg-surface-card hover:border-primary/60"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <input
                      type="radio"
                      name="dispatch-driver"
                      value={driver.userId}
                      checked={isSelected}
                      onChange={() => setSelectedDriverId(driver.userId)}
                      className="accent-primary"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-on-surface truncate">
                        {driver.fullName}
                      </p>
                      <p className="text-xs text-on-surface-variant tabular-nums">
                        {driver.activeOrderCount} pedido(s) activo(s)
                        {typeof driver.distanceToStoreKm === "number"
                          ? ` · ${driver.distanceToStoreKm.toFixed(1)} km`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <Badge
                    variant={driver.isAvailable ? "success" : "neutral"}
                    size="sm"
                  >
                    {driver.isAvailable ? "Disponible" : "No disp."}
                  </Badge>
                </label>
              );
            })
          )}
        </div>
      </Dialog>
    </div>
  );
}
