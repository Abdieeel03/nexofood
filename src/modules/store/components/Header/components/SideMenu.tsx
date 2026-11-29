"use client";

import React, { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Icon } from "@/components/ui/Icon";
import { formatScheduleRange, getInitials } from "@/lib/format";
import type { UserProfileResponse } from "@/schemas/auth.schema";
import type { TenantResponse } from "@/schemas/tenant.schema";

interface SideMenuProps {
  id: string;
  isOpen: boolean;
  onClose: () => void;
  user: UserProfileResponse | null;
  tenant: TenantResponse | null;
  activeSlug: string | null;
  isLoggingOut: boolean;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export const SideMenu: React.FC<SideMenuProps> = ({
  id,
  isOpen,
  onClose,
  user,
  tenant,
  activeSlug,
  isLoggingOut,
  onOpenAuth,
  onLogout,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const sheetRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      if (isOpen) onClose();
    };
    dialog.addEventListener("close", handleClose);
    return () => dialog.removeEventListener("close", handleClose);
  }, [isOpen, onClose]);

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (sheetRef.current && !sheetRef.current.contains(e.target as Node)) {
      onClose();
    }
  };

  const brandName = tenant?.name ?? activeSlug ?? "Tienda en Línea";
  const brandInitials = getInitials(brandName);
  const isStoreOpen = tenant
    ? tenant.isActive && tenant.isOpen !== false
    : true;
  const scheduleText = tenant
    ? formatScheduleRange(tenant.openingTime, tenant.closingTime)
    : null;

  return (
    <dialog
      ref={dialogRef}
      id={id}
      aria-label="Menú de navegación"
      onClick={handleBackdropClick}
      className="fixed inset-0 m-0 p-0 border-0 bg-transparent w-screen h-dvh max-w-none max-h-none overflow-hidden"
    >
      <aside
        ref={sheetRef}
        style={{
          backgroundColor: "var(--sf-surface)",
          color: "var(--sf-ink)",
          borderColor: "var(--sf-border)",
        }}
        className="h-full w-[min(21rem,85vw)] shadow-level-3 flex flex-col border-r"
      >
        <div
          style={{
            backgroundColor: "var(--sf-accent)",
            color: "var(--sf-accent-ink)",
          }}
          className="p-5 flex items-center justify-between gap-3"
        >
          {user ? (
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-full bg-white/20 font-extrabold text-sm flex items-center justify-center shrink-0">
                {getInitials(user.fullName)}
              </div>
              <div className="min-w-0">
                <p className="font-bold text-sm truncate">{user.fullName}</p>
                <p className="text-xs opacity-90 truncate">{user.email}</p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 min-w-0">
              {tenant?.logoUrl ? (
                <Image
                  src={tenant.logoUrl}
                  alt=""
                  width={36}
                  height={36}
                  className="w-9 h-9 rounded-xl object-cover shrink-0 bg-white"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="w-9 h-9 rounded-xl bg-white/20 font-extrabold text-xs flex items-center justify-center shrink-0"
                >
                  {brandInitials}
                </span>
              )}
              <span className="font-extrabold text-base tracking-tight truncate">
                {brandName}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar menú"
            className="p-2 rounded-lg hover:bg-white/15 transition-colors cursor-pointer shrink-0"
          >
            <Icon name="close" size={22} />
          </button>
        </div>

        <nav className="flex-1 flex flex-col justify-between py-4 overflow-y-auto">
          <div className="space-y-4">
            {tenant && (
              <div
                style={{
                  backgroundColor: "var(--sf-surface-alt)",
                  borderColor: "var(--sf-border)",
                }}
                className="mx-3 p-3 rounded-xl border space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold truncate">{tenant.name}</span>
                  <Badge variant={isStoreOpen ? "success" : "danger"} size="sm" dot>
                    {isStoreOpen ? "Abierto" : "Cerrado"}
                  </Badge>
                </div>
                {scheduleText && (
                  <p
                    style={{ color: "var(--sf-muted)" }}
                    className="flex items-center gap-1.5 tabular-nums"
                  >
                    <Icon name="schedule" size={14} />
                    <span>{scheduleText}</span>
                  </p>
                )}
                {tenant.address && (
                  <p
                    style={{ color: "var(--sf-muted)" }}
                    className="flex items-start gap-1.5"
                  >
                    <Icon name="location_on" size={14} className="shrink-0 mt-0.5" />
                    <span className="line-clamp-2">{tenant.address}</span>
                  </p>
                )}
                {tenant.phone && (
                  <p
                    style={{ color: "var(--sf-muted)" }}
                    className="flex items-center gap-1.5 tabular-nums"
                  >
                    <Icon name="call" size={14} />
                    <span>{tenant.phone}</span>
                  </p>
                )}
              </div>
            )}

            <ul className="flex flex-col gap-1 px-3">
              {activeSlug && (
                <li>
                  <Link
                    href={`/store/${encodeURIComponent(activeSlug)}`}
                    onClick={onClose}
                    className="flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold hover:bg-black/5 transition-colors"
                  >
                    <Icon
                      name="restaurant_menu"
                      size={20}
                      className="shrink-0"
                    />
                    <span>Menú</span>
                  </Link>
                </li>
              )}

              {activeSlug && user && (
                <li>
                  <Link
                    href={`/store/${encodeURIComponent(activeSlug)}/orders`}
                    onClick={onClose}
                    className="flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold hover:bg-black/5 transition-colors"
                  >
                    <Icon name="receipt_long" size={20} className="shrink-0" />
                    <span>Mis pedidos</span>
                  </Link>
                </li>
              )}

              {user && (
                <li>
                  <Link
                    href={
                      activeSlug
                        ? `/store/${encodeURIComponent(activeSlug)}/account`
                        : "/account"
                    }
                    onClick={onClose}
                    className="flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold hover:bg-black/5 transition-colors"
                  >
                    <Icon name="person" size={20} className="shrink-0" />
                    <span>Mi cuenta</span>
                  </Link>
                </li>
              )}
            </ul>
          </div>

          <div
            style={{ borderColor: "var(--sf-border)" }}
            className="p-4 border-t"
          >
            {user ? (
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={() => {
                  onClose();
                  onLogout();
                }}
                className="w-full flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl font-bold text-sm text-error bg-error-container/40 hover:bg-error-container/70 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Icon name="logout" size={18} />
                <span>
                  {isLoggingOut ? "Cerrando sesión..." : "Cerrar sesión"}
                </span>
              </button>
            ) : activeSlug ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth();
                }}
                style={{
                  backgroundColor: "var(--sf-secondary)",
                  color: "var(--sf-secondary-ink)",
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-bold text-sm hover:opacity-90 transition-opacity cursor-pointer"
              >
                <Icon name="login" size={18} />
                <span>Iniciar sesión</span>
              </button>
            ) : (
              <Link
                href="/"
                onClick={onClose}
                style={{
                  backgroundColor: "var(--sf-accent)",
                  color: "var(--sf-accent-ink)",
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-bold text-sm hover:opacity-90 transition-opacity"
              >
                <Icon name="login" size={18} />
                <span>Iniciar sesión</span>
              </Link>
            )}
          </div>
        </nav>
      </aside>
    </dialog>
  );
};
