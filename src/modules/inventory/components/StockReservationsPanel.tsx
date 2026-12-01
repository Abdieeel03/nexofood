"use client";

import React, { useMemo, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  DataTable,
  Dialog,
  Icon,
  type DataTableColumn,
} from "@/components/ui";
import { getApiErrorMessage } from "@/lib/api-client";
import { formatCurrencyPEN, formatDateTime } from "@/lib/format";
import type { StockReservationResponse } from "@/schemas/inventory.schema";
import {
  useBulkReleaseStockReservationsMutation,
  useReleaseStockReservationMutation,
} from "../mutations/use-inventory-mutations";

export interface StockReservationsPanelProps {
  tenantId: string;
  canEdit: boolean;
  reservations: StockReservationResponse[];
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
  onFeedback: (feedback: {
    variant: "success" | "danger";
    message: string;
  }) => void;
}

function formatReservationAmount(
  amount: number,
  currency?: string | null
): string {
  const normalized = currency?.trim().toUpperCase();
  if (!normalized || normalized === "PEN") {
    return formatCurrencyPEN(amount);
  }
  try {
    return new Intl.NumberFormat("es-PE", {
      style: "currency",
      currency: normalized,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
      .format(amount)
      .replace(/\u00a0/g, " ");
  } catch {
    return `${normalized} ${amount.toFixed(2)}`;
  }
}

export const StockReservationsPanel: React.FC<StockReservationsPanelProps> = ({
  tenantId,
  canEdit,
  reservations,
  isLoading,
  isFetching,
  isError,
  error,
  onRetry,
  onFeedback,
}) => {
  const [nowMs] = useState<number>(() => Date.now());
  const [releasingId, setReleasingId] = useState<string | null>(null);
  const [bulkMode, setBulkMode] = useState<"expired" | "all" | null>(null);
  const [confirmAllOpen, setConfirmAllOpen] = useState(false);

  const releaseOneMutation = useReleaseStockReservationMutation(tenantId);
  const bulkReleaseMutation = useBulkReleaseStockReservationsMutation(tenantId);

  const isExpiredReservation = (reservation: StockReservationResponse) => {
    if (typeof reservation.expired === "boolean") {
      return reservation.expired;
    }
    if (!reservation.expiresAt) return false;
    const expiresMs = new Date(reservation.expiresAt).getTime();
    return Number.isFinite(expiresMs) && expiresMs <= nowMs;
  };

  const summary = useMemo(() => {
    let expiredCount = 0;
    let activeCount = 0;
    let totalUnits = 0;

    for (const res of reservations) {
      const expired =
        typeof res.expired === "boolean"
          ? res.expired
          : Boolean(
              res.expiresAt &&
                Number.isFinite(new Date(res.expiresAt).getTime()) &&
                new Date(res.expiresAt).getTime() <= nowMs
            );

      if (expired) {
        expiredCount += 1;
      } else {
        activeCount += 1;
      }

      for (const item of res.items) {
        totalUnits += item.quantity;
      }
    }

    return { expiredCount, activeCount, totalUnits };
  }, [reservations, nowMs]);

  const isMutating =
    releasingId !== null ||
    releaseOneMutation.isPending ||
    bulkReleaseMutation.isPending;

  const handleReleaseSingle = async (reservation: StockReservationResponse) => {
    setReleasingId(reservation.paymentId);
    try {
      const released = await releaseOneMutation.mutateAsync(
        reservation.paymentId
      );
      const restoredUnits = released.items.reduce(
        (acc, item) => acc + item.quantity,
        0
      );
      const customerLabel = released.customerName?.trim()
        ? ` de ${released.customerName.trim()}`
        : "";
      onFeedback({
        variant: "success",
        message: `Reserva${customerLabel} liberada: se restauraron ${restoredUnits} ${
          restoredUnits === 1 ? "unidad" : "unidades"
        } al stock disponible.`,
      });
    } catch (err) {
      onFeedback({
        variant: "danger",
        message: getApiErrorMessage(
          err,
          "No se pudo liberar la reserva seleccionada."
        ),
      });
    } finally {
      setReleasingId(null);
    }
  };

  const handleReleaseExpired = async () => {
    setBulkMode("expired");
    try {
      const result = await bulkReleaseMutation.mutateAsync(true);
      if (result.releasedCount === 0) {
        onFeedback({
          variant: "success",
          message: "No había reservas vencidas pendientes por liberar.",
        });
      } else {
        onFeedback({
          variant: "success",
          message: `Se liberaron ${result.releasedCount} ${
            result.releasedCount === 1
              ? "reserva vencida"
              : "reservas vencidas"
          } y se restauraron ${result.restoredUnits} ${
            result.restoredUnits === 1 ? "unidad" : "unidades"
          } al stock disponible.`,
        });
      }
    } catch (err) {
      onFeedback({
        variant: "danger",
        message: getApiErrorMessage(
          err,
          "No se pudieron liberar las reservas vencidas."
        ),
      });
    } finally {
      setBulkMode(null);
    }
  };

  const handleConfirmReleaseAll = async () => {
    setBulkMode("all");
    try {
      const result = await bulkReleaseMutation.mutateAsync(false);
      setConfirmAllOpen(false);
      if (result.releasedCount === 0) {
        onFeedback({
          variant: "success",
          message: "No había reservas activas pendientes por liberar.",
        });
      } else {
        onFeedback({
          variant: "success",
          message: `Se liberaron ${result.releasedCount} ${
            result.releasedCount === 1 ? "reserva" : "reservas"
          } y se restauraron ${result.restoredUnits} ${
            result.restoredUnits === 1 ? "unidad" : "unidades"
          } al stock disponible.`,
        });
      }
    } catch (err) {
      setConfirmAllOpen(false);
      onFeedback({
        variant: "danger",
        message: getApiErrorMessage(
          err,
          "No se pudieron liberar las reservas."
        ),
      });
    } finally {
      setBulkMode(null);
    }
  };

  const columns: DataTableColumn<StockReservationResponse>[] = [
    {
      key: "customer",
      header: "Cliente",
      isRowHeader: true,
      render: (res) => {
        const name = res.customerName?.trim() || "Cliente sin nombre";
        const email = res.customerEmail?.trim();
        const phone = res.customerPhone?.trim();

        return (
          <div className="min-w-[180px] max-w-xs space-y-1">
            <p className="font-bold text-on-surface leading-snug">{name}</p>
            {(email || phone) && (
              <div className="flex flex-col gap-0.5 text-xs font-normal text-on-surface-variant">
                {email && (
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Icon name="mail" size={13} className="shrink-0" />
                    <span className="truncate">{email}</span>
                  </span>
                )}
                {phone && (
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Icon name="call" size={13} className="shrink-0" />
                    <span>{phone}</span>
                  </span>
                )}
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: "items",
      header: "Productos reservados",
      render: (res) => (
        <ul className="flex flex-col gap-1 min-w-[200px]">
          {res.items.map((item) => (
            <li
              key={`${res.paymentId}-${item.productId}`}
              className="text-xs text-on-surface flex items-center gap-1.5"
            >
              <span className="inline-flex items-center rounded-md bg-surface-container px-1.5 py-0.5 font-bold text-on-surface tabular-nums shrink-0">
                {item.quantity}×
              </span>
              <span className="font-medium text-on-surface">
                {item.productName}
              </span>
            </li>
          ))}
        </ul>
      ),
    },
    {
      key: "totalAmount",
      header: "Monto",
      align: "right",
      render: (res) => (
        <span className="font-extrabold text-on-surface tabular-nums whitespace-nowrap">
          {formatReservationAmount(res.totalAmount, res.currency)}
        </span>
      ),
    },
    {
      key: "createdAt",
      header: "Fecha",
      render: (res) => {
        const expired = isExpiredReservation(res);
        return (
          <div className="space-y-0.5 text-xs tabular-nums whitespace-nowrap">
            <p className="font-semibold text-on-surface">
              {formatDateTime(res.createdAt)}
            </p>
            {res.expiresAt && (
              <p className="text-on-surface-variant">
                {expired ? "Venció: " : "Vence: "}
                {formatDateTime(res.expiresAt)}
              </p>
            )}
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Estado",
      align: "center",
      render: (res) => {
        const expired = isExpiredReservation(res);
        return expired ? (
          <Badge variant="danger" size="md" dot>
            Vencida
          </Badge>
        ) : (
          <Badge variant="info" size="md" dot>
            Vigente
          </Badge>
        );
      },
    },
    ...(canEdit
      ? [
          {
            key: "actions",
            header: "Acciones",
            align: "right" as const,
            render: (res: StockReservationResponse) => (
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon="lock_open"
                iconPosition="left"
                isLoading={releasingId === res.paymentId}
                disabled={isMutating && releasingId !== res.paymentId}
                onClick={() => void handleReleaseSingle(res)}
              >
                Liberar reserva
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-outline-variant/70 bg-surface-card p-4 shadow-level-1 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl bg-[#fef3c7] text-[#92400e] flex items-center justify-center shrink-0">
            <Icon name="lock_clock" size={20} />
          </div>
          <div className="space-y-0.5">
            <h2 className="text-sm font-bold text-on-surface">
              Stock retenido por compras en curso
            </h2>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              {reservations.length === 0
                ? "No hay unidades retenidas en compras pendientes de confirmación."
                : `${reservations.length} ${
                    reservations.length === 1
                      ? "reserva pendiente"
                      : "reservas pendientes"
                  } (${summary.totalUnits} ${
                    summary.totalUnits === 1
                      ? "unidad retenida"
                      : "unidades retenidas"
                  }): ${summary.activeCount} ${
                    summary.activeCount === 1 ? "vigente" : "vigentes"
                  } y ${summary.expiredCount} ${
                    summary.expiredCount === 1 ? "vencida" : "vencidas"
                  }.`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            icon="refresh"
            iconPosition="left"
            isLoading={isFetching && !isLoading}
            onClick={onRetry}
          >
            Actualizar
          </Button>

          {canEdit && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon="auto_delete"
                iconPosition="left"
                disabled={summary.expiredCount === 0 || isMutating}
                isLoading={bulkMode === "expired"}
                onClick={() => void handleReleaseExpired()}
              >
                {summary.expiredCount > 0
                  ? `Liberar vencidas (${summary.expiredCount})`
                  : "Liberar vencidas"}
              </Button>

              <Button
                type="button"
                variant="danger"
                size="sm"
                icon="lock_open"
                iconPosition="left"
                disabled={reservations.length === 0 || isMutating}
                isLoading={bulkMode === "all"}
                onClick={() => setConfirmAllOpen(true)}
              >
                Liberar todas
              </Button>
            </>
          )}
        </div>
      </div>

      {isError && (
        <Alert
          variant="danger"
          title="No se pudieron cargar las reservas de stock"
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRetry}
            >
              Reintentar
            </Button>
          }
        >
          {getApiErrorMessage(error)}
        </Alert>
      )}

      <DataTable
        caption="Reservas de stock pendientes de confirmación de pago"
        columns={columns}
        data={reservations}
        keyExtractor={(res) => res.paymentId}
        isLoading={isLoading}
        emptyIcon="check_circle"
        emptyTitle="Sin reservas activas en este momento"
        emptyDescription="Todo el inventario está disponible. Cuando un cliente inicie un pago en línea, sus productos aparecerán retenidos aquí hasta que se confirme o expire."
      />

      <Dialog
        open={confirmAllOpen}
        onClose={() => {
          if (!bulkReleaseMutation.isPending) {
            setConfirmAllOpen(false);
          }
        }}
        title="¿Liberar todas las reservas?"
        description="Esta acción devolverá de inmediato todo el stock retenido al inventario disponible para venta."
        size="sm"
        closedby={bulkReleaseMutation.isPending ? "none" : "closerequest"}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              disabled={bulkReleaseMutation.isPending}
              onClick={() => setConfirmAllOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="danger"
              icon="lock_open"
              iconPosition="left"
              isLoading={bulkReleaseMutation.isPending}
              onClick={() => void handleConfirmReleaseAll()}
            >
              Sí, liberar todas
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-on-surface-variant">
          {summary.activeCount > 0 ? (
            <Alert variant="warning" title="Hay compras vigentes en proceso">
              Actualmente hay{" "}
              <strong className="text-on-surface">
                {summary.activeCount}{" "}
                {summary.activeCount === 1
                  ? "reserva vigente"
                  : "reservas vigentes"}
              </strong>{" "}
              de clientes que podrían estar completando su pago ahora mismo. Si
              las liberas, sus productos volverán a la venta y su compra podría
              cancelarse.
            </Alert>
          ) : (
            <p>
              Se liberarán{" "}
              <strong className="text-on-surface">
                {reservations.length}{" "}
                {reservations.length === 1 ? "reserva" : "reservas"}
              </strong>{" "}
              ({summary.totalUnits}{" "}
              {summary.totalUnits === 1 ? "unidad" : "unidades"} en total).
            </p>
          )}
          <p className="text-xs text-on-surface-variant">
            Si solo quieres limpiar compras abandonadas cuyo tiempo ya expiró,
            cancela este aviso y usa el botón{" "}
            <strong className="text-on-surface">Liberar vencidas</strong>.
          </p>
        </div>
      </Dialog>
    </div>
  );
};
