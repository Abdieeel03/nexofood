"use client";

import React, { useEffect, useRef, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { getInitials } from "@/lib/format";
import { buildStoreHref } from "@/lib/store-url";
import type { UserProfileResponse } from "@/schemas/auth.schema";
import type { TenantResponse } from "@/schemas/tenant.schema";

const emptySubscribe = () => () => {};

interface SideMenuProps {
  id: string;
  isOpen: boolean;
  onClose: () => void;
  user: UserProfileResponse | null;
  tenant: TenantResponse | null;
  activeSlug: string | null;
  isLoggingOut: boolean;
  onOpenAuth: () => void;
  onOpenShare: () => void;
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
  onOpenShare,
  onLogout,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const hasMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const storeHref = activeSlug
    ? hasMounted
      ? buildStoreHref(activeSlug)
      : `/store/${encodeURIComponent(activeSlug)}`
    : "/";
  const ordersHref = activeSlug
    ? hasMounted
      ? buildStoreHref(activeSlug, "/orders")
      : `/store/${encodeURIComponent(activeSlug)}/orders`
    : "/orders";
  const accountHref = activeSlug
    ? hasMounted
      ? buildStoreHref(activeSlug, "/account")
      : `/store/${encodeURIComponent(activeSlug)}/account`
    : "/account";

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
        className="h-full w-[min(21rem,85vw)] bg-surface-card text-on-surface shadow-level-3 flex flex-col border-r border-outline-variant/60"
      >
        <div className="p-5 bg-primary text-on-primary flex items-center justify-between gap-3">
          {user ? (
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-full bg-white/20 font-extrabold text-sm flex items-center justify-center shrink-0">
                {getInitials(user.fullName)}
              </div>
              <div className="min-w-0">
                <p className="font-bold text-sm truncate">{user.fullName}</p>
                <p className="text-xs text-white/85 truncate">{user.email}</p>
              </div>
            </div>
          ) : tenant ? (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-white/20 overflow-hidden flex items-center justify-center shrink-0">
                {tenant.logoUrl ? (
                  <Image
                    src={tenant.logoUrl}
                    alt={tenant.name}
                    width={40}
                    height={40}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="font-extrabold text-base">
                    {tenant.name.charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <p className="font-extrabold text-base tracking-tight truncate">
                  {tenant.name}
                </p>
                <p className="text-[11px] text-white/80">Pedidos en línea</p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2.5">
              <Image
                src="/images/nexofood-logo.png"
                alt=""
                width={28}
                height={28}
                className="w-7 h-7 rounded-lg object-contain shrink-0"
              />
              <span className="font-extrabold text-lg tracking-tight">
                NexoFood
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar menú"
            className="p-2 rounded-lg text-on-primary hover:bg-white/15 transition-colors cursor-pointer shrink-0"
          >
            <Icon name="close" size={22} />
          </button>
        </div>

        <nav className="flex-1 flex flex-col justify-between py-4 overflow-y-auto">
          <ul className="flex flex-col gap-1 px-3">
            {activeSlug && (
              <>
                <li>
                  <Link
                    href={storeHref}
                    onClick={onClose}
                    className="flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold text-on-surface hover:bg-mint-subtle hover:text-primary transition-colors"
                  >
                    <Icon
                      name="restaurant_menu"
                      size={20}
                      className="text-primary"
                    />
                    <span>Carta del restaurante</span>
                  </Link>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenShare();
                    }}
                    className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold text-on-surface hover:bg-mint-subtle hover:text-primary transition-colors cursor-pointer text-left"
                  >
                    <Icon name="share" size={20} className="text-primary" />
                    <span>Compartir local</span>
                  </button>
                </li>
              </>
            )}

            {activeSlug && user && (
              <li>
                <Link
                  href={ordersHref}
                  onClick={onClose}
                  className="flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold text-on-surface hover:bg-mint-subtle hover:text-primary transition-colors"
                >
                  <Icon
                    name="receipt_long"
                    size={20}
                    className="text-primary"
                  />
                  <span>Mis pedidos</span>
                </Link>
              </li>
            )}

            {user && (
              <li>
                <Link
                  href={accountHref}
                  onClick={onClose}
                  className="flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold text-on-surface hover:bg-mint-subtle hover:text-primary transition-colors"
                >
                  <Icon name="person" size={20} className="text-primary" />
                  <span>Mi cuenta</span>
                </Link>
              </li>
            )}
          </ul>

          <div className="p-4 border-t border-outline-variant/40">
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
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-bold text-sm bg-secondary-container text-on-secondary hover:bg-secondary-accent transition-colors cursor-pointer"
              >
                <Icon name="login" size={18} />
                <span>Ingresar o registrarse</span>
              </button>
            ) : (
              <Link
                href="/"
                onClick={onClose}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-bold text-sm bg-primary text-on-primary hover:bg-on-primary-fixed-variant transition-colors"
              >
                <Icon name="login" size={18} />
                <span>Ingresar</span>
              </Link>
            )}
          </div>
        </nav>
      </aside>
    </dialog>
  );
};
