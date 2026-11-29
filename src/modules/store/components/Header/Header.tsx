"use client";

import React, { useId, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/Badge";
import { Icon } from "@/components/ui/Icon";
import { logoutAction } from "@/lib/auth-actions";
import {
  formatScheduleRange,
  getInitials,
} from "@/lib/format";
import { NotificationBell } from "@/modules/notifications";
import { useStoreUi } from "@/stores/store-ui.store";
import { useStoreTheme } from "../../context/StoreThemeContext";
import { useActiveStoreSlug } from "../../hooks/use-active-store-slug";
import { storeKeys } from "../../queries/keys";
import { useStoreMeQuery } from "../../queries/use-store-auth-query";
import { useStoreCartQuery } from "../../queries/use-store-cart-query";
import { useTenantBySlugQuery } from "../../queries/use-storefront-catalog-queries";
import { SideMenu } from "./components/SideMenu";
import { UserMenu } from "./components/UserMenu";

export const Header: React.FC = () => {
  const queryClient = useQueryClient();
  const activeSlug = useActiveStoreSlug();
  const { activeStyle, isPreviewMode } = useStoreTheme();
  const openCart = useStoreUi((s) => s.openCart);
  const openAuthDialog = useStoreUi((s) => s.openAuthDialog);

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isLoggingOut, startLogoutTransition] = useTransition();
  const sideMenuId = useId();

  const { data: user, isLoading: isMeLoading } = useStoreMeQuery();
  const { data: tenant } = useTenantBySlugQuery(activeSlug);
  const { data: cart } = useStoreCartQuery(activeSlug, Boolean(user));

  const cartCount =
    user && activeSlug && cart
      ? cart.items.reduce((sum, item) => sum + item.quantity, 0)
      : 0;

  const brandName = tenant?.name ?? activeSlug ?? "Tienda en Línea";
  const brandInitials = getInitials(brandName);
  const storeHref = activeSlug
    ? `/store/${encodeURIComponent(activeSlug)}`
    : "/";
  const isStoreOpen = tenant
    ? tenant.isActive && tenant.isOpen !== false
    : true;
  const scheduleText = tenant
    ? formatScheduleRange(tenant.openingTime, tenant.closingTime)
    : null;

  const handleLogout = () => {
    const redirectTo = activeSlug
      ? `/store/${encodeURIComponent(activeSlug)}`
      : "/";
    startLogoutTransition(async () => {
      queryClient.setQueryData(storeKeys.me, null);
      queryClient.removeQueries({ queryKey: ["store"] });
      queryClient.removeQueries({ queryKey: storeKeys.addresses });
      await logoutAction(redirectTo);
    });
  };

  const isEnterprise = activeStyle === "ENTERPRISE";
  const isClassic = activeStyle === "CLASSIC";
  const isMinimalist = activeStyle === "MINIMALIST";
  const isModern = activeStyle === "MODERN";

  return (
    <>
      <SideMenu
        id={sideMenuId}
        isOpen={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        user={user ?? null}
        tenant={tenant ?? null}
        activeSlug={activeSlug}
        isLoggingOut={isLoggingOut}
        onOpenAuth={() => {
          if (activeSlug) openAuthDialog(activeSlug, "login");
        }}
        onLogout={handleLogout}
      />

      <header
        style={{
          backgroundColor: "var(--sf-header-bg)",
          color: "var(--sf-header-ink)",
          borderColor: "var(--sf-header-border)",
        }}
        className="sticky top-0 z-40 border-b backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)] transition-colors"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <button
              type="button"
              onClick={() => setIsMenuOpen(true)}
              aria-label="Abrir menú de navegación"
              aria-expanded={isMenuOpen}
              aria-controls={sideMenuId}
              className="lg:hidden p-2 rounded-lg hover:opacity-80 transition-opacity cursor-pointer"
            >
              <Icon name="menu" size={24} />
            </button>

            <Link
              href={storeHref}
              className="flex items-center gap-3 min-w-0 hover:opacity-90 transition-opacity"
            >
              {tenant?.logoUrl ? (
                <Image
                  src={tenant.logoUrl}
                  alt={brandName}
                  width={40}
                  height={40}
                  className={`w-10 h-10 object-cover shrink-0 border border-black/10 shadow-xs ${
                    isModern
                      ? "rounded-full"
                      : isEnterprise
                        ? "rounded-2xl"
                        : "rounded-lg"
                  }`}
                />
              ) : (
                <span
                  aria-hidden="true"
                  style={{
                    backgroundColor: isModern
                      ? "var(--sf-accent-container)"
                      : "var(--sf-accent)",
                    color: "var(--sf-accent-ink)",
                  }}
                  className={`w-10 h-10 text-xs font-extrabold flex items-center justify-center shrink-0 shadow-xs ${
                    isModern
                      ? "rounded-full"
                      : isEnterprise
                        ? "rounded-2xl"
                        : "rounded-lg"
                  }`}
                >
                  {brandInitials}
                </span>
              )}

              <div className="flex flex-col min-w-0">
                <span
                  className={`sf-font-display text-lg sm:text-xl tracking-tight truncate max-w-[170px] sm:max-w-[260px] leading-tight ${
                    isMinimalist ? "font-normal" : "font-extrabold"
                  }`}
                >
                  {brandName}
                </span>
                {(isClassic || isEnterprise) && scheduleText && (
                  <span
                    style={{ color: "var(--sf-header-muted)" }}
                    className="hidden sm:block text-[11px] font-medium truncate"
                  >
                    {scheduleText}
                  </span>
                )}
              </div>
            </Link>

            {tenant && (
              <div className="hidden md:flex items-center gap-2 shrink-0">
                <Badge variant={isStoreOpen ? "success" : "danger"} size="sm" dot>
                  {isStoreOpen ? "Abierto" : "Cerrado"}
                </Badge>
                {isPreviewMode && (
                  <Badge variant="info" size="sm">
                    Vista previa
                  </Badge>
                )}
              </div>
            )}

            {activeSlug && (
              <nav
                aria-label="Navegación de la tienda"
                className="hidden lg:flex items-center gap-1 ml-3 pl-3 border-l"
                style={{ borderColor: "var(--sf-header-border)" }}
              >
                <Link
                  href={storeHref}
                  style={{ color: "var(--sf-header-muted)" }}
                  className="px-3 py-1.5 rounded-lg text-sm font-semibold hover:opacity-80 transition-opacity"
                >
                  Menú
                </Link>
                {user && (
                  <Link
                    href={`/store/${encodeURIComponent(activeSlug)}/orders`}
                    style={{ color: "var(--sf-header-muted)" }}
                    className="px-3 py-1.5 rounded-lg text-sm font-semibold hover:opacity-80 transition-opacity"
                  >
                    Mis pedidos
                  </Link>
                )}
                {user && (
                  <Link
                    href={`/store/${encodeURIComponent(activeSlug)}/account`}
                    style={{ color: "var(--sf-header-muted)" }}
                    className="px-3 py-1.5 rounded-lg text-sm font-semibold hover:opacity-80 transition-opacity"
                  >
                    Mi cuenta
                  </Link>
                )}
              </nav>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {isMeLoading ? (
              <div
                aria-hidden="true"
                className="h-9 w-28 rounded-full bg-current/15 animate-pulse"
              />
            ) : user ? (
              <>
                <NotificationBell
                  centerHref={
                    activeSlug
                      ? `/store/${encodeURIComponent(activeSlug)}/account`
                      : "/account"
                  }
                />
                <UserMenu
                  user={user}
                  activeSlug={activeSlug}
                  isLoggingOut={isLoggingOut}
                  onLogout={handleLogout}
                />
              </>
            ) : activeSlug ? (
              <button
                type="button"
                onClick={() => openAuthDialog(activeSlug, "login")}
                style={{
                  backgroundColor: "var(--sf-accent)",
                  color: "var(--sf-accent-ink)",
                }}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm font-bold hover:opacity-90 transition-opacity cursor-pointer ${
                  isMinimalist || isEnterprise ? "rounded-lg" : "rounded-full"
                }`}
              >
                <Icon name="login" size={18} />
                <span>Iniciar sesión</span>
              </button>
            ) : (
              <Link
                href="/"
                style={{
                  borderColor: "var(--sf-header-border)",
                  color: "var(--sf-header-ink)",
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border text-sm font-bold hover:opacity-80 transition-opacity"
              >
                <Icon name="login" size={18} />
                <span>Iniciar sesión</span>
              </Link>
            )}

            {activeSlug && (
              <button
                type="button"
                onClick={openCart}
                aria-label={
                  cartCount > 0
                    ? `Abrir carrito, ${cartCount} productos`
                    : "Abrir carrito"
                }
                style={{
                  backgroundColor: "var(--sf-surface)",
                  color: "var(--sf-header-ink)",
                  borderColor: "var(--sf-border)",
                }}
                className={`relative inline-flex items-center justify-center w-11 h-11 border hover:opacity-85 transition-opacity cursor-pointer ${
                  isModern || isEnterprise ? "rounded-full" : "rounded-lg"
                }`}
              >
                <Icon name="shopping_cart" size={22} />
                {cartCount > 0 && (
                  <span
                    style={{
                      backgroundColor: "var(--sf-secondary)",
                      color: "var(--sf-secondary-ink)",
                      borderColor: "var(--sf-header-bg)",
                    }}
                    className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full text-[11px] font-extrabold tabular-nums flex items-center justify-center border-2"
                  >
                    {cartCount}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>
      </header>
    </>
  );
};
