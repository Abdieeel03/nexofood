"use client";

import React, { useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ShareStoreDialog } from "@/components/ui/ShareStoreDialog";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";
import { tenantResponseSchema, type TenantResponse } from "@/schemas/tenant.schema";
import { formatScheduleRange } from "@/lib/format";
import { TENANT_STAFF_ROLE_META } from "@/lib/order-state-machine";
import {
  canAccessGlobalAdmin,
  getDefaultRoleHomePath,
} from "@/lib/permissions";
import { buildStoreHref } from "@/lib/store-url";
import { NotificationBell } from "@/modules/notifications";
import { useTenantRealtime } from "@/modules/realtime";
import { useOptionalTutorial } from "@/modules/tutorials";
import { useSessionTenant } from "./SessionTenantProvider";

export interface TopbarProps {
  onOpenMobileSidebar?: () => void;
  mobileSidebarOpen?: boolean;
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export function Topbar({
  onOpenMobileSidebar,
  mobileSidebarOpen = false,
  title,
  subtitle,
  actions,
}: TopbarProps) {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const {
    user,
    activeTenant,
    systemRole,
    isLoadingTenant,
    switchTenant,
    clearWorkspaceSelection,
    refreshUser,
    refreshTenant,
  } = useSessionTenant();
  const tutorial = useOptionalTutorial();
  const { status: realtimeStatus, reconnect: reconnectRealtime } =
    useTenantRealtime();

  const [switchError, setSwitchError] = useState<string | null>(null);
  const [togglingOpen, setTogglingOpen] = useState(false);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const isHydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const canToggleOpen =
    Boolean(activeTenant?.isActive) && Boolean(user?.id) && activeTenant?.ownerId === user?.id;
  const isCurrentlyOpen =
    Boolean(activeTenant?.isActive) && activeTenant?.isOpen !== false;

  const handleToggleOpen = async () => {
    if (!activeTenant || togglingOpen) return;
    setTogglingOpen(true);
    setSwitchError(null);
    try {
      await apiClient.put<TenantResponse>(
        `/tenants/${encodeURIComponent(activeTenant.id)}`,
        {
          name: activeTenant.name,
          isOpen: !isCurrentlyOpen,
        },
        { schema: tenantResponseSchema }
      );
      await refreshTenant();
    } catch (err) {
      setSwitchError(getApiErrorMessage(err));
    } finally {
      setTogglingOpen(false);
    }
  };

  const handleTenantChange = async (
    event: React.ChangeEvent<HTMLSelectElement>
  ) => {
    const nextTenantId = event.target.value;
    if (!nextTenantId || nextTenantId === activeTenant?.id) return;
    setSwitchError(null);
    try {
      await switchTenant(nextTenantId);
      const nextMembership = user.staffMemberships.find(
        (m) => m.tenantId === nextTenantId
      );
      if (nextMembership) {
        router.push(
          getDefaultRoleHomePath(nextMembership.staffRole, systemRole)
        );
        router.refresh();
      }
    } catch (err) {
      setSwitchError(
        getApiErrorMessage(err, "No se pudo cambiar de restaurante.")
      );
    }
  };

  const handleGoToWorkspaces = () => {
    clearWorkspaceSelection();
    router.push("/workspaces");
  };

  return (
    <>
      <header className="min-h-16 bg-surface-card/95 backdrop-blur-md border-b border-outline-variant/50 px-4 md:px-6 py-2 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-20">
      {/* Left section: mobile hamburger & active tenant status */}
      <div className="flex items-center gap-3 min-w-0">
        {onOpenMobileSidebar && (
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Abrir menú de navegación"
            aria-expanded={mobileSidebarOpen}
            className="lg:hidden p-2 rounded-xl text-on-surface-variant hover:text-on-surface hover:bg-surface-container cursor-pointer"
          >
            <Icon name="menu" size={22} />
          </button>
        )}

        {title ? (
          <div className="min-w-0">
            <p className="text-base md:text-lg font-bold text-on-surface tracking-tight truncate">
              {title}
            </p>
            {subtitle && (
              <p className="text-xs text-on-surface-variant hidden sm:block truncate">
                {subtitle}
              </p>
            )}
          </div>
        ) : activeTenant ? (
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="text-sm font-bold text-on-surface truncate max-w-[200px] sm:max-w-xs">
              {activeTenant.name}
            </span>
            <Badge
              variant={isCurrentlyOpen ? "success" : "danger"}
              dot
              size="sm"
            >
              {isCurrentlyOpen ? "Abierto" : "Cerrado"}
            </Badge>
            {canToggleOpen && (
              <Button
                type="button"
                size="sm"
                variant={isCurrentlyOpen ? "outline" : "primary"}
                disabled={togglingOpen}
                onClick={handleToggleOpen}
                className="h-7 px-2.5 text-xs"
                title={
                  isCurrentlyOpen
                    ? "Cerrar restaurante manualmente"
                    : "Abrir restaurante manualmente"
                }
              >
                {togglingOpen
                  ? "..."
                  : isCurrentlyOpen
                    ? "Cerrar"
                    : "Abrir"}
              </Button>
            )}
            {formatScheduleRange(
              activeTenant.openingTime,
              activeTenant.closingTime
            ) && (
              <span className="hidden md:inline text-xs font-semibold text-on-surface-variant tabular-nums">
                ({formatScheduleRange(activeTenant.openingTime, activeTenant.closingTime)})
              </span>
            )}
          </div>
        ) : systemRole === "SUPERADMIN" ? (
          <div className="flex items-center gap-2 min-w-0">
            <Image
              src="/images/nexofood-logo.png"
              alt="Logo de NexoFood"
              width={28}
              height={28}
              className="w-7 h-7 rounded-lg object-contain shrink-0"
            />
            <span className="text-sm font-bold text-on-surface">
              NexoFood
            </span>
            <Badge variant="neutral" size="sm">
              Administración global
            </Badge>
          </div>
        ) : (
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-base font-bold text-on-surface tracking-tight truncate">
              {(() => {
                const firstName = user?.fullName?.trim().split(/\s+/)[0];
                return firstName ? `Bienvenido, ${firstName}` : "Bienvenido";
              })()}
            </span>
          </div>
        )}
      </div>

      {/* Right section: optional restaurant switcher + tutorial + store link + notifications */}
      <div className="flex items-center gap-2.5">
        {activeTenant && realtimeStatus !== "idle" && (
          realtimeStatus === "disconnected" ? (
            <button
              type="button"
              onClick={reconnectRealtime}
              title="Reintentar conexión en tiempo real"
              className="cursor-pointer rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Badge variant="neutral" dot size="sm">
                Sin conexión
              </Badge>
            </button>
          ) : (
            <Badge
              variant={realtimeStatus === "connected" ? "success" : "warning"}
              dot
              size="sm"
              className={
                realtimeStatus === "connecting" || realtimeStatus === "reconnecting"
                  ? "animate-pulse"
                  : ""
              }
            >
              {realtimeStatus === "connected"
                ? "En vivo"
                : realtimeStatus === "connecting"
                  ? "Conectando..."
                  : "Reconectando..."}
            </Badge>
          )
        )}

        {actions}

        {tutorial?.availableTour && (
          <button
            id="topbar-tutorial-trigger"
            type="button"
            onClick={(e) => tutorial.openTour(undefined, e.currentTarget)}
            aria-label="Abrir tutorial interactivo de esta vista"
            title={tutorial.availableTour.title}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-outline-variant/80 bg-surface-card text-xs sm:text-sm font-bold text-on-surface hover:border-primary hover:text-primary hover:bg-mint-subtle/40 transition-colors shrink-0 cursor-pointer"
          >
            <Icon name="help" size={18} className="text-primary shrink-0" />
            <span className="hidden sm:inline">Tutorial</span>
          </button>
        )}

        {user.staffMemberships.length > 1 && pathname !== "/workspaces" && (
          <div className="flex items-center gap-2">
            <label
              htmlFor="topbar-tenant-switcher"
              className="sr-only"
            >
              Cambiar restaurante activo
            </label>
            <select
              id="topbar-tenant-switcher"
              value={activeTenant?.id ?? ""}
              onChange={handleTenantChange}
              disabled={isLoadingTenant}
              className="hidden md:block rounded-xl border border-outline-variant bg-surface-container-low px-3 py-1.5 text-sm font-semibold text-on-surface focus:border-primary disabled:opacity-60 cursor-pointer"
            >
              {!activeTenant && (
                <option value="" disabled>
                  Seleccionar restaurante
                </option>
              )}
              {user.staffMemberships.map((membership) => (
                <option
                  key={membership.tenantId}
                  value={membership.tenantId}
                >
                  {membership.tenantName} (
                  {TENANT_STAFF_ROLE_META[membership.staffRole].label})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleGoToWorkspaces}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-outline-variant/80 bg-surface-card text-xs sm:text-sm font-bold text-on-surface hover:border-primary hover:text-primary hover:bg-mint-subtle/40 transition-colors shrink-0 cursor-pointer"
            >
              <Icon name="swap_horiz" size={18} className="text-primary shrink-0" />
              <span>Cambiar restaurante</span>
            </button>
          </div>
        )}

        {canAccessGlobalAdmin(systemRole) && (
          <Link
            href="/superadmin"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-inverse-surface text-inverse-on-surface text-xs sm:text-sm font-bold hover:bg-inverse-surface-dark transition-colors shrink-0 shadow-level-1"
          >
            <Icon
              name="shield_person"
              size={18}
              className="text-inverse-primary shrink-0"
            />
            <span>Panel global</span>
          </Link>
        )}

        {user.staffMemberships.length > 0 &&
          !user.staffMemberships.some((m) => m.staffRole === "OWNER") && (
            <Link
              href="/onboarding"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-outline-variant/80 bg-surface-card text-xs sm:text-sm font-bold text-on-surface hover:border-primary hover:text-primary hover:bg-mint-subtle/40 transition-colors shrink-0"
            >
              <Icon name="add_business" size={18} className="text-primary shrink-0" />
              <span className="hidden sm:inline">Crear mi restaurante</span>
            </Link>
          )}

        {activeTenant && (
          <>
            <button
              type="button"
              onClick={() => setShareDialogOpen(true)}
              aria-label="Compartir local"
              title="Compartir local"
              className="inline-flex items-center gap-2 px-3 sm:px-3.5 py-2 rounded-xl border border-outline-variant/80 bg-surface-card text-xs sm:text-sm font-bold text-on-surface hover:border-primary hover:text-primary hover:bg-mint-subtle/40 transition-colors shrink-0 cursor-pointer"
            >
              <Icon name="share" size={18} className="text-primary shrink-0" />
              <span className="hidden sm:inline">Compartir</span>
            </button>
            <a
              href={
                isHydrated
                  ? buildStoreHref(activeTenant.slug)
                  : `/store/${encodeURIComponent(activeTenant.slug.trim().toLowerCase())}`
              }
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-outline-variant/80 bg-surface-card text-xs sm:text-sm font-bold text-on-surface hover:border-primary hover:text-primary hover:bg-mint-subtle/40 transition-colors shrink-0"
            >
              <Icon name="storefront" size={18} className="text-primary shrink-0" />
              <span>Ver tienda</span>
            </a>
          </>
        )}

        <NotificationBell
          centerHref="/notifications"
          onInvitationAccepted={async () => {
            await refreshUser();
            await refreshTenant();
          }}
        />
      </div>

      {switchError && (
        <p role="alert" className="w-full text-xs font-semibold text-error">
          {switchError}
        </p>
      )}
      </header>

      {activeTenant && (
        <ShareStoreDialog
          open={shareDialogOpen}
          onClose={() => setShareDialogOpen(false)}
          storeName={activeTenant.name}
          storeSlug={activeTenant.slug}
        />
      )}
    </>
  );
}
