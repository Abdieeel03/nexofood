"use client";

import React from "react";
import Link from "next/link";
import { Alert } from "@/components/ui/Alert";
import { Icon } from "@/components/ui/Icon";
import {
  canCreateTableOrder,
  getDefaultRoleHomePath,
} from "@/lib/permissions";
import { useSessionTenant } from "@/modules/app/components/SessionTenantProvider";
import { TableOrderRegistrationView } from "@/modules/orders/components/TableOrderRegistrationView";

export default function TableOrderPage() {
  const { activeTenant, activeRole, systemRole, isLoadingTenant } =
    useSessionTenant();

  if (isLoadingTenant) {
    return (
      <div className="space-y-4 animate-pulse" aria-busy="true">
        <div className="h-14 rounded-2xl bg-surface-container" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-96 rounded-2xl bg-surface-container" />
          <div className="lg:col-span-5 h-96 rounded-2xl bg-surface-container" />
        </div>
      </div>
    );
  }

  if (!activeTenant) {
    return (
      <div className="rounded-2xl border border-outline-variant/70 bg-surface-card p-8 text-center space-y-3">
        <Icon name="table_restaurant" size={32} className="text-primary mx-auto" />
        <h1 className="text-xl font-extrabold text-on-surface">
          Selecciona un restaurante
        </h1>
        <p className="text-sm text-on-surface-variant">
          Para registrar un pedido para mesa primero selecciona un restaurante
          activo.
        </p>
        <Link
          href={systemRole === "SUPERADMIN" ? "/admin/users" : "/onboarding"}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-on-primary"
        >
          Ir a inicio operativo
        </Link>
      </div>
    );
  }

  if (!canCreateTableOrder(activeRole, systemRole)) {
    const fallbackHref = getDefaultRoleHomePath(activeRole, systemRole);
    return (
      <Alert
        variant="danger"
        title="Acceso restringido"
        action={
          <Link
            href={fallbackHref}
            className="inline-flex items-center gap-1.5 text-xs font-bold underline"
          >
            Ir a mi vista operativa
          </Link>
        }
      >
        El registro de pedidos para mesa está habilitado únicamente para
        propietarios, administradores y meseros.
      </Alert>
    );
  }

  return (
    <TableOrderRegistrationView
      tenantId={activeTenant.id}
      tenantSlug={activeTenant.slug}
      tenantName={activeTenant.name}
    />
  );
}
