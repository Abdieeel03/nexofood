"use client";

import React, { useId, useState } from "react";
import Link from "next/link";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Icon } from "@/components/ui/Icon";
import { getApiErrorMessage } from "@/lib/api-client";
import type { OrderResponse } from "@/schemas/order.schema";
import {
  useAssignOrderDriverMutation,
  useUpdateOrderStatusMutation,
} from "../mutations/use-order-mutations";
import { useActiveDriversQuery } from "../queries/use-saas-orders-query";

export interface AssignDriverModalProps {
  order: OrderResponse | null;
  tenantId?: string;
  onClose: () => void;
  onSuccess?: (updatedOrder: OrderResponse) => void;
}

/**
 * Modal que exige asignar un repartidor activo antes de pasar un pedido `DELIVERY`
 * al estado `EN_CAMINO`, ejecutando la asignación y la transición en secuencia.
 */
export function AssignDriverModal({
  order,
  tenantId,
  onClose,
  onSuccess,
}: AssignDriverModalProps) {
  const effectiveTenantId = tenantId ?? order?.tenantId;
  const isOpen = Boolean(order && effectiveTenantId);

  const selectId = useId();
  const [selectedDriverId, setSelectedDriverId] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);

  const driversQuery = useActiveDriversQuery(effectiveTenantId, isOpen);
  const assignDriverMutation = useAssignOrderDriverMutation(effectiveTenantId);
  const updateStatusMutation = useUpdateOrderStatusMutation(effectiveTenantId);

  const isBusy =
    assignDriverMutation.isPending || updateStatusMutation.isPending;

  const drivers = driversQuery.data ?? [];

  const handleClose = () => {
    if (isBusy) return;
    setSelectedDriverId("");
    setSubmitError(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!order || !selectedDriverId || isBusy) return;

    setSubmitError(null);

    try {
      await assignDriverMutation.mutateAsync({
        orderId: order.id,
        deliveryStaffId: selectedDriverId,
      });

      const updatedOrder = await updateStatusMutation.mutateAsync({
        orderId: order.id,
        status: "EN_CAMINO",
      });

      setSelectedDriverId("");
      onSuccess?.(updatedOrder);
      onClose();
    } catch (err) {
      setSubmitError(getApiErrorMessage(err));
    }
  };

  return (
    <Dialog
      open={isOpen}
      onClose={handleClose}
      closedby={isBusy ? "none" : "closerequest"}
      size="sm"
      title={
        order
          ? `Asignar repartidor · ${order.orderNumber}`
          : "Asignar repartidor"
      }
      description={
        order
          ? `Para pasar el pedido ${order.orderNumber} a «En camino», primero debes asignar un repartidor.`
          : undefined
      }
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isBusy}
            onClick={handleClose}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            form="assign-driver-modal-form"
            variant="primary"
            size="sm"
            icon="two_wheeler"
            iconPosition="left"
            isLoading={isBusy}
            disabled={
              !selectedDriverId || driversQuery.isLoading || drivers.length === 0
            }
          >
            Asignar y despachar
          </Button>
        </>
      }
    >
      <form
        id="assign-driver-modal-form"
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        {submitError && (
          <Alert
            variant="danger"
            title="No se pudo despachar el pedido"
            onDismiss={() => setSubmitError(null)}
          >
            {submitError}
          </Alert>
        )}

        {driversQuery.isError ? (
          <Alert variant="warning">
            No se pudo cargar la lista de repartidores:{" "}
            {getApiErrorMessage(driversQuery.error)}
          </Alert>
        ) : (
          <div className="space-y-1.5">
            <label
              htmlFor={selectId}
              className="block text-xs font-bold text-on-surface-variant"
            >
              Seleccionar repartidor activo
            </label>
            <select
              id={selectId}
              name="deliveryStaffId"
              value={selectedDriverId}
              onChange={(e) => setSelectedDriverId(e.target.value)}
              disabled={driversQuery.isLoading || isBusy}
              className="h-10 w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 text-sm text-on-surface"
              required
            >
              <option value="">
                {driversQuery.isLoading
                  ? "Cargando repartidores..."
                  : "Selecciona un repartidor..."}
              </option>
              {drivers.map((driver) => (
                <option key={driver.id} value={driver.userId}>
                  {driver.userFullName} ({driver.userEmail})
                </option>
              ))}
            </select>
          </div>
        )}

        {!driversQuery.isLoading &&
          !driversQuery.isError &&
          drivers.length === 0 && (
            <div className="rounded-xl border border-outline-variant/60 bg-surface-container-low/60 p-3 text-xs text-on-surface-variant flex items-start gap-2">
              <Icon
                name="info"
                size={16}
                className="text-primary shrink-0 mt-0.5"
              />
              <p>
                No hay miembros activos con rol repartidor en el restaurante.{" "}
                <Link
                  href="/employees"
                  className="font-semibold text-primary hover:underline"
                >
                  Gestionar equipo
                </Link>
              </p>
            </div>
          )}
      </form>
    </Dialog>
  );
}
