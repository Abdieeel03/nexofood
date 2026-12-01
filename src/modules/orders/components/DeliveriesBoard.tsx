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
import { DELIVERY_STATUS_META } from "@/lib/order-state-machine";
import {
  canSendDriverLocation,
  canViewDeliveries,
  canViewOrders,
} from "@/lib/permissions";
import { DriverGpsTelemetryCard } from "@/modules/tracking/components/DriverGpsTelemetryCard";
import { useDriverOrderTrackingQuery } from "@/modules/tracking/queries/use-tracking-queries";
import type {
  DeliveryStatus,
  InvitationActionType,
  TenantStaffRole,
  UserSystemRole,
} from "@/schemas/common.schema";
import type {
  DeliveryOfferResponse,
  DriverOrderResponse,
  DriverOrderStatus,
  DriverTargetDeliveryStatus,
} from "@/schemas/driver.schema";
import type { DeliveryTrackingResponse } from "@/schemas/tracking.schema";
import {
  useRespondDeliveryOfferMutation,
  useUpdateDriverAvailabilityMutation,
  useUpdateDriverDeliveryStatusMutation,
} from "../mutations/use-dispatch-mutations";
import {
  useDriverAvailabilityQuery,
  useDriverOffersQuery,
} from "../queries/use-dispatch-queries";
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

type DeliveryTabKey = "ACTIVE" | "EN_PREPARACION" | "ENTREGADO" | "ALL";

const DRIVER_STATUS_BADGE: Record<
  DriverOrderStatus,
  { label: string; variant: BadgeVariant }
> = {
  EN_PREPARACION: { label: "En preparación", variant: "info" },
  LISTO_PARA_ENTREGA: { label: "Listo para recoger", variant: "primary" },
  EN_CAMINO: { label: "En camino", variant: "info" },
  ENTREGADO: { label: "Entregado", variant: "success" },
};

const INDRIVE_STEPS: Array<{
  key: DeliveryStatus;
  label: string;
  icon: string;
}> = [
  { key: "ESPERANDO_REPARTIDOR", label: "Esperando", icon: "schedule" },
  { key: "REPARTIDOR_LLEGO", label: "En local", icon: "storefront" },
  { key: "EN_CAMINO", label: "En camino", icon: "two_wheeler" },
  { key: "ENTREGADO", label: "Entregado", icon: "check_circle" },
];

function resolveEffectiveDeliveryStatus(
  order: DriverOrderResponse
): DeliveryStatus {
  if (order.deliveryStatus) {
    return order.deliveryStatus;
  }
  if (order.status === "ENTREGADO") return "ENTREGADO";
  if (order.status === "EN_CAMINO") return "EN_CAMINO";
  if (order.status === "LISTO_PARA_ENTREGA") return "ESPERANDO_REPARTIDOR";
  return "PENDIENTE_ASIGNACION";
}

function getStepIndex(deliveryStatus: DeliveryStatus): number {
  switch (deliveryStatus) {
    case "ESPERANDO_REPARTIDOR":
    case "PENDIENTE_ASIGNACION":
      return 0;
    case "REPARTIDOR_LLEGO":
      return 1;
    case "EN_CAMINO":
      return 2;
    case "ENTREGADO":
      return 3;
    default:
      return 0;
  }
}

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

interface QueueOfferCardProps {
  offer: DeliveryOfferResponse;
  isBusy: boolean;
  onRespond: (offerId: string, decision: InvitationActionType) => void;
}

function QueueOfferCard({ offer, isBusy, onRespond }: QueueOfferCardProps) {
  return (
    <article className="rounded-2xl border-2 border-primary bg-mint-subtle/35 p-4 shadow-level-2 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-on-primary shrink-0">
            <Icon name="notifications_active" size={20} />
          </span>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-primary">
              Pedido en cola disponible
            </p>
            <h2 className="text-base font-extrabold text-on-surface tabular-nums">
              {offer.orderNumber}
            </h2>
          </div>
        </div>
        {typeof offer.distanceToStoreKm === "number" && (
          <Badge variant="primary" size="sm">
            A {offer.distanceToStoreKm.toFixed(1)} km del local
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-xl bg-surface-card border border-outline-variant/60 p-3 space-y-0.5">
          <p className="font-semibold text-on-surface-variant">Recoger en</p>
          <p className="text-sm font-bold text-on-surface truncate">
            {offer.pickupStoreName || "Restaurante"}
          </p>
          {offer.pickupAddress && (
            <p className="text-xs text-on-surface-variant line-clamp-1">
              {offer.pickupAddress}
            </p>
          )}
        </div>
        <div className="rounded-xl bg-surface-card border border-outline-variant/60 p-3 space-y-0.5">
          <p className="font-semibold text-on-surface-variant">Entregar en</p>
          <p className="text-sm font-bold text-on-surface line-clamp-2">
            {offer.deliveryAddress || "Dirección del cliente"}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 pt-1">
        <Button
          type="button"
          variant="outline"
          size="md"
          fullWidth
          className="min-h-[48px]"
          icon="close"
          iconPosition="left"
          disabled={isBusy}
          onClick={() => onRespond(offer.id, "REJECT")}
        >
          Rechazar
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="md"
          fullWidth
          className="min-h-[48px]"
          icon="check_circle"
          iconPosition="left"
          isLoading={isBusy}
          disabled={isBusy}
          onClick={() => onRespond(offer.id, "ACCEPT")}
        >
          Aceptar en cola
        </Button>
      </div>
    </article>
  );
}

interface DeliveryOrderCardProps {
  tenantId: string;
  tenantName: string;
  order: DriverOrderResponse;
  activeRole: TenantStaffRole | null;
  systemRole: UserSystemRole;
  actorUserId: string;
  isPrimary?: boolean;
  isUpdatingThis: boolean;
  isAnyUpdating: boolean;
  onDeliveryTransition: (
    orderId: string,
    target: DriverTargetDeliveryStatus
  ) => void;
  onRequestDeliver: (order: DriverOrderResponse) => void;
}

function DeliveryOrderCard({
  tenantId,
  tenantName,
  order,
  activeRole,
  systemRole,
  actorUserId,
  isPrimary = false,
  isUpdatingThis,
  isAnyUpdating,
  onDeliveryTransition,
  onRequestDeliver,
}: DeliveryOrderCardProps) {
  const [liveTrackingOverride, setLiveTrackingOverride] =
    useState<DeliveryTrackingResponse | null>(null);
  const [showMap, setShowMap] = useState(false);
  const [isProductsOpen, setIsProductsOpen] = useState(
    () => isPrimary && order.items.length <= 2
  );

  const deliveryStatus = resolveEffectiveDeliveryStatus(order);
  const deliveryMeta = DELIVERY_STATUS_META[deliveryStatus];
  const orderMeta = DRIVER_STATUS_BADGE[order.status];

  const isInPreparation = order.status === "EN_PREPARACION";
  const isWaitingAtStore =
    order.status === "LISTO_PARA_ENTREGA" &&
    (deliveryStatus === "ESPERANDO_REPARTIDOR" ||
      deliveryStatus === "PENDIENTE_ASIGNACION");
  const isArrivedAtStore =
    order.status === "LISTO_PARA_ENTREGA" &&
    deliveryStatus === "REPARTIDOR_LLEGO";
  const isInRoute = order.status === "EN_CAMINO";
  const isDelivered = order.status === "ENTREGADO";
  const isActiveDelivery = !isDelivered && !isInPreparation;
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

  const canOperate = canViewDeliveries(activeRole, systemRole);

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
  const activeStepIndex = getStepIndex(deliveryStatus);

  return (
    <article
      className={`overflow-hidden rounded-2xl border bg-surface-card p-4 sm:p-5 shadow-level-1 space-y-4 ${
        isPrimary
          ? "border-primary/50 ring-1 ring-primary/15"
          : "border-outline-variant"
      }`}
    >
      {/* Cabecera compacta */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/50 pb-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <h2 className="text-lg sm:text-xl font-extrabold text-on-surface tabular-nums">
            {order.orderNumber}
          </h2>
          <Badge variant={deliveryMeta.variant} size="sm" dot>
            {deliveryMeta.label}
          </Badge>
          {isInPreparation && (
            <Badge variant={orderMeta.variant} size="sm">
              {orderMeta.label}
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold text-on-surface-variant tabular-nums">
          {etaSummary ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-mint-subtle px-2.5 py-1 text-primary font-bold">
              <Icon name="schedule" size={14} />
              <span>{etaSummary}</span>
            </span>
          ) : null}
          <span>
            {order.deliveredAt
              ? `Entregado ${formatRelativeTimestamp(order.deliveredAt)}`
              : order.dispatchedAt
                ? `En camino ${formatRelativeTimestamp(order.dispatchedAt)}`
                : formatRelativeTimestamp(order.createdAt)}
          </span>
        </div>
      </div>

      {/* Línea de progreso paso a paso tipo inDrive */}
      {!isInPreparation && (
        <div
          aria-label="Progreso de entrega"
          className="grid grid-cols-4 gap-1.5 rounded-xl bg-surface-container-low p-2"
        >
          {INDRIVE_STEPS.map((step, idx) => {
            const done = idx < activeStepIndex || isDelivered;
            const current = idx === activeStepIndex && !isDelivered;
            return (
              <div
                key={step.key}
                className={`flex flex-col items-center gap-1 rounded-lg px-1 py-1.5 text-center transition-colors ${
                  current
                    ? "bg-primary text-on-primary shadow-xs"
                    : done
                      ? "bg-mint-subtle text-primary"
                      : "text-on-surface-variant"
                }`}
              >
                <Icon name={step.icon} size={16} />
                <span className="text-[11px] font-bold leading-tight truncate max-w-full">
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Cuerpo responsive: 1 columna en móvil, 2 en desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        <div className="space-y-3">
          {/* Paso 1 · Local */}
          {isPickupCompleted ? (
            <div className="rounded-xl border border-primary/25 bg-mint-subtle/30 px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Icon
                  name="check_circle"
                  size={18}
                  className="text-primary shrink-0"
                />
                <p className="text-xs sm:text-sm font-semibold text-on-surface truncate">
                  Pedido recogido en {storeDisplayName}
                </p>
              </div>
              {pickupMapUrl && !isDelivered && (
                <a
                  href={pickupMapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline shrink-0 py-1"
                >
                  <span>Local</span>
                  <Icon name="open_in_new" size={13} />
                </a>
              )}
            </div>
          ) : (
            <section
              aria-label="Recoger en local"
              className={`rounded-xl border p-3.5 space-y-2.5 transition-colors ${
                isWaitingAtStore || isArrivedAtStore
                  ? "border-primary/50 bg-mint-subtle/30"
                  : "border-outline-variant/70 bg-surface-container-low/50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-primary">
                  <Icon name="storefront" size={16} />
                  <span>Recoger en local</span>
                </span>
                {isArrivedAtStore && (
                  <Badge variant="info" size="sm">
                    Esperando entrega de cocina
                  </Badge>
                )}
              </div>

              <div className="space-y-0.5">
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
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {pickupMapUrl && (
                    <a
                      href={pickupMapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-outline-variant bg-surface-card px-3 py-2 text-xs font-bold text-primary hover:border-primary min-h-[40px]"
                    >
                      <Icon name="directions" size={15} />
                      <span>Ir al local</span>
                      <Icon name="open_in_new" size={12} />
                    </a>
                  )}
                  {order.pickupPhone && (
                    <a
                      href={`tel:${order.pickupPhone}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-outline-variant bg-surface-card px-3 py-2 text-xs font-bold text-on-surface hover:border-primary tabular-nums min-h-[40px]"
                    >
                      <Icon name="call" size={15} className="text-primary" />
                      <span>{order.pickupPhone}</span>
                    </a>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Paso 2 · Cliente y dirección de entrega */}
          <section
            aria-label="Entregar al cliente"
            className={`rounded-xl border p-3.5 space-y-3 transition-colors ${
              isInRoute
                ? "border-primary/50 bg-mint-subtle/30"
                : "border-outline-variant/70 bg-surface-container-low/40"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-on-surface-variant">
                <Icon name="location_on" size={16} className="text-primary" />
                <span>Entrega al cliente</span>
              </span>
              {isInRoute && (
                <Badge variant="primary" size="sm">
                  En ruta
                </Badge>
              )}
            </div>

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
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary text-on-primary px-4 min-h-[44px] text-sm font-bold shadow-xs hover:opacity-95 shrink-0"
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

            <div className="rounded-xl bg-surface-card border border-outline-variant/60 p-3 space-y-1">
              <p className="text-xs font-semibold text-on-surface-variant">
                Dirección de entrega
              </p>
              <p className="text-base font-bold text-on-surface leading-snug">
                {order.deliveryAddress || "Dirección no especificada"}
              </p>
            </div>

            {order.notes && (
              <Alert variant="info" title="Nota del cliente">
                {order.notes}
              </Alert>
            )}

            {!isDelivered && (
              <NavigationLinksButton
                latitude={order.deliveryLatitude}
                longitude={order.deliveryLongitude}
                address={order.deliveryAddress}
                className="gap-2.5 [&_a]:min-h-[44px] [&_a]:px-3.5 [&_a]:py-2 [&_a]:text-sm [&_a]:rounded-xl"
              />
            )}
          </section>
        </div>

        <div className="space-y-3">
          {/* Productos colapsables */}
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
                    <p className="mt-0.5 text-xs font-medium text-on-surface-variant">
                      Nota: {item.notes}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </details>

          {showTelemetry && (
            <DriverGpsTelemetryCard
              tenantId={tenantId}
              orderId={order.id}
              orderNumber={order.orderNumber}
              onLocationUpdated={setLiveTrackingOverride}
            />
          )}

          {isActiveDelivery && (
            <div className="space-y-2">
              <div className="md:hidden space-y-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  fullWidth
                  icon={showMap ? "expand_less" : "map"}
                  iconPosition="left"
                  className="min-h-[44px]"
                  onClick={() => setShowMap((prev) => !prev)}
                >
                  {showMap ? "Ocultar mapa" : "Ver mapa"}
                </Button>

                {showMap && (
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

      {/* Botón principal tipo inDrive al pie de la tarjeta */}
      {canOperate && (isWaitingAtStore || isArrivedAtStore || isInRoute) && (
        <div className="pt-2 border-t border-outline-variant/50">
          {isWaitingAtStore && (
            <Button
              type="button"
              variant="secondary"
              size="lg"
              fullWidth
              className="min-h-[54px] text-base font-extrabold"
              icon="storefront"
              iconPosition="left"
              isLoading={isUpdatingThis}
              disabled={isAnyUpdating}
              onClick={() =>
                onDeliveryTransition(order.id, "REPARTIDOR_LLEGO")
              }
            >
              Ya llegué al local
            </Button>
          )}

          {isArrivedAtStore && (
            <Button
              type="button"
              variant="secondary"
              size="lg"
              fullWidth
              className="min-h-[54px] text-base font-extrabold"
              icon="two_wheeler"
              iconPosition="left"
              isLoading={isUpdatingThis}
              disabled={isAnyUpdating}
              onClick={() => onDeliveryTransition(order.id, "EN_CAMINO")}
            >
              Recibí el pedido
            </Button>
          )}

          {isInRoute && (
            <Button
              type="button"
              variant="secondary"
              size="lg"
              fullWidth
              className="min-h-[54px] text-base font-extrabold"
              icon="check_circle"
              iconPosition="left"
              disabled={isAnyUpdating}
              onClick={() => onRequestDeliver(order)}
            >
              Entregado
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
  const availabilityQuery = useDriverAvailabilityQuery(tenantId);
  const offersQuery = useDriverOffersQuery(tenantId);

  const updateDeliveryStatusMutation =
    useUpdateDriverDeliveryStatusMutation(tenantId);
  const updateAvailabilityMutation =
    useUpdateDriverAvailabilityMutation(tenantId);
  const respondOfferMutation = useRespondDeliveryOfferMutation(tenantId);

  const allDeliveries = useMemo(
    () => deliveriesQuery.data ?? [],
    [deliveriesQuery.data]
  );

  const offers = useMemo(() => offersQuery.data ?? [], [offersQuery.data]);

  const counts = useMemo(() => {
    let active = 0;
    let prep = 0;
    let delivered = 0;

    for (const order of allDeliveries) {
      if (
        order.status === "LISTO_PARA_ENTREGA" ||
        order.status === "EN_CAMINO"
      ) {
        active += 1;
      } else if (order.status === "EN_PREPARACION") {
        prep += 1;
      } else if (order.status === "ENTREGADO") {
        delivered += 1;
      }
    }

    return { active, prep, delivered, all: allDeliveries.length };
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
    { key: "EN_PREPARACION", label: "En cocina", count: counts.prep },
    { key: "ENTREGADO", label: "Entregados", count: counts.delivered },
    { key: "ALL", label: "Todos" },
  ];

  const showOrdersBackLink = canViewOrders(activeRole, systemRole);

  const isAvailable = availabilityQuery.data?.isAvailable ?? true;
  const canSetUnavailable = availabilityQuery.data?.canSetUnavailable ?? true;
  const activeAssignedCount = availabilityQuery.data?.activeAssignedCount ?? 0;

  const handleToggleAvailability = (nextAvailable: boolean) => {
    setActionError(null);
    updateAvailabilityMutation.mutate(
      { isAvailable: nextAvailable },
      {
        onError: (err) => {
          setActionError(getApiErrorMessage(err));
        },
      }
    );
  };

  const handleRespondOffer = (
    offerId: string,
    decision: InvitationActionType
  ) => {
    setActionError(null);
    respondOfferMutation.mutate(
      { offerId, decision },
      {
        onError: (err) => {
          setActionError(getApiErrorMessage(err));
        },
      }
    );
  };

  const handleDeliveryTransition = (
    orderId: string,
    deliveryStatus: DriverTargetDeliveryStatus
  ) => {
    setActionError(null);
    setUpdatingOrderId(orderId);
    updateDeliveryStatusMutation.mutate(
      { orderId, deliveryStatus },
      {
        onSuccess: () => {
          if (deliveryStatus === "ENTREGADO") {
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

  const primaryOrder =
    activeTab === "ACTIVE" && visibleDeliveries.length > 0
      ? visibleDeliveries[0]
      : null;
  const queuedOrders =
    activeTab === "ACTIVE" && visibleDeliveries.length > 1
      ? visibleDeliveries.slice(1)
      : [];

  return (
    <div className="mx-auto max-w-4xl space-y-4 sm:space-y-5 pb-8">
      <header className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-on-surface">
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
                href="/orders/dispatch"
                className="inline-flex items-center gap-1.5 rounded-xl border border-outline-variant bg-surface-card px-3 py-2 text-xs font-semibold text-on-surface hover:bg-surface-container-low min-h-[38px]"
              >
                <Icon name="local_shipping" size={15} />
                <span className="hidden sm:inline">Despacho</span>
              </Link>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              icon="refresh"
              iconPosition="left"
              className="min-h-[38px]"
              isLoading={deliveriesQuery.isFetching || offersQuery.isFetching}
              onClick={() => {
                void deliveriesQuery.refetch();
                void offersQuery.refetch();
                void availabilityQuery.refetch();
              }}
              aria-label="Actualizar entregas"
            >
              <span className="hidden sm:inline">Actualizar</span>
              <span className="sm:hidden">Act.</span>
            </Button>
          </div>
        </div>

        {/* Interruptor móvil de disponibilidad del repartidor */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-outline-variant bg-surface-card px-4 py-3 shadow-level-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`h-3 w-3 rounded-full shrink-0 ${
                isAvailable ? "bg-primary animate-pulse" : "bg-outline"
              }`}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-on-surface">
                {isAvailable ? "Disponible para repartos" : "No disponible"}
              </p>
              <p className="text-xs text-on-surface-variant">
                {!canSetUnavailable
                  ? `Tienes ${activeAssignedCount} reparto${activeAssignedCount === 1 ? "" : "s"} asignado${activeAssignedCount === 1 ? "" : "s"} (completa tus entregas para desconectarte)`
                  : isAvailable
                    ? "Recibirás pedidos automáticos y solicitudes en cola"
                    : "No recibirás nuevos pedidos hasta conectarte"}
              </p>
            </div>
          </div>

          <div
            role="group"
            aria-label="Cambiar disponibilidad"
            className="inline-flex items-center rounded-xl border border-outline-variant bg-surface-container-low p-1 shrink-0"
          >
            <button
              type="button"
              disabled={updateAvailabilityMutation.isPending}
              aria-pressed={isAvailable}
              onClick={() => handleToggleAvailability(true)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer min-h-[36px] ${
                isAvailable
                  ? "bg-primary text-on-primary shadow-xs"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              Disponible
            </button>
            <button
              type="button"
              disabled={updateAvailabilityMutation.isPending}
              aria-pressed={!isAvailable}
              onClick={() => handleToggleAvailability(false)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer min-h-[36px] ${
                !isAvailable
                  ? "bg-inverse-surface-dark text-inverse-on-surface shadow-xs"
                  : !canSetUnavailable
                    ? "text-outline cursor-not-allowed opacity-60"
                    : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              No disponible
            </button>
          </div>
        </div>

        {/* Pestañas segmentadas */}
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
          title="No se pudo completar la acción"
          onDismiss={() => setActionError(null)}
        >
          {actionError}
        </Alert>
      )}

      {/* Solicitudes en cola cuando todos los repartidores estaban ocupados */}
      {offers.length > 0 && (
        <section aria-label="Solicitudes de pedidos en cola" className="space-y-3">
          {offers.map((offer) => (
            <QueueOfferCard
              key={offer.id}
              offer={offer}
              isBusy={respondOfferMutation.isPending}
              onRespond={handleRespondOffer}
            />
          ))}
        </section>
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
              ? "Cuando un pedido pase a Listo para entrega se asignará automáticamente si estás disponible."
              : "Cambia de pestaña o presiona actualizar cuando te asignen un pedido."}
          </p>
        </div>
      ) : activeTab === "ACTIVE" && primaryOrder ? (
        <div id="deliveries-list-container" className="space-y-5">
          <DeliveryOrderCard
            key={primaryOrder.id}
            tenantId={tenantId}
            tenantName={tenantName}
            order={primaryOrder}
            activeRole={activeRole}
            systemRole={systemRole}
            actorUserId={actorUserId}
            isPrimary
            isUpdatingThis={updatingOrderId === primaryOrder.id}
            isAnyUpdating={updateDeliveryStatusMutation.isPending}
            onDeliveryTransition={handleDeliveryTransition}
            onRequestDeliver={setConfirmDeliverOrder}
          />

          {queuedOrders.length > 0 && (
            <section aria-label="Pedidos en tu cola" className="space-y-3">
              <div className="flex items-center gap-2">
                <Icon name="queue" size={18} className="text-primary" />
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-on-surface-variant">
                  En tu cola ({queuedOrders.length})
                </h2>
              </div>
              <div className="space-y-3">
                {queuedOrders.map((order) => (
                  <DeliveryOrderCard
                    key={order.id}
                    tenantId={tenantId}
                    tenantName={tenantName}
                    order={order}
                    activeRole={activeRole}
                    systemRole={systemRole}
                    actorUserId={actorUserId}
                    isUpdatingThis={updatingOrderId === order.id}
                    isAnyUpdating={updateDeliveryStatusMutation.isPending}
                    onDeliveryTransition={handleDeliveryTransition}
                    onRequestDeliver={setConfirmDeliverOrder}
                  />
                ))}
              </div>
            </section>
          )}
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
              isAnyUpdating={updateDeliveryStatusMutation.isPending}
              onDeliveryTransition={handleDeliveryTransition}
              onRequestDeliver={setConfirmDeliverOrder}
            />
          ))}
        </div>
      )}

      <Dialog
        open={Boolean(confirmDeliverOrder)}
        onClose={() => setConfirmDeliverOrder(null)}
        closedby={
          updateDeliveryStatusMutation.isPending ? "none" : "closerequest"
        }
        size="sm"
        title={
          confirmDeliverOrder
            ? `Confirmar entrega ${confirmDeliverOrder.orderNumber}`
            : "Confirmar entrega"
        }
        description="Esta acción finalizará el seguimiento en vivo y marcará tanto el delivery como el pedido como entregados."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              autoFocus
              disabled={updateDeliveryStatusMutation.isPending}
              onClick={() => setConfirmDeliverOrder(null)}
            >
              Cancelar
            </Button>
            {confirmDeliverOrder && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                isLoading={updateDeliveryStatusMutation.isPending}
                icon="check_circle"
                iconPosition="left"
                onClick={() =>
                  handleDeliveryTransition(confirmDeliverOrder.id, "ENTREGADO")
                }
              >
                Confirmar Entregado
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
