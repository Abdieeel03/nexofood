"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Alert } from "@/components/ui/Alert";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Icon } from "@/components/ui/Icon";
import { TrackingMap } from "@/components/ui/TrackingMap";
import { getApiErrorMessage } from "@/lib/api-client";
import {
  canSendDriverLocation,
  canViewDeliveries,
  canViewOrders,
} from "@/lib/permissions";
import { DriverGpsTelemetryCard } from "@/modules/tracking/components/DriverGpsTelemetryCard";
import { useDriverOrderTrackingQuery } from "@/modules/tracking/queries/use-tracking-queries";
import type { TenantStaffRole, UserSystemRole } from "@/schemas/common.schema";
import type {
  DriverOrderResponse,
  DriverOrderStatus,
  DriverTargetStatus,
} from "@/schemas/driver.schema";
import type { DeliveryTrackingResponse } from "@/schemas/tracking.schema";
import { useUpdateDriverOrderStatusMutation } from "../mutations/use-order-mutations";
import { useDriverOrdersQuery } from "../queries/use-saas-orders-query";
import { formatRelativeTimestamp } from "../utils/time";
import { NavigationLinksButton } from "./NavigationLinksButton";

export interface DeliveriesBoardProps {
  tenantId: string;
  tenantName: string;
  activeRole: TenantStaffRole | null;
  systemRole: UserSystemRole;
  actorUserId: string;
}

type DeliveryTabKey =
  | "ACTIVE"
  | "LISTO_PARA_ENTREGA"
  | "EN_CAMINO"
  | "ENTREGADO"
  | "ALL";

const DRIVER_STATUS_BADGE: Record<
  DriverOrderStatus,
  { label: string; variant: BadgeVariant }
> = {
  EN_PREPARACION: { label: "En preparación", variant: "info" },
  LISTO_PARA_ENTREGA: { label: "Listo para recoger", variant: "primary" },
  EN_CAMINO: { label: "En ruta al cliente", variant: "secondary" },
  ENTREGADO: { label: "Entregado", variant: "success" },
};

function hasValidCoords(
  lat?: number | null,
  lng?: number | null
): lat is number {
  return (
    typeof lat === "number" &&
    Number.isFinite(lat) &&
    typeof lng === "number" &&
    Number.isFinite(lng)
  );
}

function buildGoogleMapsDirUrl(
  lat?: number | null,
  lng?: number | null,
  address?: string | null
): string | null {
  if (hasValidCoords(lat, lng)) {
    return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
  }
  const trimmed = address?.trim();
  if (trimmed) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(trimmed)}&travelmode=driving`;
  }
  return null;
}

interface DeliveryOrderCardProps {
  tenantId: string;
  tenantName: string;
  order: DriverOrderResponse;
  activeRole: TenantStaffRole | null;
  systemRole: UserSystemRole;
  actorUserId: string;
  isUpdatingThis: boolean;
  isAnyUpdating: boolean;
  onStartRoute: (orderId: string) => void;
  onRequestDeliver: (order: DriverOrderResponse) => void;
}

function DeliveryOrderCard({
  tenantId,
  tenantName,
  order,
  activeRole,
  systemRole,
  actorUserId,
  isUpdatingThis,
  isAnyUpdating,
  onStartRoute,
  onRequestDeliver,
}: DeliveryOrderCardProps) {
  const [liveTrackingOverride, setLiveTrackingOverride] =
    useState<DeliveryTrackingResponse | null>(null);
  const [showMobileMap, setShowMobileMap] = useState(false);
  const [isProductsOpen, setIsProductsOpen] = useState(
    () => order.items.length <= 2
  );

  const isReadyForPickup = order.status === "LISTO_PARA_ENTREGA";
  const isInRoute = order.status === "EN_CAMINO";
  const isDelivered = order.status === "ENTREGADO";
  const isActiveDelivery = isReadyForPickup || isInRoute;
  const isPickupCompleted = isInRoute || isDelivered;

  const trackingQuery = useDriverOrderTrackingQuery(
    tenantId,
    order.id,
    false,
    isInRoute
  );

  const currentTracking = isInRoute
    ? (liveTrackingOverride ?? trackingQuery.data ?? null)
    : null;

  const statusMeta = DRIVER_STATUS_BADGE[order.status];
  const canOperate = canViewDeliveries(activeRole, systemRole);
  const canStartRoute = canOperate && isReadyForPickup;
  const canConfirmDelivery = canOperate && isInRoute;

  const showTelemetry =
    isInRoute &&
    canSendDriverLocation(activeRole, systemRole, actorUserId, actorUserId);

  const effectiveStoreLat =
    currentTracking?.storeLatitude ?? order.pickupLatitude ?? null;
  const effectiveStoreLng =
    currentTracking?.storeLongitude ?? order.pickupLongitude ?? null;
  const effectiveDestLat =
    currentTracking?.destinationLatitude ?? order.deliveryLatitude ?? null;
  const effectiveDestLng =
    currentTracking?.destinationLongitude ?? order.deliveryLongitude ?? null;

  const pickupMapUrl = buildGoogleMapsDirUrl(
    order.pickupLatitude,
    order.pickupLongitude,
    order.pickupAddress
  );

  const displayMinutes =
    currentTracking?.etaMinutes ?? order.estimatedDeliveryMinutes ?? null;
  const displayDistanceKm =
    currentTracking?.remainingDistanceKm ?? order.estimatedDistanceKm ?? null;

  const etaSummaryParts: string[] = [];
  if (displayMinutes !== null) {
    etaSummaryParts.push(`~${displayMinutes} min`);
  }
  if (displayDistanceKm !== null) {
    etaSummaryParts.push(`${displayDistanceKm.toFixed(1)} km`);
  }
  const etaSummary = etaSummaryParts.join(" · ");

  const storeDisplayName = order.pickupStoreName || tenantName;

  return (
    <article className="overflow-hidden rounded-2xl border border-outline-variant bg-surface-card p-4 sm:p-5 shadow-level-1 space-y-4">
      {/* Cabecera compacta y escaneable */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/50 pb-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <h2 className="text-lg sm:text-xl font-extrabold text-on-surface tabular-nums">
            {order.orderNumber}
          </h2>
          <Badge variant={statusMeta.variant} size="sm" dot>
            {statusMeta.label}
          </Badge>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold text-on-surface-variant tabular-nums">
          {etaSummary ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-container-low px-2.5 py-1 text-on-surface font-bold">
              <Icon name="schedule" size={14} className="text-primary" />
              <span>{etaSummary}</span>
            </span>
          ) : null}
          {order.deliveredAt ? (
            <span>Entregado {formatRelativeTimestamp(order.deliveredAt)}</span>
          ) : order.dispatchedAt ? (
            <span>Salió {formatRelativeTimestamp(order.dispatchedAt)}</span>
          ) : (
            <span>{formatRelativeTimestamp(order.createdAt)}</span>
          )}
        </div>
      </div>

      {/* Dos pasos visuales claros (1 columna en móvil, 2 columnas en desktop) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {/* Columna izquierda: Paso 1 + Paso 2 */}
        <div className="space-y-3">
          {/* Paso 1 · Recoger en local */}
          {isPickupCompleted ? (
            <div className="rounded-xl border border-primary/25 bg-mint-subtle/20 px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Icon
                  name="check_circle"
                  size={18}
                  className="text-primary shrink-0"
                />
                <p className="text-xs sm:text-sm font-semibold text-on-surface truncate">
                  Paso 1 · Recogido en {storeDisplayName}
                </p>
              </div>
              {pickupMapUrl && !isDelivered && (
                <a
                  href={pickupMapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline shrink-0 py-1"
                >
                  <span>Mapa al local</span>
                  <Icon name="open_in_new" size={13} />
                </a>
              )}
            </div>
          ) : (
            <section
              aria-label="Paso 1: Recoger en local"
              className={`rounded-xl border p-3.5 space-y-2 transition-colors ${
                isReadyForPickup
                  ? "border-primary/50 bg-mint-subtle/30 ring-1 ring-primary/20"
                  : "border-outline-variant/70 bg-surface-container-low/50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-primary">
                  <Icon name="storefront" size={16} />
                  <span>Paso 1 · Recoger en local</span>
                </span>
                {isReadyForPickup && (
                  <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-bold text-primary">
                    Siguiente
                  </span>
                )}
              </div>

              <div className="space-y-1">
                <p className="text-base font-bold text-on-surface leading-snug">
                  {storeDisplayName}
                </p>
                {order.pickupAddress && (
                  <p className="text-sm text-on-surface-variant leading-snug">
                    {order.pickupAddress}
                  </p>
                )}
              </div>

              {(pickupMapUrl || order.pickupPhone) && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {pickupMapUrl && (
                    <a
                      href={pickupMapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-card px-3 py-1.5 text-xs font-bold text-primary hover:border-primary"
                    >
                      <Icon name="directions" size={14} />
                      <span>Mapa al local</span>
                      <Icon name="open_in_new" size={12} />
                    </a>
                  )}
                  {order.pickupPhone && (
                    <a
                      href={`tel:${order.pickupPhone}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-card px-3 py-1.5 text-xs font-bold text-on-surface hover:border-primary tabular-nums"
                    >
                      <Icon name="call" size={14} className="text-primary" />
                      <span>{order.pickupPhone}</span>
                    </a>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Paso 2 · Entregar al cliente */}
          <section
            aria-label="Paso 2: Entregar al cliente"
            className={`rounded-xl border p-3.5 space-y-3 transition-colors ${
              isInRoute
                ? "border-primary/50 bg-mint-subtle/30 ring-1 ring-primary/20"
                : "border-outline-variant/70 bg-surface-container-low/40"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-on-surface-variant">
                <Icon
                  name="location_on"
                  size={16}
                  className="text-secondary-container"
                />
                <span>Paso 2 · Entregar al cliente</span>
              </span>
              {isInRoute && (
                <span className="rounded-full bg-secondary-container/15 px-2 py-0.5 text-[11px] font-bold text-secondary-container">
                  En curso
                </span>
              )}
            </div>

            {/* Cliente + botón táctil Llamar */}
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-on-surface-variant">
                  Cliente
                </p>
                <p className="text-base font-bold text-on-surface truncate">
                  {order.customerFullName || "Comensal"}
                </p>
              </div>

              {order.customerPhone ? (
                <a
                  href={`tel:${order.customerPhone}`}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary text-on-primary px-4 min-h-[44px] text-sm font-bold shadow-sm hover:opacity-95 shrink-0"
                >
                  <Icon name="call" size={18} />
                  <span>Llamar</span>
                </a>
              ) : (
                <span className="text-xs text-on-surface-variant shrink-0">
                  Sin teléfono
                </span>
              )}
            </div>

            {/* Dirección grande y legible */}
            <div className="rounded-lg bg-surface-card/90 border border-outline-variant/50 p-3 space-y-1">
              <p className="text-xs font-semibold text-on-surface-variant">
                Dirección de entrega
              </p>
              <p className="text-base font-bold text-on-surface leading-snug">
                {order.deliveryAddress || "Dirección no especificada"}
              </p>
            </div>

            {/* Nota destacada del pedido */}
            {order.notes && (
              <Alert variant="info" title="Nota del cliente">
                {order.notes}
              </Alert>
            )}

            {/* Navegación cómoda (Google Maps / Waze) */}
            {!isDelivered && (
              <div className="pt-0.5">
                <NavigationLinksButton
                  latitude={order.deliveryLatitude}
                  longitude={order.deliveryLongitude}
                  address={order.deliveryAddress}
                  className="gap-2.5 [&_a]:min-h-[42px] [&_a]:px-3.5 [&_a]:py-2 [&_a]:text-sm [&_a]:rounded-xl"
                />
              </div>
            )}
          </section>
        </div>

        {/* Columna derecha: Productos colapsables + Mapa + Ubicación en vivo */}
        <div className="space-y-3">
          {/* Productos del pedido colapsables */}
          <details
            open={isProductsOpen}
            onToggle={(e) => setIsProductsOpen(e.currentTarget.open)}
            className="group rounded-xl border border-outline-variant/70 bg-surface-container-low/30"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-3 text-sm font-bold text-on-surface select-none [&::-webkit-details-marker]:hidden">
              <span className="inline-flex items-center gap-2">
                <Icon
                  name="receipt_long"
                  size={17}
                  className="text-primary"
                />
                <span>Productos del pedido ({order.items.length})</span>
              </span>
              <Icon
                name="expand_more"
                size={20}
                className="text-on-surface-variant transition-transform group-open:rotate-180"
              />
            </summary>

            <ul className="divide-y divide-outline-variant/40 border-t border-outline-variant/50 text-sm">
              {order.items.map((item) => (
                <li key={item.id} className="px-3.5 py-2.5">
                  <p className="font-semibold text-on-surface">
                    <strong className="tabular-nums text-primary">
                      {item.quantity}×
                    </strong>{" "}
                    {item.productName}
                  </p>
                  {item.notes && (
                    <p className="mt-0.5 text-xs font-medium text-[#92400e]">
                      Nota: {item.notes}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </details>

          {/* Barra móvil limpia de ubicación en vivo */}
          {showTelemetry && (
            <DriverGpsTelemetryCard
              tenantId={tenantId}
              orderId={order.id}
              orderNumber={order.orderNumber}
              onLocationUpdated={setLiveTrackingOverride}
            />
          )}

          {/* Mapa: oculto detrás de botón en móvil (< md), visible directo en md+ cuando está EN_CAMINO */}
          {isActiveDelivery && (
            <div className="space-y-2">
              <div className="md:hidden space-y-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  fullWidth
                  icon={showMobileMap ? "expand_less" : "map"}
                  iconPosition="left"
                  className="min-h-[44px]"
                  onClick={() => setShowMobileMap((prev) => !prev)}
                >
                  {showMobileMap ? "Ocultar mapa" : "Ver mapa aquí"}
                </Button>

                {showMobileMap && (
                  <TrackingMap
                    storeLatitude={effectiveStoreLat}
                    storeLongitude={effectiveStoreLng}
                    storeName={storeDisplayName}
                    destinationLatitude={effectiveDestLat}
                    destinationLongitude={effectiveDestLng}
                    deliveryAddress={order.deliveryAddress}
                    driverLatitude={currentTracking?.driverLatitude}
                    driverLongitude={currentTracking?.driverLongitude}
                    driverName={currentTracking?.driverName ?? "Tu ubicación"}
                    heading={currentTracking?.heading}
                    stale={currentTracking?.stale}
                    heightClassName="h-64"
                  />
                )}
              </div>

              {isInRoute && (
                <div className="hidden md:block space-y-1.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                    Mapa de ruta y entrega
                  </p>
                  <TrackingMap
                    storeLatitude={effectiveStoreLat}
                    storeLongitude={effectiveStoreLng}
                    storeName={storeDisplayName}
                    destinationLatitude={effectiveDestLat}
                    destinationLongitude={effectiveDestLng}
                    deliveryAddress={order.deliveryAddress}
                    driverLatitude={currentTracking?.driverLatitude}
                    driverLongitude={currentTracking?.driverLongitude}
                    driverName={currentTracking?.driverName ?? "Tu ubicación"}
                    heading={currentTracking?.heading}
                    stale={currentTracking?.stale}
                    heightClassName="h-72"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Botón principal ancho completo y grande al pie */}
      {(canStartRoute || canConfirmDelivery) && (
        <div className="pt-1 border-t border-outline-variant/40">
          {canStartRoute && (
            <Button
              type="button"
              variant="primary"
              size="lg"
              fullWidth
              className="min-h-[48px]"
              icon="two_wheeler"
              iconPosition="left"
              isLoading={isUpdatingThis}
              disabled={isAnyUpdating}
              onClick={() => onStartRoute(order.id)}
            >
              Recogí el pedido · Iniciar ruta
            </Button>
          )}

          {canConfirmDelivery && (
            <Button
              type="button"
              variant="secondary"
              size="lg"
              fullWidth
              className="min-h-[48px]"
              icon="check_circle"
              iconPosition="left"
              disabled={isAnyUpdating}
              onClick={() => onRequestDeliver(order)}
            >
              Confirmar entrega
            </Button>
          )}
        </div>
      )}
    </article>
  );
}

export function DeliveriesBoard({
  tenantId,
  tenantName,
  activeRole,
  systemRole,
  actorUserId,
}: DeliveriesBoardProps) {
  const [activeTab, setActiveTab] = useState<DeliveryTabKey>("ACTIVE");
  const [actionError, setActionError] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [confirmDeliverOrder, setConfirmDeliverOrder] =
    useState<DriverOrderResponse | null>(null);

  const deliveriesQuery = useDriverOrdersQuery(tenantId, undefined);
  const updateStatusMutation = useUpdateDriverOrderStatusMutation(tenantId);

  const allDeliveries = useMemo(
    () => deliveriesQuery.data ?? [],
    [deliveriesQuery.data]
  );

  const counts = useMemo(() => {
    let pickup = 0;
    let inRoute = 0;
    let delivered = 0;

    for (const order of allDeliveries) {
      if (order.status === "LISTO_PARA_ENTREGA") pickup += 1;
      else if (order.status === "EN_CAMINO") inRoute += 1;
      else if (order.status === "ENTREGADO") delivered += 1;
    }

    return {
      active: pickup + inRoute,
      pickup,
      inRoute,
      delivered,
      all: allDeliveries.length,
    };
  }, [allDeliveries]);

  const visibleDeliveries = useMemo(() => {
    if (activeTab === "ACTIVE") {
      return allDeliveries
        .filter(
          (o) =>
            o.status === "EN_CAMINO" || o.status === "LISTO_PARA_ENTREGA"
        )
        .sort((a, b) => {
          if (a.status === b.status) return 0;
          return a.status === "EN_CAMINO" ? -1 : 1;
        });
    }
    if (activeTab === "ALL") {
      return allDeliveries;
    }
    return allDeliveries.filter((o) => o.status === activeTab);
  }, [activeTab, allDeliveries]);

  const tabOptions: Array<{
    key: DeliveryTabKey;
    label: string;
    count?: number;
  }> = [
    { key: "ACTIVE", label: "En curso", count: counts.active },
    {
      key: "LISTO_PARA_ENTREGA",
      label: "Por recoger",
      count: counts.pickup,
    },
    { key: "EN_CAMINO", label: "En camino", count: counts.inRoute },
    { key: "ENTREGADO", label: "Entregados", count: counts.delivered },
    { key: "ALL", label: "Todos" },
  ];

  const showOrdersBackLink = canViewOrders(activeRole, systemRole);

  const handleTransition = (
    orderId: string,
    nextStatus: DriverTargetStatus
  ) => {
    setActionError(null);
    setUpdatingOrderId(orderId);
    updateStatusMutation.mutate(
      { orderId, status: nextStatus },
      {
        onSuccess: () => {
          if (nextStatus === "ENTREGADO") {
            setConfirmDeliverOrder(null);
          }
        },
        onError: (err) => {
          setActionError(getApiErrorMessage(err));
        },
        onSettled: () => {
          setUpdatingOrderId(null);
        },
      }
    );
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <header className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight text-on-surface">
              Mis Entregas
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm text-on-surface-variant flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
              <span className="truncate">{tenantName}</span>
              {deliveriesQuery.dataUpdatedAt > 0 && (
                <span className="inline-flex items-center gap-1 text-xs text-outline tabular-nums">
                  <Icon name="sync" size={13} />
                  <span>
                    Actualizado{" "}
                    {formatRelativeTimestamp(deliveriesQuery.dataUpdatedAt)}
                  </span>
                </span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {showOrdersBackLink && (
              <Link
                href="/orders"
                className="inline-flex items-center gap-1 rounded-xl border border-outline-variant bg-surface-card px-2.5 py-2 text-xs font-semibold text-on-surface hover:bg-surface-container-low min-h-[36px]"
              >
                <Icon name="arrow_back" size={15} />
                <span className="hidden sm:inline">Pedidos</span>
              </Link>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              icon="refresh"
              iconPosition="left"
              isLoading={deliveriesQuery.isFetching}
              onClick={() => deliveriesQuery.refetch()}
              aria-label="Actualizar entregas"
            >
              <span className="hidden sm:inline">Actualizar</span>
              <span className="sm:hidden">Act.</span>
            </Button>
          </div>
        </div>

        {/* Pestañas segmentadas tipo pill en scroll horizontal */}
        <nav
          id="deliveries-filter-bar"
          aria-label="Filtrar entregas por estado"
          className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1"
        >
          {tabOptions.map((tab) => {
            const isSelected = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setActiveTab(tab.key)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer min-h-[38px] border ${
                  isSelected
                    ? "border-primary bg-primary text-on-primary shadow-sm"
                    : "border-outline-variant bg-surface-card text-on-surface-variant hover:border-primary/50 hover:text-on-surface"
                }`}
              >
                <span>{tab.label}</span>
                {typeof tab.count === "number" && (
                  <span
                    className={`inline-flex items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums leading-none ${
                      isSelected
                        ? "bg-white/20 text-on-primary"
                        : "bg-surface-container text-on-surface"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {actionError && (
        <Alert
          variant="danger"
          title="No se pudo actualizar la entrega"
          onDismiss={() => setActionError(null)}
        >
          {actionError}
        </Alert>
      )}

      {deliveriesQuery.isLoading ? (
        <div className="space-y-4 animate-pulse" aria-busy="true">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="h-52 rounded-2xl border border-outline-variant/60 bg-surface-card"
            />
          ))}
        </div>
      ) : deliveriesQuery.isError ? (
        <Alert
          variant="danger"
          title="Error al cargar tus entregas"
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => deliveriesQuery.refetch()}
            >
              Reintentar
            </Button>
          }
        >
          {getApiErrorMessage(deliveriesQuery.error)}
        </Alert>
      ) : visibleDeliveries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-outline-variant bg-surface-card p-8 sm:p-12 text-center space-y-3">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-container text-primary">
            <Icon name="two_wheeler" size={28} />
          </div>
          <h2 className="text-base sm:text-lg font-extrabold text-on-surface">
            {activeTab === "ACTIVE"
              ? "No tienes entregas en curso"
              : "Sin entregas en esta pestaña"}
          </h2>
          <p className="text-sm text-on-surface-variant max-w-md mx-auto">
            {activeTab === "ACTIVE"
              ? "Cuando tengas un pedido listo para recoger o en ruta aparecerá aquí automáticamente."
              : "Cambia de pestaña o presiona actualizar cuando te asignen un pedido."}
          </p>
        </div>
      ) : (
        <div id="deliveries-list-container" className="space-y-4">
          {visibleDeliveries.map((order) => (
            <DeliveryOrderCard
              key={order.id}
              tenantId={tenantId}
              tenantName={tenantName}
              order={order}
              activeRole={activeRole}
              systemRole={systemRole}
              actorUserId={actorUserId}
              isUpdatingThis={updatingOrderId === order.id}
              isAnyUpdating={updateStatusMutation.isPending}
              onStartRoute={(orderId) =>
                handleTransition(orderId, "EN_CAMINO")
              }
              onRequestDeliver={setConfirmDeliverOrder}
            />
          ))}
        </div>
      )}

      <Dialog
        open={Boolean(confirmDeliverOrder)}
        onClose={() => setConfirmDeliverOrder(null)}
        closedby={updateStatusMutation.isPending ? "none" : "closerequest"}
        size="sm"
        title={
          confirmDeliverOrder
            ? `Confirmar entrega ${confirmDeliverOrder.orderNumber}`
            : "Confirmar entrega"
        }
        description="Esta acción finalizará el seguimiento en vivo y marcará el pedido como entregado."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              autoFocus
              disabled={updateStatusMutation.isPending}
              onClick={() => setConfirmDeliverOrder(null)}
            >
              Cancelar
            </Button>
            {confirmDeliverOrder && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                isLoading={updateStatusMutation.isPending}
                icon="check_circle"
                iconPosition="left"
                onClick={() =>
                  handleTransition(confirmDeliverOrder.id, "ENTREGADO")
                }
              >
                Marcar como Entregado
              </Button>
            )}
          </>
        }
      >
        {confirmDeliverOrder && (
          <p className="text-sm text-on-surface-variant leading-relaxed">
            ¿Confirmas que entregaste el pedido{" "}
            <strong className="text-on-surface">
              {confirmDeliverOrder.orderNumber}
            </strong>{" "}
            a{" "}
            <strong className="text-on-surface">
              {confirmDeliverOrder.customerFullName || "el comensal"}
            </strong>{" "}
            en{" "}
            <strong className="text-on-surface">
              {confirmDeliverOrder.deliveryAddress || "su dirección"}
            </strong>
            ?
          </p>
        )}
      </Dialog>
    </div>
  );
}
