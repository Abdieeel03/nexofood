"use client";

import React from "react";
import Link from "next/link";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import type { UserProfileResponse } from "@/schemas/auth.schema";
import type { TenantResponse } from "@/schemas/tenant.schema";

interface RedirectingNoticeProps {
  message: string;
}

export function RedirectingNotice({ message }: RedirectingNoticeProps) {
  return (
    <div
      className="max-w-lg mx-auto py-12 text-center space-y-3"
      aria-busy="true"
    >
      <span
        className="inline-block h-7 w-7 rounded-full border-3 border-primary border-t-transparent animate-spin"
        aria-hidden="true"
      />
      <p className="text-sm font-semibold text-on-surface-variant">{message}</p>
    </div>
  );
}

interface OwnerRestrictedFallbackProps {
  tenantName: string;
  redirectHref: string;
}

export function OwnerRestrictedFallback({
  tenantName,
  redirectHref,
}: OwnerRestrictedFallbackProps) {
  return (
    <div className="max-w-xl mx-auto py-8 space-y-4">
      <Alert
        variant="danger"
        title="Acceso restringido al propietario"
        action={
          <Link
            href={redirectHref}
            className="inline-flex items-center gap-1.5 text-xs font-bold underline"
          >
            Ir a tu espacio operativo
          </Link>
        }
      >
        El panel financiero, comparativas y registro de gastos de{" "}
        <strong>{tenantName}</strong> están disponibles únicamente para el
        propietario (OWNER) del restaurante.
      </Alert>
    </div>
  );
}

interface TenantSelectorFallbackProps {
  user: UserProfileResponse;
  onSelectTenant: (tenantId: string) => Promise<void>;
  isSuperAdmin?: boolean;
}

export function TenantSelectorFallback({
  user,
  onSelectTenant,
  isSuperAdmin = false,
}: TenantSelectorFallbackProps) {
  return (
    <div className="max-w-2xl mx-auto rounded-2xl border border-outline-variant/70 bg-surface-card p-6 shadow-level-1 space-y-4">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-mint-subtle text-primary flex items-center justify-center shrink-0">
          <Icon name="storefront" size={20} />
        </div>
        <div>
          <h1 className="text-xl font-extrabold text-on-surface">
            Selecciona un restaurante para continuar
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            {isSuperAdmin
              ? "Elige una sede desde el selector superior o vuelve a la consola de Superadministrador."
              : "Elige una de las sedes donde eres miembro del equipo:"}
          </p>
        </div>
      </div>

      {user.staffMemberships.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {user.staffMemberships.map((m) => (
            <Button
              key={m.tenantId}
              type="button"
              variant="outline"
              onClick={() => void onSelectTenant(m.tenantId)}
            >
              {m.tenantName}
            </Button>
          ))}
        </div>
      ) : (
        <div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline"
          >
            <Icon name="arrow_back" size={16} />
            <span>Volver al inicio</span>
          </Link>
        </div>
      )}
    </div>
  );
}

export function isOwnerAuthorized(
  activeTenant: TenantResponse | null,
  activeRole: string | null,
  userId: string,
  systemRole: string
): boolean {
  return Boolean(
    activeTenant &&
      (activeRole === "OWNER" ||
        activeTenant.ownerId === userId ||
        systemRole === "SUPERADMIN")
  );
}
