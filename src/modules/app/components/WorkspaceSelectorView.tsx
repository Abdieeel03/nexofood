"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { getApiErrorMessage } from "@/lib/api-client";
import { TENANT_STAFF_ROLE_META } from "@/lib/order-state-machine";
import { getDefaultRoleHomePath } from "@/lib/permissions";
import { buildStoreDisplayUrl } from "@/lib/store-url";
import { PendingInvitationsBanner } from "@/modules/notifications/components/PendingInvitationsBanner";
import type { TenantStaffMembershipDto } from "@/schemas/auth.schema";
import type { TenantStaffRole } from "@/schemas/common.schema";
import { useSessionTenant } from "./SessionTenantProvider";

const ROLE_PERMISSION_DESCRIPTIONS: Record<TenantStaffRole, string> = {
  OWNER:
    "Control total del restaurante: métricas, gastos, catálogo, equipo, pedidos y configuración.",
  ADMIN:
    "Gestión operativa diaria: pedidos, cocina, entregas, tracking, catálogo, inventario y equipo.",
  COCINERO:
    "Acceso directo a la cola de cocina (KDS) para preparar y marcar pedidos listos.",
  REPARTIDOR:
    "Vista de entregas asignadas, rutas de entrega y ubicación en vivo para clientes.",
  MESERO:
    "Registro de pedidos para mesa y seguimiento de pedidos en salón o para llevar.",
};

const ROLE_ICONS: Record<TenantStaffRole, string> = {
  OWNER: "storefront",
  ADMIN: "manage_accounts",
  COCINERO: "skillet",
  REPARTIDOR: "two_wheeler",
  MESERO: "room_service",
};

export function WorkspaceSelectorView() {
  const router = useRouter();
  const {
    user,
    activeTenant,
    systemRole,
    hasConfirmedWorkspace,
    switchTenant,
    refreshUser,
  } = useSessionTenant();

  const [enteringTenantId, setEnteringTenantId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const firstName = user.fullName.trim().split(/\s+/)[0] || user.fullName;
  const hasMemberships = user.staffMemberships.length > 0;
  const ownsAnyRestaurant = user.staffMemberships.some(
    (m) => m.staffRole === "OWNER"
  );

  useEffect(() => {
    if (user.staffMemberships.length === 0 && systemRole === "SUPERADMIN") {
      router.replace("/superadmin");
    }
  }, [router, systemRole, user.staffMemberships.length]);

  const handleSelectWorkspace = async (
    membership: TenantStaffMembershipDto
  ) => {
    if (enteringTenantId) return;
    setErrorMessage(null);
    setEnteringTenantId(membership.tenantId);

    try {
      await switchTenant(membership.tenantId);
      const targetPath = getDefaultRoleHomePath(
        membership.staffRole,
        systemRole
      );
      router.push(targetPath);
      router.refresh();
    } catch (err) {
      setErrorMessage(
        getApiErrorMessage(
          err,
          "No pudimos ingresar al restaurante seleccionado. Intenta nuevamente."
        )
      );
      setEnteringTenantId(null);
    }
  };

  return (
    <div className="max-w-4xl mx-auto py-4 sm:py-8 space-y-6">
      {/* Header greeting */}
      <header className="text-center space-y-2.5 max-w-2xl mx-auto">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-mint-subtle/70 border border-primary-fixed-dim/50 text-xs font-bold text-primary">
          <Icon name="waving_hand" size={16} />
          <span>Hola, {firstName}</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-on-surface tracking-tight">
          Elige el restaurante con el que deseas trabajar
        </h1>
        <p className="text-sm text-on-surface-variant">
          Tienes acceso en {user.staffMemberships.length}{" "}
          {user.staffMemberships.length === 1 ? "restaurante" : "restaurantes"}.
          Selecciona uno para abrir su panel según tu rol; podrás cambiar cuando
          quieras.
        </p>
      </header>

      {/* Pending invitations */}
      <PendingInvitationsBanner
        onInvitationResponded={async (updated, decision) => {
          if (decision === "ACCEPT") {
            await refreshUser();
            await switchTenant(updated.tenantId);
            router.push(getDefaultRoleHomePath(updated.role, systemRole));
            router.refresh();
          }
        }}
      />

      {errorMessage && (
        <Alert variant="danger" onDismiss={() => setErrorMessage(null)}>
          {errorMessage}
        </Alert>
      )}

      {/* Restaurant cards grid or empty state */}
      {hasMemberships ? (
        <section aria-label="Restaurantes disponibles">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {user.staffMemberships.map((membership) => {
              const roleMeta = TENANT_STAFF_ROLE_META[membership.staffRole];
              const isEntering = enteringTenantId === membership.tenantId;
              const isCurrentActive =
                hasConfirmedWorkspace &&
                activeTenant?.id === membership.tenantId;

              return (
                <article
                  key={membership.tenantId}
                  className={`rounded-2xl border bg-surface-card p-5 sm:p-6 shadow-level-1 flex flex-col justify-between gap-5 transition-all ${
                    isCurrentActive
                      ? "border-primary/70 ring-1 ring-primary/20"
                      : "border-outline-variant/70 hover:border-primary/50 hover:shadow-level-2"
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-mint-subtle text-primary flex items-center justify-center shrink-0 border border-primary-fixed-dim/50">
                          <Icon
                            name={ROLE_ICONS[membership.staffRole]}
                            size={22}
                          />
                        </div>
                        <div className="min-w-0">
                          <h2 className="text-lg font-extrabold text-on-surface truncate">
                            {membership.tenantName}
                          </h2>
                          <p className="text-xs font-medium text-on-surface-variant truncate">
                            {buildStoreDisplayUrl(membership.tenantSlug)}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <Badge variant={roleMeta.variant} size="sm">
                          {roleMeta.label}
                        </Badge>
                        {isCurrentActive && (
                          <span className="text-[11px] font-bold text-primary">
                            Seleccionado
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="text-sm text-on-surface-variant leading-relaxed">
                      {ROLE_PERMISSION_DESCRIPTIONS[membership.staffRole]}
                    </p>
                  </div>

                  <Button
                    type="button"
                    variant="primary"
                    size="md"
                    fullWidth
                    icon="arrow_forward"
                    iconPosition="right"
                    isLoading={isEntering}
                    disabled={enteringTenantId !== null && !isEntering}
                    onClick={() => void handleSelectWorkspace(membership)}
                  >
                    {isEntering ? "Ingresando..." : "Ingresar"}
                  </Button>
                </article>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border border-outline-variant/70 bg-surface-card p-6 sm:p-8 text-center shadow-level-1 space-y-4 max-w-xl mx-auto">
          <div className="w-12 h-12 rounded-2xl bg-mint-subtle text-primary flex items-center justify-center mx-auto">
            <Icon name="add_business" size={26} />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-extrabold text-on-surface">
              Aún no perteneces a ningún restaurante
            </h2>
            <p className="text-sm text-on-surface-variant">
              Crea tu propio restaurante para comenzar a vender o acepta una
              invitación si ya formas parte de un equipo.
            </p>
          </div>
          <div className="pt-1">
            <Link
              href="/onboarding"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-secondary-container px-5 py-2.5 text-sm font-semibold text-on-secondary shadow-[0_2px_4px_rgba(254,106,52,0.2)] hover:bg-secondary-accent transition-all"
            >
              <Icon name="rocket_launch" size={18} />
              <span>Ir a configurar mi restaurante</span>
            </Link>
          </div>
        </section>
      )}

      {/* Secondary card: Open own restaurant if user is not OWNER anywhere yet */}
      {hasMemberships && !ownsAnyRestaurant && (
        <section
          aria-label="Abrir mi propio restaurante"
          className="rounded-2xl border border-outline-variant/70 bg-surface-container-low/60 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-surface-card border border-outline-variant/70 text-primary flex items-center justify-center shrink-0">
              <Icon name="add_business" size={20} />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-on-surface">
                ¿Quieres abrir tu propio restaurante?
              </h2>
              <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">
                Activa tu propio espacio en NexoFood con catálogo digital,
                pedidos en tiempo real y cobros online.
              </p>
            </div>
          </div>

          <Link
            href="/onboarding?create=1"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-outline-variant bg-surface-card px-4 py-2.5 text-sm font-bold text-on-surface hover:border-primary hover:text-primary hover:bg-mint-subtle/40 transition-colors shrink-0"
          >
            <span>Crear mi restaurante</span>
            <Icon name="arrow_forward" size={18} />
          </Link>
        </section>
      )}
    </div>
  );
}
